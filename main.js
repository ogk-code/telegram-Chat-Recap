const { app, BrowserWindow, ipcMain, dialog, safeStorage, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const { createStore } = require('./src/store');

const { createAnalyzer } = require('./src/analyze');
const { createTelegram, errorCode } = require('./src/telegram/client');
const { listDialogs, syncChat, fetchAvatar, defaultScope, yearBounds, CancelledError } = require('./src/telegram/sync');
const { listTargets, sendSlides } = require('./src/telegram/share');
const { loadExport } = require('./src/importExport');
const { generateDemo } = require('./src/demo');
const { createSampler } = require('./src/mood/sample');
const mood = require('./src/mood');
const pkg = require('./package.json');

let mainWindow = null;
let store = null;
let tg = null;

/** Where the current recap's messages come from; lets the UI drill into a single chat. */
let source = null; // { kind, year, meName, load(id) -> { chat, messages } | null }
let dialogCache = null; // { list, inputs }
let job = null; // { cancelled }
let share = { images: [], entities: new Map() }; // slides captured for "share with a contact"

const emit = (channel, payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
};

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 960,
        minHeight: 640,
        backgroundColor: '#0b0b10',
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    });
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    mainWindow.webContents.on('will-navigate', (e) => e.preventDefault());
    mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
    if (process.argv.includes('--dev')) mainWindow.webContents.openDevTools({ mode: 'detach' });
    mainWindow.on('closed', () => (mainWindow = null));
}

/** Every handler answers { ok, data } or { ok: false, error } so error codes survive IPC. */
function handle(channel, fn) {
    ipcMain.handle(channel, async (_event, ...args) => {
        try {
            return { ok: true, data: await fn(...args) };
        } catch (err) {
            if (!(err instanceof CancelledError)) console.error(`[${channel}]`, err);
            return { ok: false, error: errorCode(err), seconds: Number(err && err.seconds) || 0 };
        }
    });
}

function newAnalyzer(year, detail = false) {
    return createAnalyzer({ year, stopWords: store.getSettings().stopWords, detail });
}

function finishAccount(analyzer, extra) {
    const stats = analyzer.finish();
    return { ...stats, ...extra };
}

// One data folder for the dev run and the installed app (they would otherwise differ: "chat-recap" vs
// "Chat Recap"), so the downloaded chats and models are found by both. Left alone if a script redirected it.
if (path.dirname(app.getPath('userData')) === app.getPath('appData')) {
    app.setPath('userData', path.join(app.getPath('appData'), 'chat-recap'));
}

/**
 * Mood block: local models read a sample of messages (see src/mood). Never fails the recap:
 * on any problem the recap is returned without mood slides and `moodError` says why.
 */
async function buildMood({ sampler, stats, kind, account, year, current }) {
    // Optional and off by default; the demo uses made-up scores, so it always shows the slides.
    if (kind !== 'demo' && !store.getSettings().mood) return {};
    const detailChats = [...stats.topPeople.map((p) => p.id), ...stats.topGroups.slice(0, 5).map((g) => g.id)];
    const items = sampler.plan({ detailChats });
    if (items.length < 30) return {};
    try {
        const scores =
            kind === 'demo'
                ? mood.demoScores(items)
                : await mood.scoreItems({
                      items,
                      cacheDir: store.modelsDir,
                      scoreCache: account ? store.scoreCache(account, year) : null,
                      isCancelled: () => !!(current && current.cancelled),
                      onProgress: (p) => emit('recap:progress', { phase: 'mood', ...p }),
                  });
        const covered = items.filter((it) => scores.has(it.tk)).length / items.length;
        const result = mood.aggregate(items, scores, { titles: sampler.titles(), detailChats, days: covered > 0.98 });
        if (result && kind === 'demo') {
            // Demo texts are random words: do not present them as "your warmest message".
            result.warmest = result.darkest = null;
            for (const d of [result.happiestDay, result.saddestDay]) if (d) d.quote = null;
        }
        if (result) result.partial = covered <= 0.98;
        return { mood: result };
    } catch (err) {
        console.error('[mood]', err);
        return { moodError: errorCode(err) };
    }
}

async function loadDialogs() {
    const client = await tg.ensureClient();
    const me = tg.getMe();
    dialogCache = await listDialogs(client, me && me.id);
    return dialogCache;
}

