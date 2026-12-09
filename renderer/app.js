// Screens: welcome / login -> chat picker -> download progress -> recap decks.
(function () {
    const { esc, num, compact, avatar, paintAvatars, toast, call, errorText, duration } = window.UI;
    const t = (...a) => window.I18N.t(...a);
    const app = document.getElementById('app');
    const overlay = document.getElementById('overlay');

    const S = {
        settings: { year: new Date().getFullYear(), stopWords: [], mood: false },
        status: { configured: false, authorized: false, me: null, encrypted: true },
        screen: 'welcome',
        auth: { mode: 'qr', step: 'phone', qr: null, hint: '', viaApp: true, error: '', busy: false },
        dialogs: null,
        scopes: new Map(),
        filter: 'all',
        account: null, // last account-level stats
        accountIndex: 0,
        progress: null,
        deckStats: null, // stats behind the deck that is currently open
        share: null,
    };

    const years = () => {
        const now = new Date().getFullYear();
        return [now, now - 1, now - 2, now - 3, now - 4, now - 5];
    };

    function topBar(extra = '') {
        return `
            <div class="topbar">
                <span class="logo">Chat Recap</span>
                <span class="spacer"></span>
                ${extra}
                <select class="chip-btn" data-act="year" aria-label="${t('settings.year')}">
                    ${years().map((y) => `<option value="${y}" ${y === S.settings.year ? 'selected' : ''}>${y}</option>`).join('')}
                </select>
                <button class="chip-btn" data-act="lang">${window.I18N.lang === 'ru' ? 'RU' : 'EN'}</button>
                <button class="chip-btn" data-act="settings">⚙ ${t('settings.title')}</button>
            </div>`;
    }

    // ---- welcome / login ----------------------------------------------------------------------

    function authCard() {
        const a = S.auth;
        const error = a.error ? `<div class="form-error">${esc(a.error)}</div>` : '';
        if (!S.status.configured || a.mode === 'setup') {
            return `
                <form class="auth" data-form="setup">
                    <h2>${t('setup.title')}</h2>
                    <p>${t('setup.text')}</p>
                    <button type="button" class="btn btn-ghost" data-act="open-apps">${t('setup.open')} ↗</button>
                    <label>${t('setup.apiId')}<input name="apiId" inputmode="numeric" autocomplete="off" placeholder="1234567" required></label>
                    <label>${t('setup.apiHash')}<input name="apiHash" autocomplete="off" spellcheck="false" placeholder="0123456789abcdef0123456789abcdef" required></label>
                    ${error}
                    <button class="btn" ${a.busy ? 'disabled' : ''}>${t('setup.save')}</button>
                </form>`;
        }
        if (a.step === 'password') {
            return `
                <form class="auth" data-form="password">
                    <h2>${t('login.title')}</h2>
                    <label>${t('login.passwordLabel')}<input name="password" type="password" autocomplete="off" autofocus required></label>
                    ${a.hint ? `<p class="muted">${esc(t('login.passwordHint', { hint: a.hint }))}</p>` : ''}
                    ${error}
                    <button class="btn" ${a.busy ? 'disabled' : ''}>${t('login.signIn')}</button>
                    <button type="button" class="link" data-act="auth-restart">${t('login.back')}</button>
                </form>`;
        }
        const tabs = `
            <div class="tabs">
                <button type="button" class="${a.mode === 'qr' ? 'on' : ''}" data-act="mode-qr">${t('login.qr')}</button>
                <button type="button" class="${a.mode === 'phone' ? 'on' : ''}" data-act="mode-phone">${t('login.phone')}</button>
            </div>`;
        let body;
        if (a.mode === 'qr') {
            body = `
                <div class="qr">${a.qr ? `<img src="${a.qr}" alt="QR">` : `<span>${t('login.qrWait')}</span>`}</div>
                <p class="muted">${t('login.qrHint')}</p>
                ${error}`;
        } else if (a.step === 'code') {
            body = `
                <form data-form="code">
                    <label>${t('login.codeLabel')}<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" autofocus required></label>
                    <p class="muted">${t(a.viaApp ? 'login.codeHintApp' : 'login.codeHintSms')}</p>
                    ${error}
                    <button class="btn" ${a.busy ? 'disabled' : ''}>${t('login.signIn')}</button>
                    <button type="button" class="link" data-act="auth-restart">${t('login.back')}</button>
                </form>`;
        } else {
            body = `
                <form data-form="phone">
                    <label>${t('login.phoneLabel')}<input name="phone" type="tel" autocomplete="tel" placeholder="+49 151 2345678" autofocus required></label>
                    ${error}
                    <button class="btn" ${a.busy ? 'disabled' : ''}>${t('login.sendCode')}</button>
                </form>`;
        }
        return `<div class="auth"><h2>${t('login.title')}</h2>${tabs}${body}<button type="button" class="link" data-act="change-keys">${t('login.changeKeys')}</button></div>`;
    }

    function renderWelcome() {
        S.screen = 'welcome';
        window.Deck.close();
        app.innerHTML = `
            <div class="welcome">
                <div class="blobs"><i></i><i></i><i></i></div>
                ${topBar()}
                <div class="welcome-art">
                    <div class="welcome-year">${S.settings.year}</div>
                    <h1>${t('intro.title')}</h1>
                    <p class="lead">${t('app.tagline')}</p>
                    <p class="muted">${t('app.privacy')}<br>${t(S.status.encrypted ? 'app.keychain' : 'app.noKeychain')}</p>
                </div>
                <div class="welcome-panel">
                    <div id="auth-slot">${authCard()}</div>
                    <div class="alt">
                        <span>${t('alt.or')}</span>
                        <button class="btn btn-ghost" data-act="import">${t('alt.import')}</button>
                        <button class="btn btn-ghost" data-act="demo">${t('alt.demo')}</button>
                    </div>
                </div>
            </div>`;
    }

    function refreshAuth() {
        const slot = document.getElementById('auth-slot');
        if (slot) slot.innerHTML = authCard();
    }

    async function startQr() {
        S.auth = { ...S.auth, mode: 'qr', step: 'phone', qr: null, error: '' };
        refreshAuth();
        try {
            await call('tg:qrStart');
        } catch (err) {
            S.auth.error = errorText(err);
            if (err.message === 'API_ID_INVALID') S.auth.mode = 'setup';
            refreshAuth();
        }
    }

    async function withBusy(fn) {
        S.auth.busy = true;
        S.auth.error = '';
        refreshAuth();
        try {
            await fn();
        } catch (err) {
            S.auth.error = errorText(err);
        } finally {
            S.auth.busy = false;
            if (S.screen === 'welcome') refreshAuth();
        }
    }

    function loggedIn(me) {
        S.status = { ...S.status, authorized: true, me };
        S.auth = { mode: 'qr', step: 'phone', qr: null, hint: '', viaApp: true, error: '', busy: false };
        goPicker();
    }

    const forms = {
        setup: (data) =>
            withBusy(async () => {
                await call('tg:setCredentials', { apiId: data.get('apiId'), apiHash: data.get('apiHash') });
                S.status = await call('tg:status');
                S.auth.mode = 'qr';
                await startQr();
            }),
        phone: (data) =>
            withBusy(async () => {
                const res = await call('tg:sendCode', data.get('phone'));
                S.auth.viaApp = res.viaApp;
                S.auth.step = 'code';
            }),
        code: (data) =>
            withBusy(async () => {
                const res = await call('tg:signIn', data.get('code'));
                if (res.step === 'password') {
                    S.auth.step = 'password';
                    S.auth.hint = res.hint;
                } else loggedIn(res.me);
            }),
        password: (data) =>
            withBusy(async () => {
                const res = await call('tg:password', data.get('password'));
                if (res.step === 'done') loggedIn(res.me);
            }),
    };

    // ---- chat picker --------------------------------------------------------------------------

    const groupOf = (type) => (type === 'user' || type === 'saved' ? 'people' : type === 'group' || type === 'supergroup' ? 'groups' : 'other');

    async function goPicker() {
        S.screen = 'picker';
        window.Deck.close();
        app.innerHTML = `<div class="picker">${topBar()}<div class="center-note"><div class="spinner"></div>${t('picker.loading')}</div></div>`;
        try {
            S.dialogs = await call('tg:dialogs', S.settings.year);
        } catch (err) {
            toast(errorText(err), 'bad');
            if (/AUTH_KEY|SESSION_REVOKED|NOT_AUTHORIZED|USER_DEACTIVATED/.test(err.message)) {
                S.status.authorized = false;
                renderWelcome();
                startQr();
            } else {
                app.querySelector('.center-note').innerHTML = `${esc(errorText(err))}<br><button class="btn" data-act="retry-dialogs">↻</button>`;
            }
            return;
        }
        S.scopes = new Map(S.dialogs.filter((d) => d.active).map((d) => [d.id, d.scope]));
        if (S.screen === 'picker') renderPicker();
        loadAvatars(['me', ...S.dialogs.filter((d) => d.active).map((d) => d.id)]);
    }

    function renderPicker() {
        const active = S.dialogs.filter((d) => d.active);
        const hidden = S.dialogs.length - active.length;
        const dateFmt = new Intl.DateTimeFormat(window.I18N.lang === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short' });
        const me = S.status.me || { name: '' };
        app.innerHTML = `
            <div class="picker">
                ${topBar(`<span class="me">${avatar('me', me.name, 'ava-s')}${esc(me.name)}</span><button class="chip-btn" data-act="logout">${t('picker.logout')}</button>`)}
                <header>
                    <h1>${t('picker.title', { year: S.settings.year })}</h1>
                    <p class="muted">${t('picker.sub')}</p>
                    <div class="picker-tools">
                        <input type="search" id="picker-search" placeholder="${t('picker.search')}">
                        <div class="tabs" id="picker-filter">
                            ${['all', 'people', 'groups', 'other'].map((f) => `<button class="${S.filter === f ? 'on' : ''}" data-filter="${f}">${t(`picker.filter.${f}`)}</button>`).join('')}
                        </div>
                        <span class="spacer"></span>
                        <button class="chip-btn" data-preset="recommended">${t('picker.preset.recommended')}</button>
                        <button class="chip-btn" data-preset="people">${t('picker.preset.people')}</button>
                        <button class="chip-btn" data-preset="none">${t('picker.preset.none')}</button>
                    </div>
                </header>
                <div class="rows" id="picker-rows">
                    ${active
                        .map((d) => {
                            const meta = [t(`type.${d.type}`), d.members ? t('picker.members', { n: num(d.members) }) : '', d.lastDate ? t('picker.last', { date: dateFmt.format(new Date(d.lastDate * 1000)) }) : '']
                                .filter(Boolean)
                                .join(' · ');
                            return `
                            <div class="row" data-id="${esc(d.id)}" data-group="${groupOf(d.type)}" data-title="${esc(d.title.toLowerCase())}">
                                ${avatar(d.id, d.title)}
                                <div class="row-main"><b>${esc(d.title)}</b><small>${esc(meta)}</small></div>
                                <div class="seg">
                                    ${['full', 'mine', 'skip'].map((sc) => `<button data-scope="${sc}">${t(`picker.scope.${sc}`)}</button>`).join('')}
                                </div>
                            </div>`;
                        })
                        .join('')}
                    <div class="center-note" id="picker-empty" hidden>${t('picker.empty')}</div>
                </div>
                <footer>
                    <span id="picker-count"></span>
                    ${hidden ? `<span class="muted">${t('picker.hidden', { n: num(hidden), year: S.settings.year })}</span>` : ''}
                    <label class="check"><input type="checkbox" data-mood-toggle ${S.settings.mood ? 'checked' : ''}>${t('mood.toggle')}</label>
                    <span class="spacer"></span>
                    <button class="btn btn-big" data-act="build">${t('picker.build')} →</button>
                </footer>
            </div>`;
        syncPicker();
        applyFilter();
        paintAvatars();
    }

    function syncPicker() {
        let selected = 0;
        app.querySelectorAll('.row').forEach((row) => {
            const scope = S.scopes.get(row.dataset.id) || 'skip';
            if (scope !== 'skip') selected++;
            row.classList.toggle('off', scope === 'skip');
            row.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.scope === scope));
        });
        const counter = document.getElementById('picker-count');
        if (counter) counter.textContent = t('picker.selected', { n: num(selected) });
    }

    function applyFilter() {
        const input = document.getElementById('picker-search');
        const q = input ? input.value.trim().toLowerCase() : '';
        let visible = 0;
        app.querySelectorAll('.row').forEach((row) => {
            const show = (S.filter === 'all' || row.dataset.group === S.filter) && (!q || row.dataset.title.includes(q));
            row.hidden = !show;
            if (show) visible++;
        });
        const empty = document.getElementById('picker-empty');
        if (empty) empty.hidden = visible > 0;
        app.querySelectorAll('#picker-filter button').forEach((b) => b.classList.toggle('on', b.dataset.filter === S.filter));
    }

    function applyPreset(preset) {
        for (const d of S.dialogs) {
            if (!d.active) continue;
            if (preset === 'recommended') S.scopes.set(d.id, d.scope);
            else if (preset === 'people') S.scopes.set(d.id, groupOf(d.type) === 'people' ? 'full' : 'skip');
            else S.scopes.set(d.id, 'skip');
        }
        syncPicker();
    }

    // ---- progress -----------------------------------------------------------------------------

    async function build() {
        const order = { people: 0, groups: 1, other: 2 };
        const selections = S.dialogs
            .filter((d) => d.active && (S.scopes.get(d.id) || 'skip') !== 'skip')
            .sort((a, b) => order[groupOf(a.type)] - order[groupOf(b.type)] || b.lastDate - a.lastDate)
            .map((d) => ({ id: d.id, scope: S.scopes.get(d.id) }));
        if (!selections.length) return toast(t('err.NOTHING_SELECTED'), 'bad');

        renderProgress();
        try {
            const stats = await call('recap:build', { year: S.settings.year, selections });
            if (stats.moodError) toast(t('mood.error', { code: stats.moodError }), 'bad');
            openAccount(stats, 0);
        } catch (err) {
            if (err.message !== 'CANCELLED') toast(errorText(err), 'bad');
            S.screen = 'picker';
            renderPicker();
            paintAvatars();
        }
    }

    function renderProgress() {
        S.screen = 'progress';
        S.progress = { doneCounts: new Map() };
        window.Deck.close();
        const started = Date.now();
        clearInterval(S.progressTimer);
        S.progressTimer = setInterval(() => {
            const el = document.getElementById('pg-time');
            if (!el) return clearInterval(S.progressTimer);
            const sec = Math.floor((Date.now() - started) / 1000);
            el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        }, 1000);
        app.innerHTML = `
            <div class="progress-screen">
                <div class="blobs"><i></i><i></i><i></i></div>
                <ol class="pg-steps" id="pg-steps" data-step="1">
                    <li>${t('progress.step1')}</li>
                    ${S.settings.mood ? `<li>${t('progress.step2')}</li>` : ''}
                    <li>${t('progress.step3')}</li>
                </ol>
                <div class="loader"><i></i><i></i><i></i><div class="mega" id="pg-pct">0%</div></div>
                <div class="kicker" id="pg-title">${t('progress.title')}</div>
                <div class="pg-bar"><i id="pg-bar"></i></div>
                <div class="pg-chat" id="pg-chat">&nbsp;</div>
                <div class="muted" id="pg-meta">&nbsp;</div>
                <div class="pg-wait" id="pg-wait" hidden></div>
                <button class="btn btn-ghost" data-act="stop" id="pg-stop">${t('progress.stop')}</button>
                <p class="muted small">${t('progress.elapsed')} <b id="pg-time">0:00</b> · ${t('progress.tip')}</p>
            </div>`;
    }

    function onMoodProgress(p) {
        // Offline sources (export import) have no download phase: the progress screen appears here.
        if (S.screen !== 'progress') {
            if (!S.offlineBusy) return;
            renderProgress();
        }
        const set = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };
        const mb = (bytes) => num((bytes || 0) / 1048576);
        set('pg-title', t('progress.mood.title'));
        const steps = document.getElementById('pg-steps');
        if (steps) steps.dataset.step = '2';
        set('pg-stop', t('progress.mood.skip'));
        set('pg-pct', `${Math.floor((p.fraction || 0) * 100)}%`);
        if (p.stage !== 'analyze' || !p.done) S.moodStart = null;
        else if (!S.moodStart) S.moodStart = { at: Date.now(), done: p.done };
        const gone = S.moodStart ? Date.now() - S.moodStart.at : 0;
        const eta = gone > 4000 && p.done > S.moodStart.done ? Math.ceil(((p.total - p.done) * gone) / (p.done - S.moodStart.done) / 60000) : 0;
        set('pg-meta', eta ? t('mood.eta', { min: num(eta) }) : '\u00a0');
        set('pg-chat', p.stage === 'download' ? t('progress.mood.download', { loaded: mb(p.loaded), total: mb(p.total) }) : p.stage === 'analyze' ? t('progress.mood.analyze', { done: num(p.done), total: num(p.total) }) : t('progress.mood.load'));
        const bar = document.getElementById('pg-bar');
        if (bar) bar.style.transform = `scaleX(${p.fraction || 0})`;
        const wait = document.getElementById('pg-wait');
        if (wait) wait.hidden = true;
    }

    function onProgress(p) {
        if (p.phase === 'mood') return onMoodProgress(p);
        if (S.screen !== 'progress' || !S.progress) return;
        S.progress.doneCounts.set(p.id, p.count || 0);
        let messages = 0;
        for (const v of S.progress.doneCounts.values()) messages += v;
        const overall = Math.min(1, (p.index + (p.fraction || 0)) / Math.max(1, p.total));
        const set = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        };
        set('pg-pct', `${Math.floor(overall * 100)}%`);
        set('pg-chat', p.title);
        set('pg-meta', `${t('progress.chat', { i: p.index + 1, total: p.total })} · ${t('progress.messages', { n: num(messages) })}`);
        const bar = document.getElementById('pg-bar');
        if (bar) bar.style.transform = `scaleX(${overall})`;
        const wait = document.getElementById('pg-wait');
        if (wait) {
            wait.hidden = !p.waiting;
            if (p.waiting) wait.textContent = t('progress.wait', { time: duration(p.waiting) });
        }
    }

    // ---- decks --------------------------------------------------------------------------------

    function leaveRecap() {
        window.Deck.close();
        S.account = null;
        if (S.status.authorized) goPicker();
        else {
            renderWelcome();
            if (S.status.configured) startQr();
        }
    }

    // Avatars arrive in small batches and are painted as they come. Newer requests (the screen the user is
    // looking at now) jump the queue; every id is asked for once per session, the main process caches on disk.
    const avatarQueue = [];
    const avatarAsked = new Set();
    let avatarBusy = false;
    async function loadAvatars(ids) {
        const fresh = Array.from(new Set(ids.map(String))).filter((id) => !avatarAsked.has(id));
        fresh.forEach((id) => avatarAsked.add(id));
        avatarQueue.unshift(...fresh);
        if (avatarBusy) return;
        avatarBusy = true;
        while (avatarQueue.length && S.status.authorized) {
            try {
                paintAvatars(await call('recap:avatars', avatarQueue.splice(0, 8)));
            } catch {
                break; // avatars are decoration
            }
        }
        avatarQueue.length = 0;
        avatarBusy = false;
    }

    function openAccount(stats, index = 0) {
        S.screen = 'deck';
        S.account = stats;
        S.accountIndex = index;
        S.deckStats = stats;
        window.Deck.open({
            canShare: S.status.authorized,
            slides: window.Slides.accountDeck(stats),
            startIndex: index,
            shotName: `chat-recap-${stats.year}`,
            onClose: leaveRecap,
            onOpenChat: openChat,
            onAction: deckAction,
            onIndex: (i) => (S.accountIndex = i),
        });
        if (stats.source === 'telegram') {
            loadAvatars(['me', ...stats.topPeople.map((p) => p.id), ...stats.topGroups.map((g) => g.id), ...stats.monthly.map((m) => m.id).filter(Boolean), ...stats.chats.slice(0, 12).map((c) => c.id)]);
        }
    }

    function openChatDeck(stats) {
        S.screen = 'deck';
        S.deckStats = stats;
        window.Deck.open({
            canShare: S.status.authorized,
            slides: window.Slides.chatDeck(stats),
            backLabel: S.account ? t('deck.back') : null,
            shotName: `chat-recap-${stats.year}-${stats.chat.title}`,
            onClose: () => (S.account ? openAccount(S.account, S.accountIndex) : leaveRecap()),
            onOpenChat: () => {},
            onAction: deckAction,
        });
        if (stats.source === 'telegram') loadAvatars(['me', stats.chat.id, ...stats.senders.filter((x) => !x.isMe).map((x) => `u${x.id}`)]);
    }

    function openCalls() {
        if (!S.account || !S.account.calls.answered) return;
        closeOverlay();
        S.screen = 'deck';
        S.deckStats = { ...S.account, kind: 'calls' };
        window.Deck.open({
            canShare: S.status.authorized,
            slides: window.Slides.callsDeck(S.account),
            backLabel: t('deck.back'),
            shotName: `chat-recap-${S.account.year}-calls`,
            onClose: () => openAccount(S.account, S.accountIndex),
            onOpenChat: () => {},
            onAction: deckAction,
        });
        if (S.account.source === 'telegram') loadAvatars(['me', ...S.account.calls.people.map((p) => p.id)]);
    }

    async function openChat(id) {
        closeOverlay();
        try {
            openChatDeck(await call('recap:chat', id));
        } catch (err) {
            toast(errorText(err), 'bad');
        }
    }

    // ---- overlays -----------------------------------------------------------------------------

    function closeOverlay() {
        overlay.innerHTML = '';
        overlay.className = '';
        document.body.classList.remove('modal-open');
    }

    function showOverlay(html, cls) {
        overlay.innerHTML = html;
        overlay.className = `open ${cls || ''}`;
        document.body.classList.add('modal-open');
    }

    function openHub() {
        if (!S.account) return;
        const chats = S.account.chats.filter((c) => c.total > 0);
        showOverlay(
            `<div class="sheet hub">
                <div class="sheet-head"><div><h2>${t('hub.title')}</h2><p class="muted">${t('hub.sub')}</p></div><input type="search" id="hub-search" placeholder="${t('hub.search')}"><button class="chip-btn" data-act="close-overlay">✕</button></div>
                <div class="hub-grid">
                    ${
                        S.account.calls.answered
                            ? `<button class="hub-card hub-calls" data-act="open-calls" data-title="${esc(t('hub.calls').toLowerCase())}">
                            <i>☎</i><span><b>${t('hub.calls')}</b><small>${esc(window.UI.duration(S.account.calls.dur))}</small></span><em>${S.account.calls.answered}</em>
                        </button>`
                            : ''
                    }
                    ${chats
                        .map(
                            (c, i) => `
                        <button class="hub-card" data-hub-chat="${esc(c.id)}" data-title="${esc(c.title.toLowerCase())}">
                            <i>${i + 1}</i>${avatar(c.id, c.title)}
                            <span><b>${esc(c.title)}</b><small>${t(`type.${c.type}`)}</small></span>
                            <em>${compact(c.total)}</em>
                        </button>`
                        )
                        .join('')}
                </div>
            </div>`,
            'wide'
        );
        paintAvatars();
        if (S.account.source === 'telegram') loadAvatars(chats.slice(0, 40).map((c) => c.id));
    }

    // ---- share with a contact ---------------------------------------------------------------

    function deckAction(action) {
        if (action === 'hub') openHub();
        else if (action === 'calls') openCalls();
        else if (action === 'share') openShare();
    }

    function shareSummary() {
        const s = S.deckStats;
        const footer = t('share.footer');
        if (s.kind === 'chat') {
            return { title: `${s.chat.title} · ${s.year}`, text: t('share.lineChat', { total: num(s.totals.total), days: num(s.all.activeDays) }), footer };
        }
        if (s.kind === 'calls') {
            return { title: `Chat Recap ${s.year} · ${t('calls.kicker')}`, text: `${window.UI.duration(s.calls.dur)} · ${num(s.calls.answered)} ${window.I18N.plural(s.calls.answered, 'p.calls')}`, footer };
        }
        return {
            title: `Chat Recap ${s.year}`,
            text: t('share.lineAccount', { sent: num(s.totals.sent), people: num(s.totals.people), days: num(s.me.activeDays) }),
            footer,
        };
    }

    function renderShare() {
        const sh = S.share;
        const picked = sh.list.find((x) => x.id === sh.selected);
        const label = (x) => (x.kind === 'saved' ? t('share.saved') : x.name);
        showOverlay(
            `<div class="sheet hub">
                <div class="sheet-head"><div><h2>${t('share.title')}</h2><p class="muted">${t('share.sub')}</p></div><input type="search" id="share-search" placeholder="${t('share.search')}" value="${esc(sh.query)}"><button class="chip-btn" data-act="close-overlay">✕</button></div>
                <div class="hub-grid">
                    ${sh.list
                        .map(
                            (x) => `
                        <button class="hub-card ${x.id === sh.selected ? 'on' : ''}" data-share-target="${esc(x.id)}" data-title="${esc(`${label(x)} ${x.username || ''}`.toLowerCase())}">
                            ${avatar(x.kind === 'saved' ? 'me' : x.id, label(x))}
                            <span><b>${esc(label(x))}</b><small>${x.username ? '@' + esc(x.username) : '&nbsp;'}</small></span>
                        </button>`
                        )
                        .join('')}
                </div>
                <div class="share-bar">
                    <span>${picked ? `<b>${esc(t('share.to', { name: label(picked) }))}</b>` : `<span class="muted">${t('err.SHARE_TARGET_UNKNOWN')}</span>`} · ${t('share.slides', { n: window.Deck.count() })}</span>
                    ${sh.premium ? `<div class="tabs"><button class="${sh.mode === 'rich' ? 'on' : ''}" data-share-mode="rich">${t('share.modeRich')}</button><button class="${sh.mode === 'album' ? 'on' : ''}" data-share-mode="album">${t('share.modeAlbum')}</button></div>` : ''}
                    <span class="spacer"></span>
                    <button class="btn" data-act="share-send" ${picked ? '' : 'disabled'}>${t('share.send')} →</button>
                </div>
                <p class="muted small">${t(sh.mode === 'rich' ? 'share.richHint' : 'share.albumHint')} ${S.deckStats.kind === 'account' ? t('share.note') : ''}</p>
            </div>`,
            'wide'
        );
        paintAvatars();
        filterShare();
    }

    function filterShare() {
        const q = (S.share.query || '').trim().toLowerCase();
        overlay.querySelectorAll('[data-share-target]').forEach((c) => (c.hidden = !!q && !c.dataset.title.includes(q)));
    }

    async function openShare() {
        if (!S.deckStats || !S.status.authorized) return;
        showOverlay(`<div class="sheet"><div class="share-status"><div class="spinner"></div>${t('loading')}</div></div>`);
        try {
            const res = await call('share:targets');
            S.share = { list: res.list, premium: res.premium, mode: res.premium ? 'rich' : 'album', selected: null, query: '' };
            renderShare();
            loadAvatars(res.list.filter((x) => x.kind !== 'saved').map((x) => x.id));
        } catch (err) {
            closeOverlay();
            toast(errorText(err), 'bad');
        }
    }

    async function sendShare() {
        const sh = S.share;
        const target = sh && sh.list.find((x) => x.id === sh.selected);
        if (!target) return toast(t('err.SHARE_TARGET_UNKNOWN'), 'bad');
        const name = target.kind === 'saved' ? t('share.saved') : target.name;
        const status = (text) => showOverlay(`<div class="sheet"><div class="share-status"><div class="spinner"></div><b id="share-status">${esc(text)}</b></div></div>`);
        try {
            status(t('share.capturing'));
            await call('share:begin');
            await window.Deck.captureAll(() => call('share:grab'));
            status(t('share.sending', { done: 0, total: window.Deck.count() }));
            const res = await call('share:send', { targetId: target.id, mode: sh.mode, ...shareSummary() });
            closeOverlay();
            toast(res.fallbackFrom ? t('share.doneFallback', { name, code: res.fallbackFrom }) : t('share.done', { name }));
        } catch (err) {
            closeOverlay();
            toast(errorText(err), 'bad');
        }
    }

    function openSettings() {
        showOverlay(
            `<form class="sheet settings" data-form="settings">
                <div class="sheet-head"><h2>${t('settings.title')}</h2><button type="button" class="chip-btn" data-act="close-overlay">✕</button></div>
                <label>${t('settings.stopWords')}<textarea name="stopWords" rows="9" spellcheck="false">${esc(S.settings.stopWords.join(', '))}</textarea></label>
                <p class="muted small">${t('settings.stopHint')}</p>
                <label class="check"><input type="checkbox" data-mood-toggle ${S.settings.mood ? 'checked' : ''}>${t('mood.toggle')}</label>
                <div class="actions">
                    <button class="btn">${t('settings.save')}</button>
                    <button type="button" class="btn btn-ghost" data-act="reset-settings">${t('settings.reset')}</button>
                    <span class="spacer"></span>
                    <button type="button" class="btn btn-ghost btn-danger" data-act="clear-cache">${t('settings.clearCache')}</button>
                </div>
            </form>`
        );
    }

    // ---- actions ------------------------------------------------------------------------------

    function rerender() {
        if (S.screen === 'welcome') renderWelcome();
        else if (S.screen === 'picker' && S.dialogs) {
            renderPicker();
            paintAvatars();
        }
    }

    async function setYear(year) {
        S.settings = await call('settings:save', { ...S.settings, year });
        if (S.screen === 'picker') goPicker();
        else rerender();
    }

    async function openOffline(channel, arg) {
        try {
            S.offlineBusy = true;
            const stats = await call(channel, arg).finally(() => (S.offlineBusy = false));
            if (!stats) return;
            if (stats.moodError) toast(t('mood.error', { code: stats.moodError }), 'bad');
            if (stats.kind === 'chat') {
                S.account = null;
                openChatDeck(stats);
            } else openAccount(stats, 0);
        } catch (err) {
            toast(errorText(err), 'bad');
            if (S.screen === 'progress') leaveRecap();
        }
    }

    const actions = {
        lang() {
            window.I18N.setLang(window.I18N.lang === 'ru' ? 'en' : 'ru');
            rerender();
        },
        settings: openSettings,
        'close-overlay': closeOverlay,
        'share-send': sendShare,
        'open-apps': () => call('app:openTelegramApps'),
        'mode-qr': startQr,
        'mode-phone'() {
            call('tg:qrCancel').catch(() => {});
            S.auth = { ...S.auth, mode: 'phone', step: 'phone', error: '' };
            refreshAuth();
        },
        'auth-restart': startQr,
        'change-keys'() {
            call('tg:qrCancel').catch(() => {});
            S.auth = { ...S.auth, mode: 'setup', error: '' };
            refreshAuth();
        },
        import: () => openOffline('import:pick', S.settings.year),
        demo: () => openOffline('demo:build', { year: S.settings.year, lang: window.I18N.lang }),
        'retry-dialogs': goPicker,
        'open-calls': openCalls,
        build,
        stop: () => call('recap:cancel'),
        async logout() {
            await call('tg:logout').catch(() => {});
            avatarAsked.clear();
            S.status = await call('tg:status');
            S.dialogs = null;
            renderWelcome();
            if (S.status.configured) startQr();
        },
        async 'reset-settings'() {
            const defaults = await call('settings:defaults');
            S.settings = await call('settings:save', { ...defaults, year: S.settings.year });
            openSettings();
        },
        async 'clear-cache'() {
            await call('cache:clear');
            toast(t('settings.cacheCleared'));
        },
    };

    document.addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]');
        if (act && act.tagName !== 'SELECT' && actions[act.dataset.act]) return actions[act.dataset.act](e);
        const hub = e.target.closest('[data-hub-chat]');
        if (hub) return openChat(hub.dataset.hubChat);
        const shareTarget = e.target.closest('[data-share-target]');
        if (shareTarget && S.share) {
            S.share.selected = shareTarget.dataset.shareTarget;
            return renderShare();
        }
        const shareMode = e.target.closest('[data-share-mode]');
        if (shareMode && S.share) {
            S.share.mode = shareMode.dataset.shareMode;
            return renderShare();
        }
        if (e.target === overlay) return closeOverlay();
        const filter = e.target.closest('[data-filter]');
        if (filter) {
            S.filter = filter.dataset.filter;
            return applyFilter();
        }
        const preset = e.target.closest('[data-preset]');
        if (preset) return applyPreset(preset.dataset.preset);
        const scope = e.target.closest('.seg [data-scope]');
        if (scope) {
            S.scopes.set(scope.closest('.row').dataset.id, scope.dataset.scope);
            return syncPicker();
        }
    });

    document.addEventListener('change', async (e) => {
        if (e.target.matches('[data-act="year"]')) setYear(Number(e.target.value));
        if (e.target.matches('[data-mood-toggle]')) S.settings = await call('settings:save', { ...S.settings, mood: e.target.checked });
    });

    document.addEventListener('input', (e) => {
        if (e.target.id === 'picker-search') applyFilter();
        if (e.target.id === 'share-search' && S.share) {
            S.share.query = e.target.value;
            filterShare();
        }
        if (e.target.id === 'hub-search') {
            const q = e.target.value.trim().toLowerCase();
            overlay.querySelectorAll('.hub-card').forEach((c) => (c.hidden = !!q && !c.dataset.title.includes(q)));
        }
    });

    document.addEventListener('submit', async (e) => {
        const form = e.target.closest('[data-form]');
        if (!form) return;
        e.preventDefault();
        const data = new FormData(form);
        if (form.dataset.form === 'settings') {
            const stopWords = String(data.get('stopWords') || '').split(/[\s,]+/).map((w) => w.trim().toLowerCase()).filter(Boolean);
            S.settings = await call('settings:save', { ...S.settings, stopWords });
            closeOverlay();
            return;
        }
        if (forms[form.dataset.form]) forms[form.dataset.form](data);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('open')) {
            e.stopPropagation();
            closeOverlay();
        }
    }, true);

    window.bridge.on('tg:qr', ({ image }) => {
        S.auth.qr = image;
        if (S.screen === 'welcome' && S.auth.mode === 'qr' && S.auth.step !== 'password') refreshAuth();
    });
    window.bridge.on('tg:auth', (ev) => {
        if (ev.step === 'done') return loggedIn(ev.me);
        if (ev.step === 'password') {
            S.auth.step = 'password';
            S.auth.hint = ev.hint;
            S.auth.busy = false;
        } else if (ev.step === 'password-error' || ev.step === 'error') {
            S.auth.error = errorText(new Error(ev.error));
            S.auth.busy = false;
        }
        if (S.screen === 'welcome') refreshAuth();
    });
    window.bridge.on('recap:progress', onProgress);
    window.bridge.on('share:progress', ({ done, total }) => {
        const el = document.getElementById('share-status');
        if (el) el.textContent = t('share.sending', { done, total });
    });

    // ---- boot ---------------------------------------------------------------------------------

    (async function boot() {
        app.innerHTML = `<div class="center-note full"><div class="spinner"></div></div>`;
        try {
            S.settings = await call('settings:get');
            S.status = await call('tg:status');
        } catch (err) {
            toast(errorText(err), 'bad');
        }
        if (S.status.authorized) return goPicker();
        renderWelcome();
        if (S.status.configured) startQr();
    })();

    // Used by scripts/shots.js to drive the UI in automated screenshots.
    window.__recap = { S, openOffline, openChat, openCalls, openHub, openSettings, renderShare, renderProgress, onProgress };
})();
