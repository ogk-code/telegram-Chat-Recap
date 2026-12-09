// Dev helper: `npx electron scripts/shots.js <outDir> [lang]`
// Opens the app on synthetic demo data (isolated profile, no network) and saves a PNG of every slide.
const { app } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const outDir = path.resolve(process.argv[2] || 'shots');
const lang = process.argv[3] === 'en' ? 'en' : 'ru';
fs.mkdirSync(outDir, { recursive: true });
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'chat-recap-shots-')));
app.commandLine.appendSwitch('force-device-scale-factor', '1');

require('../main.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.on('browser-window-created', (_e, win) => {
    win.webContents.on('console-message', (e) => console.log('[renderer]', e.message));
    win.webContents.once('did-finish-load', async () => {
        const js = (code) => win.webContents.executeJavaScript(code, true);
        const snap = async (name) => fs.writeFileSync(path.join(outDir, `${name}.png`), (await win.webContents.capturePage()).toPNG());
        try {
            win.setContentSize(1280, 800);
            await js(`document.body.classList.add('no-motion'); I18N.setLang('${lang}'); document.querySelector('[data-act="lang"]') && (document.querySelector('[data-act="lang"]').click(), I18N.lang !== '${lang}' && document.querySelector('[data-act="lang"]').click())`);
            await sleep(700);
            await snap('00-welcome');
            await js(`__recap.openSettings()`);
            await sleep(300);
            await snap('01-settings');
            await js(`document.querySelector('[data-act="close-overlay"]').click(); __recap.renderProgress(); __recap.onProgress({ id: '1', index: 7, total: 42, title: 'Аня Морозова', count: 12840, fraction: 0.4 })`);
            await sleep(1300);
            await snap('02-progress');
            await js(`__recap.openOffline('demo:build', { year: __recap.S.settings.year, lang: '${lang}' })`);
            await sleep(1200);
            const shootDeck = async (prefix) => {
                const n = await js(`document.querySelectorAll('.slide').length`);
                for (let i = 0; i < n; i++) {
                    await js(`Deck.show(${i})`);
                    await sleep(450);
                    const id = await js(`document.querySelectorAll('.slide')[${i}].dataset.slide`);
                    await snap(`${prefix}-${String(i + 1).padStart(2, '0')}-${id}`);
                }
                return n;
            };
            console.log('account slides:', await shootDeck('a'));
            await js(`__recap.openCalls()`);
            await sleep(900);
            console.log('calls slides:', await shootDeck('k'));
            await js(`document.querySelector('[data-deck="close"]').click()`);
            await sleep(600);
            await js(`__recap.openHub()`);
            await sleep(400);
            await snap('b-hub');
            await js(`__recap.openChat(__recap.S.account.chats[0].id)`);
            await sleep(900);
            console.log('chat slides:', await shootDeck('c'));
            await js(`__recap.S.share = { premium: true, mode: 'rich', selected: '1001', query: '', list: [{ id: 'me', name: 'Saved Messages', kind: 'saved' }, ...__recap.S.account.chats.filter((c) => c.type === 'user').map((c) => ({ id: c.id, name: c.title, username: null, kind: 'chat' }))] }; __recap.renderShare()`);
            await sleep(400);
            await snap('d-share');
            await js(`document.querySelector('[data-act="close-overlay"]').click()`);
            const group = await js(`__recap.S.account.topGroups[0].id`);
            await js(`__recap.openChat('${group}')`);
            await sleep(900);
            console.log('group slides:', await shootDeck('g'));
        } catch (err) {
            console.error('shots failed:', err);
            process.exitCode = 1;
        } finally {
            app.quit();
        }
    });
});