function registerIpc() {
    // ---- settings -----------------------------------------------------------------------
    handle('settings:get', () => store.getSettings());
    handle('settings:save', (settings) => store.saveSettings(settings));
    handle('settings:defaults', () => store.defaults());
    handle('cache:clear', () => store.clearCache());

    // ---- telegram auth ------------------------------------------------------------------
    handle('tg:status', () => tg.status());
    handle('tg:setCredentials', (creds) => tg.setCredentials(creds));
    handle('tg:sendCode', (phone) => tg.sendCode(phone));
    handle('tg:signIn', (code) => tg.signIn(code));
    handle('tg:password', (password) => tg.checkPassword(password));
    handle('tg:qrStart', () => tg.qrStart());
    handle('tg:qrCancel', () => tg.qrCancel());
    handle('tg:logout', async () => {
        const me = tg.getMe();
        await tg.logout();
        if (me) store.clearCache(me.id);
        dialogCache = null;
        source = null;
    });

    handle('tg:dialogs', async (year) => {
        const { list } = await loadDialogs();
        const { startTs } = yearBounds(year);
        return list.map((d) => ({ ...d, scope: defaultScope(d), active: d.lastDate >= startTs }));
    });

    // ---- building a recap ---------------------------------------------------------------
    handle('recap:build', async ({ year, selections }) => {
        const client = await tg.ensureClient();
        const me = tg.getMe();
        if (!me) throw new Error('NOT_AUTHORIZED');
        if (!dialogCache) await loadDialogs();
        const current = (job = { cancelled: false });
        const analyzer = newAnalyzer(year);
        const sampler = createSampler({ year });
        const failed = [];
        let done = 0;
        let stopped = false;

        for (let index = 0; index < selections.length; index++) {
            const sel = selections[index];
            const info = dialogCache.list.find((d) => d.id === sel.id);
            const entry = dialogCache.inputs.get(sel.id);
            if (!info || !entry) continue;
            const base = { index, total: selections.length, id: info.id, title: info.title, type: info.type };
            try {
                emit('recap:progress', { ...base, fraction: 0, count: 0, waiting: 0 });
                const { chat, messages } = await syncChat({
                    client,
                    store,
                    account: me.id,
                    info,
                    input: entry.input,
                    year,
                    scope: sel.scope === 'mine' ? 'mine' : 'full',
                    isCancelled: () => current.cancelled,
                    onProgress: (p) => emit('recap:progress', { ...base, ...p }),
                });
                analyzer.add(chat, messages);
                sampler.add(chat, messages);
                done++;
            } catch (err) {
                if (err instanceof CancelledError) {
                    stopped = true;
                    break;
                }
                failed.push({ id: info.id, title: info.title, error: errorCode(err) });
            }
        }
        if (stopped && done === 0) {
            job = null;
            throw new CancelledError();
        }
        const stats = finishAccount(analyzer, { source: 'telegram', meName: me.name, failed, partial: stopped });
        // A fresh flag: "Stop" during this phase only skips the mood analysis.
        if (!stopped) Object.assign(stats, await buildMood({ sampler, stats, kind: 'telegram', account: me.id, year, current: (job = { cancelled: false }) }));
        job = null;
        source = { kind: 'telegram', year, meName: me.name, mood: stats.mood, load: (id) => store.readChat(me.id, year, id) };
        return stats;
    });

    handle('recap:cancel', () => {
        if (job) job.cancelled = true;
    });

    handle('recap:chat', (id) => {
        if (!source) throw new Error('NO_SOURCE');
        const data = source.load(String(id));
        if (!data) throw new Error('CHAT_NOT_CACHED');
        const analyzer = newAnalyzer(source.year, true);
        const names = { ...(data.chat.names || {}) };
        if (!names.me && source.meName) names.me = source.meName;
        analyzer.add({ ...data.chat, names }, data.messages);
        const stats = analyzer.finishChat();
        if (!stats) throw new Error('CHAT_EMPTY');
        const chatMood = source.mood && source.mood.byChat[String(id)];
        return { ...stats, source: source.kind, mood: chatMood || null, moodSample: chatMood ? chatMood.all.n : 0 };
    });

    handle('recap:avatars', async (ids) => {
        const out = {};
        const me = tg.getMe();
        // Works as soon as the user is signed in (chat picker, share sheet), not only once a recap is built.
        if (!me || !Array.isArray(ids)) return out;
        const client = await tg.ensureClient();
        for (const raw of ids.slice(0, 40)) {
            const id = String(raw);
            const dialog = dialogCache && dialogCache.inputs.get(id);
            let entity = id === 'me' ? 'me' : (dialog && dialog.entity) || (share.entities && share.entities.get(id));
            // Group members ("u<userId>") are not dialogs: GramJS knows them from the messages it has just read.
            if (!entity && /^u\d+$/.test(id)) entity = await client.getInputEntity(id.slice(1)).catch(() => null);
            if (!entity) continue;
            const buf = await fetchAvatar({ client, store, account: me.id, id, entity });
            if (buf) out[id] = `data:image/jpeg;base64,${buf.toString('base64')}`;
        }
        return out;
    });

    // ---- offline sources ----------------------------------------------------------------
    async function buildFromMemory(kind, year, loaded) {
        const byId = new Map(loaded.chats.map((c) => [c.chat.id, c]));
        source = { kind, year, meName: loaded.meName, load: (id) => byId.get(id) || null };
        // A lone chat export has no account-level story: open the chat recap directly.
        if (loaded.single) {
            const analyzer = newAnalyzer(year, true);
            const only = loaded.chats[0];
            analyzer.add(only.chat, only.messages);
            const stats = analyzer.finishChat();
            if (!stats) throw new Error('NO_MESSAGES_IN_YEAR');
            const sampler = createSampler({ year });
            sampler.add(only.chat, only.messages);
            const res = await buildMood({ sampler, stats: { topPeople: [{ id: only.chat.id }], topGroups: [] }, kind, account: null, year, current: (job = { cancelled: false }) });
            job = null;
            const chatMood = (res.mood && res.mood.byChat[only.chat.id]) || null;
            return { ...stats, source: kind, knowsMe: only.knowsMe, mood: chatMood, moodError: res.moodError };
        }
        const analyzer = newAnalyzer(year);
        const sampler = createSampler({ year });
        for (const c of loaded.chats) {
            analyzer.add(c.chat, c.messages);
            sampler.add(c.chat, c.messages);
        }
        const stats = finishAccount(analyzer, { source: kind, meName: loaded.meName, failed: [], partial: false });
        if (!stats.totals.chats) throw new Error('NO_MESSAGES_IN_YEAR');
        Object.assign(stats, await buildMood({ sampler, stats, kind, account: null, year, current: (job = { cancelled: false }) }));
        job = null;
        source.mood = stats.mood;
        return stats;
    }

    handle('import:pick', async (year) => {
        const res = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
        if (res.canceled || !res.filePaths[0]) return null;
        return buildFromMemory('import', year, loadExport(res.filePaths[0]));
    });

    handle('demo:build', ({ year, lang }) => buildFromMemory('demo', year, { ...generateDemo({ year, lang }), single: false }));

    // ---- share with a contact -----------------------------------------------------------
    handle('share:targets', async () => {
        const client = await tg.ensureClient();
        const me = tg.getMe();
        if (!me) throw new Error('NOT_AUTHORIZED');
        if (!dialogCache) await loadDialogs();
        const { list, entities } = await listTargets(client, me, dialogCache);
        share.entities = entities;
        return { premium: !!me.premium, list };
    });
    handle('share:begin', () => {
        share.images = [];
    });
    handle('share:grab', async () => {
        const image = await mainWindow.webContents.capturePage();
        share.images.push(image.toJPEG(90));
        return share.images.length;
    });
    handle('share:send', async ({ targetId, title, text, footer, mode }) => {
        const entity = share.entities.get(String(targetId));
        if (!entity) throw new Error('SHARE_TARGET_UNKNOWN');
        const client = await tg.ensureClient();
        const images = share.images;
        share.images = [];
        return sendSlides({
            client,
            entity,
            images,
            title: String(title || 'Chat Recap'),
            text: String(text || ''),
            footer: String(footer || ''),
            mode: mode === 'rich' ? 'rich' : 'album',
            onProgress: (done, total) => emit('share:progress', { done, total }),
        });
    });

    // ---- misc ---------------------------------------------------------------------------
    handle('shot:save', async (suggestedName) => {
        const image = await mainWindow.webContents.capturePage();
        const res = await dialog.showSaveDialog(mainWindow, {
            defaultPath: path.join(app.getPath('pictures'), `${String(suggestedName || 'chat-recap').replace(/[^\w.-]+/g, '-')}.png`),
            filters: [{ name: 'PNG', extensions: ['png'] }],
        });
        if (res.canceled || !res.filePath) return null;
        fs.writeFileSync(res.filePath, image.toPNG());
        return res.filePath;
    });

    handle('app:openTelegramApps', () => shell.openExternal('https://my.telegram.org/apps'));
    handle('app:info', () => ({ version: pkg.version, platform: process.platform }));
}

