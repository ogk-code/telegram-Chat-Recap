const { contextBridge, ipcRenderer } = require('electron');

const INVOKE = new Set([
    'settings:get',
    'settings:save',
    'settings:defaults',
    'cache:clear',
    'tg:status',
    'tg:setCredentials',
    'tg:sendCode',
    'tg:signIn',
    'tg:password',
    'tg:qrStart',
    'tg:qrCancel',
    'tg:logout',
    'tg:dialogs',
    'recap:build',
    'recap:cancel',
    'recap:chat',
    'recap:avatars',
    'import:pick',
    'demo:build',
    'share:targets',
    'share:begin',
    'share:grab',
    'share:send',
    'shot:save',
    'app:openTelegramApps',
    'app:info',
]);
const EVENTS = new Set(['tg:qr', 'tg:auth', 'recap:progress', 'share:progress']);

contextBridge.exposeInMainWorld('bridge', {
    /** Resolves to { ok: true, data } or { ok: false, error, seconds }. */
    invoke(channel, ...args) {
        if (!INVOKE.has(channel)) return Promise.resolve({ ok: false, error: 'UNKNOWN_CHANNEL' });
        return ipcRenderer.invoke(channel, ...args);
    },
    on(channel, callback) {
        if (!EVENTS.has(channel)) return () => {};
        const listener = (_event, payload) => callback(payload);
        ipcRenderer.on(channel, listener);
        return () => ipcRenderer.removeListener(channel, listener);
    },
});
