// Picks which messages the models read: every message you wrote yourself (forwards are someone else's
// words and are never read), plus a bounded random sample of the other side in private chats.
// `w` (weight) records how many real messages an item stands for.

const crypto = require('crypto');

const URL_RE = /https?:\/\/\S+|www\.\S+/gi;
const PER_SIDE = 220;
const MAX_CHARS = 400;
const BURST_GAP = 120;
const sameDay = (a, b) => new Date(a * 1000).toDateString() === new Date(b * 1000).toDateString();

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
}

/** @returns cleaned text worth classifying, or '' */
function cleanText(text) {
    if (!text) return '';
    const plain = text.replace(URL_RE, ' ').replace(/\s+/g, ' ').trim();
    const letters = plain.replace(/[^\p{L}]/gu, '').length;
    if (letters < 4) return '';
    return plain.length > MAX_CHARS ? plain.slice(0, MAX_CHARS) : plain;
}

/** Identical texts share one score: the models read each distinct text once. */
const textKey = (text) => crypto.createHash('sha1').update(text).digest('base64').slice(0, 14);

function createSampler({ year, perSide = PER_SIDE }) {
    const chats = new Map(); // id -> { title, type, mine: side, theirs: side }
    const newSide = () => ({ seen: 0, items: [] });

    function add(chat, messages) {
        const rnd = mulberry32(hash(`${year}:${chat.id}`));
        const readTheirs = chat.type === 'user' && chat.scope !== 'mine';
        const entry = { title: chat.title, type: chat.type, mine: newSide(), theirs: newSide() };

        const push = (burst) => {
            const text = cleanText(burst.parts.join('. '));
            if (!text) return;
            const dt = new Date(burst.d * 1000);
            const mine = burst.o === 1;
            const side = mine ? entry.mine : entry.theirs;
            const item = { key: `${chat.id}:${burst.i}`, tk: textKey(text), chat: String(chat.id), o: burst.o, n: burst.parts.length, month: dt.getMonth(), day: dt.getDate(), hour: dt.getHours(), t: text };
            side.seen += item.n;
            // Mine: all of them. Theirs: reservoir sampling, every utterance has the same chance.
            if (mine || side.items.length < perSide) side.items.push(item);
            else {
                side.count = (side.count || perSide) + 1;
                const j = Math.floor(rnd() * side.count);
                if (j < perSide) side.items[j] = item;
            }
        };

        // People type one thought as several short messages ("блин" / "опять всё сломалось"). Messages of one
        // sender sent within BURST_GAP seconds, with nothing in between, are read as one utterance.
        let burst = null;
        const flush = () => {
            if (burst) push(burst);
            burst = null;
        };
        const sorted = messages.slice().sort((a, b) => a.d - b.d || a.i - b.i);
        for (const m of sorted) {
            if (m.k === 'call') continue;
            const o = m.o ? 1 : 0;
            // A forward, a sticker or a photo without caption ends the thought; forwards are never read.
            if (m.fw || !m.t || new Date(m.d * 1000).getFullYear() !== year || (!o && !readTheirs)) {
                if (!burst || burst.o !== o || m.fw || !o) flush();
                continue;
            }
            const size = burst ? burst.parts.reduce((sum, p) => sum + p.length + 2, 0) : 0;
            if (burst && burst.o === o && m.d - burst.last <= BURST_GAP && size + m.t.length <= MAX_CHARS && sameDay(burst.d, m.d)) {
                burst.parts.push(m.t.trim());
                burst.last = m.d;
            } else {
                flush();
                burst = { o, i: m.i, d: m.d, last: m.d, parts: [m.t.trim()] };
            }
        }
        flush();
        for (const side of [entry.mine, entry.theirs]) side.total = side.items.reduce((sum, it) => sum + it.n, 0);
        if (entry.mine.items.length || entry.theirs.items.length) chats.set(String(chat.id), entry);
    }

    /** @param {string[]} detailChats chats that get their own mood slide: the other side is read there too */
    function plan({ detailChats = [] } = {}) {
        const detail = new Set(detailChats.map(String));
        const out = [];
        for (const [id, c] of chats) {
            for (const it of c.mine.items) out.push({ ...it, w: it.n });
            if (detail.has(id) && c.theirs.items.length) {
                // Scale the sample back up to the number of messages it stands for.
                const scale = c.theirs.seen / c.theirs.total;
                for (const it of c.theirs.items) out.push({ ...it, w: it.n * scale });
            }
        }
        return out;
    }

    const titles = () => Object.fromEntries(Array.from(chats, ([id, c]) => [id, c.title]));
    return { add, plan, titles };
}

module.exports = { createSampler, cleanText, textKey, mulberry32, hash };
