// Local persistence: settings, secrets (API credentials + session) and the per-chat message cache.
// Everything lives under Electron's userData directory and never leaves the machine.

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { DEFAULT_STOP_WORDS } = require('./stopwords');

function defaultYear(now = new Date()) {
    // In January people still want last year's recap.
    return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

function createStore({ dir, safeStorage }) {
    const settingsPath = path.join(dir, 'settings.json');
    const secretsPath = path.join(dir, 'secrets.json');
    const cacheDir = path.join(dir, 'cache');

    const defaults = () => ({ year: defaultYear(), stopWords: DEFAULT_STOP_WORDS.slice(), mood: false });

    function readJson(file) {
        try {
            return JSON.parse(fs.readFileSync(file, 'utf8'));
        } catch {
            return null;
        }
    }

    function writeFileAtomic(file, data, mode) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const tmp = `${file}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, data, mode ? { mode } : undefined);
        fs.renameSync(tmp, file);
    }

    // ---- settings -------------------------------------------------------------------------
    function getSettings() {
        const saved = readJson(settingsPath) || {};
        const merged = { ...defaults(), ...saved };
        if (!Array.isArray(merged.stopWords)) merged.stopWords = defaults().stopWords;
        return merged;
    }

    function saveSettings(settings) {
        const clean = {
            year: Number(settings.year) || defaultYear(),
            stopWords: Array.isArray(settings.stopWords) ? settings.stopWords.map(String) : defaults().stopWords,
            // Opt-in: downloads ~850 MB of models and can run for an hour or more.
            mood: settings.mood === true,
        };
        writeFileAtomic(settingsPath, JSON.stringify(clean, null, 2));
        return clean;
    }

    // ---- secrets --------------------------------------------------------------------------
    const canEncrypt = () => {
        try {
            return !!safeStorage && safeStorage.isEncryptionAvailable();
        } catch {
            return false;
        }
    };

    function seal(value) {
        if (!value) return null;
        if (canEncrypt()) return { enc: safeStorage.encryptString(value).toString('base64') };
        return { plain: value };
    }

    function unseal(box) {
        if (!box) return '';
        if (box.plain) return box.plain;
        if (box.enc && canEncrypt()) {
            try {
                return safeStorage.decryptString(Buffer.from(box.enc, 'base64'));
            } catch {
                return '';
            }
        }
        return '';
    }

    function getSecrets() {
        const raw = readJson(secretsPath) || {};
        return { apiId: Number(raw.apiId) || 0, apiHash: unseal(raw.apiHash), session: unseal(raw.session) };
    }

    function saveSecrets(patch) {
        const next = { ...getSecrets(), ...patch };
        const raw = { apiId: next.apiId || 0, apiHash: seal(next.apiHash), session: seal(next.session) };
        writeFileAtomic(secretsPath, JSON.stringify(raw), 0o600);
    }

    // ---- message cache --------------------------------------------------------------------
    const safeName = (s) => String(s).replace(/[^0-9A-Za-z_-]/g, '_');
    const chatFile = (account, year, chatId) => path.join(cacheDir, safeName(account), String(year), `${safeName(chatId)}.json.gz`);

    function readChat(account, year, chatId) {
        try {
            return JSON.parse(zlib.gunzipSync(fs.readFileSync(chatFile(account, year, chatId))).toString('utf8'));
        } catch {
            return null;
        }
    }

    function writeChat(account, year, chatId, payload) {
        writeFileAtomic(chatFile(account, year, chatId), zlib.gzipSync(JSON.stringify(payload)), 0o600);
    }

    // Per-message model scores, so a rebuild does not re-run the models on messages it has already read.
    const scoresFile = (account, year) => path.join(cacheDir, safeName(account), String(year), '_mood-scores.json.gz');
    const scoreCache = (account, year) => ({
        read() {
            try {
                return JSON.parse(zlib.gunzipSync(fs.readFileSync(scoresFile(account, year))).toString('utf8'));
            } catch {
                return null;
            }
        },
        write(data) {
            writeFileAtomic(scoresFile(account, year), zlib.gzipSync(JSON.stringify(data)), 0o600);
        },
    });
    const modelsDir = path.join(dir, 'models');

    const avatarFile = (account, id) => path.join(cacheDir, safeName(account), 'avatars', `${safeName(id)}.jpg`);

    function readAvatar(account, id) {
        try {
            return fs.readFileSync(avatarFile(account, id));
        } catch {
            return null;
        }
    }

    function writeAvatar(account, id, buffer) {
        writeFileAtomic(avatarFile(account, id), buffer, 0o600);
    }

    function clearCache(account) {
        const target = account ? path.join(cacheDir, safeName(account)) : cacheDir;
        fs.rmSync(target, { recursive: true, force: true });
    }

    return {
        defaults,
        getSettings,
        saveSettings,
        getSecrets,
        saveSecrets,
        canEncrypt,
        readChat,
        writeChat,
        readAvatar,
        writeAvatar,
        clearCache,
        scoreCache,
        modelsDir,
    };
}

module.exports = { createStore, defaultYear };