/**
 * `Chat Recap.exe --selftest`: checks that the packaged app can load the native inference runtime and both
 * models, without opening a window. Writes selftest.json into the data folder and exits (code 0 = passed).
 */
async function selfTest() {
    const out = path.join(app.getPath('userData'), 'selftest.json');
    const texts = ['ура, я так счастлива, спасибо тебе огромное', 'как же меня всё бесит, ненавижу этот день', 'созвон перенесли на среду'];
    const items = texts.map((t, i) => ({ key: `s${i}`, tk: `s${i}`, t }));
    let result;
    try {
        const scores = await mood.scoreItems({ items, cacheDir: store.modelsDir });
        const s = items.map((it) => scores.get(it.tk).s);
        const ok = s[0][0] > s[0][2] && s[1][2] > s[1][0] && s[2][1] > 0.4;
        result = { ok, version: pkg.version, packaged: app.isPackaged, platform: process.platform, sentiment: s };
    } catch (err) {
        result = { ok: false, version: pkg.version, packaged: app.isPackaged, error: String((err && err.stack) || err) };
    }
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(result, null, 2));
    app.exit(result.ok ? 0 : 1);
}

app.whenReady().then(() => {
    store = createStore({ dir: app.getPath('userData'), safeStorage });
    tg = createTelegram({ store, emit, appVersion: pkg.version });
    registerIpc();
    if (process.argv.includes('--selftest')) return selfTest();
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

let quitting = false;
app.on('before-quit', (e) => {
    if (quitting || !tg) return;
    quitting = true;
    e.preventDefault();
    if (job) job.cancelled = true;
    Promise.race([tg.destroy(), new Promise((r) => setTimeout(r, 1500))]).finally(() => app.quit());
});
