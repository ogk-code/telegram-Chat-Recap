// Dialog list + incremental, resumable history download into the local cache.

const { normalizeMessage, dialogInfo } = require('./normalize');
const { errorCode } = require('./client');

const CACHE_VERSION = 1;
const PAGE = 100;
const PAUSE_MS = 120;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CancelledError extends Error {
    constructor() {
        super('CANCELLED');
    }
}

function yearBounds(year) {
    return {
        startTs: Math.floor(new Date(year, 0, 1).getTime() / 1000),
        endTs: Math.floor(new Date(year + 1, 0, 1).getTime() / 1000),
    };
}

/** @returns {{list: object[], inputs: Map<string, any>}} */
async function listDialogs(client, meId) {
    const dialogs = await client.getDialogs({});
    const list = [];
    const inputs = new Map();
    for (const d of dialogs) {
        let info = null;
        try {
            info = dialogInfo(d, meId);
        } catch {
            /* malformed dialog: skip */
        }
        if (!info || inputs.has(info.id)) continue;
        list.push(info);
        inputs.set(info.id, { input: d.inputEntity, entity: d.entity });
    }
    return { list, inputs };
}

/** Sensible default: full history for private chats and small groups, only my messages elsewhere. */
function defaultScope(info) {
    if (info.type === 'user' || info.type === 'saved' || info.type === 'bot') return 'full';
    if (info.type === 'group') return 'full';
    if (info.type === 'supergroup') return info.members != null && info.members <= 50 ? 'full' : 'mine';
    return 'skip'; // broadcast channels: you do not write there
}

async function request(fn, { onWait, isCancelled }) {
    let attempt = 0;
    for (;;) {
        if (isCancelled()) throw new CancelledError();
        try {
            return await fn();
        } catch (err) {
            const code = errorCode(err);
            const seconds = Number(err && err.seconds) || 0;
            if (seconds > 0 || /^FLOOD/.test(code)) {
                const wait = (seconds || 30) + 1;
                onWait(wait);
                for (let left = wait; left > 0; left--) {
                    if (isCancelled()) throw new CancelledError();
                    await sleep(1000);
                }
                onWait(0);
                continue;
            }
            const transient = /TIMEOUT|ECONN|EPIPE|Not connected|disconnect|RPC_CALL_FAIL|INTERNAL|-503/i.test(code);
            if (transient && attempt < 4) {
                attempt++;
                await sleep(1500 * attempt);
                continue;
            }
            throw err;
        }
    }
}

/**
 * Bring the cache for one chat up to date and return its content.
 * Safe to interrupt: partial progress is saved and the next run resumes where it stopped.
 */
async function syncChat({ client, store, account, info, input, year, scope, onProgress, isCancelled }) {
    const { startTs, endTs } = yearBounds(year);
    const nowTs = Math.floor(Date.now() / 1000);
    const topTs = Math.min(nowTs, endTs);

    let cached = store.readChat(account, year, info.id);
    if (cached && (!cached.meta || cached.meta.v !== CACHE_VERSION || cached.meta.scope !== scope)) cached = null;

    const names = cached ? cached.chat.names || {} : {};
    let messages = cached ? cached.messages : [];
    const meta = cached ? cached.meta : { v: CACHE_VERSION, scope, complete: false, maxId: 0, cursor: 0 };
    const chat = { id: info.id, title: info.title, type: info.type, scope, names };

    const save = () => {
        meta.fetchedAt = nowTs;
        store.writeChat(account, year, info.id, { meta, chat, messages });
    };
    const report = (oldestTs, waiting = 0) => {
        const span = Math.max(topTs - startTs, 1);
        const fraction = meta.complete ? 1 : Math.max(0, Math.min(1, (topTs - oldestTs) / span));
        onProgress({ fraction, count: messages.length, waiting });
    };

    // Past year already fully downloaded: nothing new can appear.
    if (cached && meta.complete && endTs <= nowTs) return { chat, messages, fromCache: true };

    let oldestSeen = messages.length ? messages.reduce((min, m) => Math.min(min, m.d), topTs) : topTs;

    /** Walk backwards from `offsetId` (0 = newest). Stops at `stopId`, at the year start or at the end of history. */
    async function pull(offsetId, stopId, collected) {
        let batches = 0;
        for (;;) {
            const params = { limit: PAGE };
            if (offsetId) params.offsetId = offsetId;
            else if (endTs < nowTs) params.offsetDate = endTs;
            if (scope === 'mine') params.fromUser = 'me';

            const batch = await request(() => client.getMessages(input, params), {
                isCancelled,
                onWait: (s) => report(oldestSeen, s),
            });
            if (!batch.length) return 'end';

            for (const msg of batch) {
                if (stopId && msg.id <= stopId) return 'caught-up';
                if (msg.date < startTs) return 'end';
                if (msg.date >= endTs) continue;
                const m = normalizeMessage(msg, names);
                if (m) collected.push(m);
                if (msg.date < oldestSeen) oldestSeen = msg.date;
            }
            offsetId = batch[batch.length - 1].id;
            if (!stopId) meta.cursor = offsetId;
            report(oldestSeen);
            if (batch.length < PAGE) return 'end';
            if (!stopId && ++batches % 25 === 0) {
                messages = messages.concat(collected.splice(0));
                save();
            }
            await sleep(PAUSE_MS);
        }
    }

    try {
        if (cached && meta.maxId) {
            // Head: only what appeared since the last run.
            const fresh = [];
            await pull(0, meta.maxId, fresh);
            if (fresh.length) {
                messages = fresh.concat(messages);
                meta.maxId = Math.max(meta.maxId, fresh[0].i);
            }
        }
        if (!meta.complete) {
            // Tail: continue backwards until January 1st.
            const older = [];
            try {
                const result = await pull(cached ? meta.cursor : 0, 0, older);
                if (result === 'end') meta.complete = true;
            } finally {
                messages = messages.concat(older);
            }
        }
    } finally {
        for (const m of messages) if (m.i > meta.maxId) meta.maxId = m.i;
        save();
    }
    report(startTs);
    return { chat, messages, fromCache: false };
}

async function fetchAvatar({ client, store, account, id, entity }) {
    const cachedFile = store.readAvatar(account, id);
    if (cachedFile) return cachedFile;
    try {
        const buf = await client.downloadProfilePhoto(entity, { isBig: false });
        if (buf && buf.length) {
            store.writeAvatar(account, id, buf);
            return buf;
        }
    } catch {
        /* no photo or no access */
    }
    return null;
}

module.exports = { listDialogs, syncChat, fetchAvatar, defaultScope, yearBounds, CancelledError };
