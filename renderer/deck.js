// Stories-style slide player: segmented progress, autoplay, keyboard / click navigation.
(function () {
    const { esc, call, toast } = window.UI;
    const t = (...a) => window.I18N.t(...a);

    const SLIDE_MS = 9000;
    let state = null;

    const autoplayOn = () => localStorage.getItem('autoplay') !== '0';

    function open({ slides, startIndex = 0, backLabel, shotName, canShare, onClose, onOpenChat, onAction, onIndex }) {
        close();
        const app = document.getElementById('app');
        app.innerHTML = `
            <div class="deck">
                <div class="deck-progress">${slides.map(() => '<i><b></b></i>').join('')}</div>
                <div class="deck-top">
                    <button class="chip-btn" data-deck="close">← ${esc(backLabel || t('deck.close'))}</button>
                    <span class="spacer"></span>
                    ${canShare ? `<button class="chip-btn" data-deck="share">${t('share.button')}</button>` : ''}
                    <button class="chip-btn" data-deck="hub">${t('deck.chats')}</button>
                    <button class="chip-btn" data-deck="play"></button>
                    <button class="chip-btn" data-deck="music"></button>
                    <button class="chip-btn" data-deck="shot">${t('savePng')}</button>
                </div>
                <div class="deck-stage">
                    ${slides
                        .map(
                            (s, i) => `
                        <section class="slide ${s.theme}" data-slide="${esc(s.id)}" data-i="${i}">
                            <div class="blobs"><i></i><i></i><i></i></div>
                            <div class="slide-in">${s.html}</div>
                        </section>`
                        )
                        .join('')}
                </div>
            </div>`;

        const root = app.querySelector('.deck');
        state = {
            root,
            slides,
            index: -1,
            playing: autoplayOn(),
            elapsed: 0,
            last: 0,
            raf: 0,
            shotName: shotName || 'chat-recap',
            onClose,
            onOpenChat,
            onAction,
            onIndex,
            sections: Array.from(root.querySelectorAll('.slide')),
            segments: Array.from(root.querySelectorAll('.deck-progress b')),
        };
        root.addEventListener('click', onClick);
        root.addEventListener('keydown', onRowKey);
        document.addEventListener('keydown', onKey);
        updatePlayButton();
        updateMusicButton();
        window.Music.start();
        show(Math.min(startIndex, slides.length - 1));
        state.raf = requestAnimationFrame(tick);
        window.UI.paintAvatars();
    }

    function close() {
        if (!state) return;
        cancelAnimationFrame(state.raf);
        document.removeEventListener('keydown', onKey);
        state = null;
        window.Music.stop(); // fades out; reopening a deck right away cancels it
    }

    function updateMusicButton() {
        const btn = state.root.querySelector('[data-deck="music"]');
        const on = window.Music.enabled();
        btn.textContent = `♪ ${t(on ? 'deck.musicOn' : 'deck.musicOff')}`;
        btn.classList.toggle('off', !on);
        btn.setAttribute('aria-pressed', String(on));
    }

    /** Arrangement per slide: quiet opening, softer minor loop on the mood slides, everything in for the finale. */
    function musicScene(index) {
        if (index === state.slides.length - 1) return { level: 3, mood: 'bright' };
        if (index === 0) return { level: 1, mood: 'bright' };
        if (/mood|emotions|warm/.test(state.slides[index].id)) return { level: 1, mood: 'calm' };
        return { level: 2, mood: 'bright' };
    }

    function updatePlayButton() {
        state.root.querySelector('[data-deck="play"]').textContent = state.playing ? `❚❚ ${t('deck.pause')}` : `▶ ${t('deck.play')}`;
    }

    function tick(now) {
        if (!state) return;
        const dt = state.last ? now - state.last : 0;
        state.last = now;
        const isLast = state.index === state.slides.length - 1;
        if (state.playing && !isLast && !document.hidden && !document.body.classList.contains('modal-open')) {
            state.elapsed += dt;
            if (state.elapsed >= SLIDE_MS) {
                show(state.index + 1);
            }
        }
        const seg = state.segments[state.index];
        if (seg) seg.style.transform = `scaleX(${isLast || !state.playing ? 1 : Math.min(1, state.elapsed / SLIDE_MS)})`;
        state.raf = requestAnimationFrame(tick);
    }

    function countUp(el) {
        const target = Number(el.dataset.count) || 0;
        const fmt = (v) => Math.round(v).toLocaleString(window.I18N.lang === 'ru' ? 'ru-RU' : 'en-US');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('no-motion')) {
            el.textContent = fmt(target);
            return;
        }
        const start = performance.now();
        const dur = 1400;
        const step = (now) => {
            if (!el.isConnected) return;
            const p = Math.min(1, (now - start) / dur);
            el.textContent = fmt(target * (1 - Math.pow(1 - p, 4)));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }

    function show(index) {
        if (!state || index < 0 || index >= state.slides.length || index === state.index) return;
        const forward = index > state.index;
        state.index = index;
        state.elapsed = 0;
        state.sections.forEach((sec, i) => sec.classList.toggle('active', i === index));
        state.segments.forEach((seg, i) => (seg.style.transform = `scaleX(${i < index ? 1 : 0})`));

        const sec = state.sections[index];
        const still = document.body.classList.contains('no-motion');
        // Re-trigger CSS-driven charts.
        sec.classList.remove('run');
        void sec.offsetWidth;
        sec.classList.add('run');
        sec.querySelectorAll('[data-a]').forEach((el, i) => {
            if (still) return;
            el.animate(
                [
                    { opacity: 0, transform: `translateY(${forward ? 28 : -28}px)` },
                    { opacity: 1, transform: 'none' },
                ],
                { duration: 620, delay: 90 * i, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }
            );
        });
        sec.querySelectorAll('[data-count]').forEach(countUp);

        if (index === state.slides.length - 1 && window.confetti && !still) {
            setTimeout(() => {
                if (!state || state.index !== index) return;
                window.confetti({ particleCount: 140, spread: 90, origin: { y: 0.65 }, colors: ['#c6ff3d', '#ff4b3e', '#7b5cff', '#ffffff', '#2aabee'] });
            }, 450);
        }
        window.Music.scene(musicScene(index));
        if (state.onIndex) state.onIndex(index);
    }

    async function shot() {
        if (!state) return;
        const wasPlaying = state.playing;
        state.playing = false;
        document.body.classList.add('shooting');
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        try {
            const file = await call('shot:save', `${state.shotName}-${state.slides[state.index].id}`);
            if (file) toast(t('deck.saved', { path: file }));
        } catch (err) {
            toast(window.UI.errorText(err), 'bad');
        } finally {
            document.body.classList.remove('shooting');
            if (state) state.playing = wasPlaying;
        }
    }

    /** Shows every slide without chrome or motion and calls `grab()` for each. Restores the deck after. */
    async function captureAll(grab) {
        if (!state) return 0;
        const prev = { index: state.index, playing: state.playing };
        const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        state.playing = false;
        document.body.classList.add('shooting', 'no-motion', 'sharing');
        let n = 0;
        try {
            for (let i = 0; i < state.slides.length; i++) {
                state.index = -1; // force a re-render of the slide
                show(i);
                await frames();
                await new Promise((r) => setTimeout(r, 160));
                await grab(i);
                n++;
                if (!state) break;
            }
        } finally {
            document.body.classList.remove('shooting', 'no-motion', 'sharing');
            if (state) {
                state.index = -1;
                show(prev.index);
                state.playing = prev.playing;
            }
        }
        return n;
    }

    function act(action) {
        if (!state) return;
        if (action === 'shot') return shot();
        if (action === 'close' || action === 'back') return state.onClose && state.onClose();
        if (action === 'play') {
            state.playing = !state.playing;
            localStorage.setItem('autoplay', state.playing ? '1' : '0');
            updatePlayButton();
            return;
        }
        if (action === 'music') {
            window.Music.toggle();
            window.Music.scene(musicScene(state.index));
            updateMusicButton();
            return;
        }
        if (state.onAction) state.onAction(action);
    }

    function onClick(e) {
        if (!state) return;
        const deckBtn = e.target.closest('[data-deck]');
        if (deckBtn) return act(deckBtn.dataset.deck);
        const chat = e.target.closest('[data-open-chat]');
        if (chat) return state.onOpenChat && state.onOpenChat(chat.dataset.openChat);
        const action = e.target.closest('[data-action]');
        if (action) return act(action.dataset.action);
        if (e.target.closest('button, a, input')) return;
        if (!e.target.closest('.deck-stage')) return;
        if (e.clientX < window.innerWidth * 0.28) show(state.index - 1);
        else show(state.index + 1);
    }

    function onRowKey(e) {
        if (e.key !== 'Enter') return;
        const chat = e.target.closest('[data-open-chat]');
        if (chat && state && state.onOpenChat) state.onOpenChat(chat.dataset.openChat);
    }

    function onKey(e) {
        if (!state || document.body.classList.contains('modal-open')) return;
        if (e.target.closest && e.target.closest('input, textarea')) return;
        if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
            e.preventDefault();
            show(state.index + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
            e.preventDefault();
            show(state.index - 1);
        } else if (e.key === 'Home') show(0);
        else if (e.key === 'End') show(state.slides.length - 1);
        else if (e.key === 'p' || e.key === 'з') act('play');
        else if (e.key === 'm' || e.key === 'ь') act('music');
        else if (e.key === 'Escape') act('close');
    }

    window.Deck = { open, close, captureAll, show: (i) => show(i), isOpen: () => !!state, count: () => (state ? state.slides.length : 0) };
})();
