// MTProto session + login (phone code, QR, 2FA) on top of GramJS.
// The session string and API hash are stored through src/store.js (OS keychain when available).

const os = require('os');
const { TelegramClient, Api } = require('telegram');
const { StringSession } = require('telegram/sessions');
const QRCode = require('qrcode');
const { displayName } = require('./normalize');

function errorCode(err) {
    if (!err) return 'UNKNOWN';
    if (err.errorMessage) return err.errorMessage;
    return err.message || String(err);
}

function createTelegram({ store, emit, appVersion }) {
    let client = null;
    let me = null;
    let pendingPhone = null; // { phone, hash }
    let qrRun = null;

    function credentials() {
        const secrets = store.getSecrets();
        const apiId = Number(process.env.TG_API_ID) || secrets.apiId;
        const apiHash = process.env.TG_API_HASH || secrets.apiHash;
        return { apiId, apiHash, session: secrets.session };
    }

    async function ensureClient() {
        if (client) {
            if (!client.connected) await client.connect();
            return client;
        }
        const { apiId, apiHash, session } = credentials();
        if (!apiId || !apiHash) throw new Error('NO_CREDENTIALS');
        const c = new TelegramClient(new StringSession(session || ''), apiId, apiHash, {
            connectionRetries: 5,
            floodSleepThreshold: 30,
            deviceModel: `Chat Recap (${os.platform()})`,
            systemVersion: os.release(),
            appVersion: appVersion || '2.0.0',
        });
        c.setLogLevel('error');
        await c.connect();
        client = c;
        return c;
    }

    function userInfo(user) {
        return { id: String(user.id), name: displayName(user) || 'Me', username: user.username || null, premium: !!user.premium };
    }

    async function finishLogin(user) {
        me = userInfo(user);
        pendingPhone = null;
        store.saveSecrets({ session: client.session.save() });
        return me;
    }

    async function status() {
        const { apiId, apiHash, session } = credentials();
        const base = { configured: !!(apiId && apiHash), authorized: false, me: null, encrypted: store.canEncrypt() };
        if (!base.configured || !session) return base;
        try {
            const c = await ensureClient();
            if (await c.checkAuthorization()) {
                me = userInfo(await c.getMe());
                return { ...base, authorized: true, me };
            }
        } catch (err) {
            return { ...base, error: errorCode(err) };
        }
        return base;
    }

    async function setCredentials({ apiId, apiHash }) {
        apiId = Number(apiId);
        apiHash = String(apiHash || '').trim();
        if (!Number.isInteger(apiId) || apiId <= 0 || !/^[0-9a-f]{32}$/i.test(apiHash)) throw new Error('BAD_CREDENTIALS');
        await destroy();
        store.saveSecrets({ apiId, apiHash, session: '' });
    }

    async function sendCode(phone) {
        phone = String(phone || '').replace(/[^\d+]/g, '');
        if (phone.length < 6) throw new Error('PHONE_NUMBER_INVALID');
        qrCancel();
        const c = await ensureClient();
        const { apiId, apiHash } = credentials();
        const res = await c.sendCode({ apiId, apiHash }, phone);
        pendingPhone = { phone, hash: res.phoneCodeHash };
        return { viaApp: !!res.isCodeViaApp };
    }

    async function signIn(code) {
        if (!pendingPhone) throw new Error('NO_PENDING_LOGIN');
        const c = await ensureClient();
        try {
            const result = await c.invoke(
                new Api.auth.SignIn({
                    phoneNumber: pendingPhone.phone,
                    phoneCodeHash: pendingPhone.hash,
                    phoneCode: String(code).replace(/\D/g, ''),
                })
            );
            if (result.className === 'auth.AuthorizationSignUpRequired') throw new Error('PHONE_NUMBER_UNOCCUPIED');
            return { step: 'done', me: await finishLogin(result.user) };
        } catch (err) {
            if (errorCode(err) !== 'SESSION_PASSWORD_NEEDED') throw err;
            const pw = await c.invoke(new Api.account.GetPassword());
            return { step: 'password', hint: pw.hint || '' };
        }
    }

    async function checkPassword(password) {
        if (!password) throw new Error('PASSWORD_EMPTY');
        // QR login waits for the password through its own callback.
        if (qrRun && qrRun.password) {
            const { resolve } = qrRun.password;
            qrRun.password = null;
            resolve(password);
            return { step: 'pending' };
        }
        const c = await ensureClient();
        const { apiId, apiHash } = credentials();
        let failure = null;
        try {
            const user = await c.signInWithPassword(
                { apiId, apiHash },
                {
                    password: async () => password,
                    onError: async (err) => {
                        failure = err;
                        return true; // stop instead of looping
                    },
                }
            );
            return { step: 'done', me: await finishLogin(user) };
        } catch (err) {
            throw failure || err;
        }
    }

    async function qrStart() {
        qrCancel();
        const c = await ensureClient();
        const { apiId, apiHash } = credentials();
        const run = { cancelled: false, password: null };
        qrRun = run;
        c.signInUserWithQrCode(
            { apiId, apiHash },
            {
                qrCode: async ({ token, expires }) => {
                    if (run.cancelled) throw new Error('QR_CANCELLED');
                    const url = `tg://login?token=${token.toString('base64url')}`;
                    const image = await QRCode.toDataURL(url, { margin: 1, width: 520, color: { dark: '#0b0b10', light: '#ffffff' } });
                    if (!run.cancelled) emit('tg:qr', { image, expires });
                },
                password: (hint) =>
                    new Promise((resolve, reject) => {
                        if (run.cancelled) return reject(new Error('QR_CANCELLED'));
                        run.password = { resolve, reject };
                        emit('tg:auth', { step: 'password', hint: hint || '' });
                    }),
                onError: async (err) => {
                    if (run.cancelled) return true;
                    emit('tg:auth', { step: 'password-error', error: errorCode(err) });
                    return false; // ask for the password again
                },
            }
        )
            .then(async (user) => {
                if (run.cancelled) return;
                qrRun = null;
                emit('tg:auth', { step: 'done', me: await finishLogin(user) });
            })
            .catch((err) => {
                if (run.cancelled) return;
                qrRun = null;
                emit('tg:auth', { step: 'error', error: errorCode(err) });
            });
    }

    function qrCancel() {
        if (!qrRun) return;
        qrRun.cancelled = true;
        if (qrRun.password) qrRun.password.reject(new Error('QR_CANCELLED'));
        qrRun = null;
    }

    async function logout() {
        qrCancel();
        try {
            const c = await ensureClient();
            await c.invoke(new Api.auth.LogOut());
        } catch {
            /* already logged out or offline: still drop the local session */
        }
        await destroy();
        store.saveSecrets({ session: '' });
        me = null;
    }

    async function destroy() {
        qrCancel();
        const c = client;
        client = null;
        pendingPhone = null;
        if (c) {
            try {
                await c.destroy();
            } catch {
                /* ignore */
            }
        }
    }

    return {
        status,
        setCredentials,
        sendCode,
        signIn,
        checkPassword,
        qrStart,
        qrCancel,
        logout,
        destroy,
        ensureClient,
        getMe: () => me,
    };
}

module.exports = { createTelegram, errorCode };
