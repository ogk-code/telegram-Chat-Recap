// Small rendering helpers shared by screens and slides. Everything user-controlled goes through esc().
(function () {
    const esc = (value) =>
        String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

    const locale = () => (window.I18N.lang === 'ru' ? 'ru-RU' : 'en-US');
    const num = (n) => Math.round(Number(n) || 0).toLocaleString(locale());

    /** Compact for tight spots: 12 345 -> 12.3K */
    const compact = (n) => new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n) || 0);

    function duration(sec) {
        const { t } = window.I18N;
        sec = Math.max(0, Math.round(sec || 0));
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        if (h > 0) return m ? `${num(h)} ${t('u.h')} ${m} ${t('u.min')}` : `${num(h)} ${t('u.h')}`;
        if (m > 0) return `${m} ${t('u.min')}`;
        return `${sec} ${t('u.sec')}`;
    }

    /** Splits a duration into a big value + unit for hero numbers. */
    function bigDuration(sec) {
        const { plural } = window.I18N;
        sec = Math.max(0, sec || 0);
        if (sec >= 2 * 3600) {
            const h = Math.round(sec / 3600);
            return { value: h, unit: plural(h, 'p.hours') };
        }
        const m = Math.max(1, Math.round(sec / 60));
        return { value: m, unit: plural(m, 'p.minutes') };
    }

    const monthName = (m, style = 'long') => new Intl.DateTimeFormat(locale(), { month: style }).format(new Date(2021, m, 1));
    // 2024-01-01 is a Monday.
    const weekdayName = (wd, style = 'short') => new Intl.DateTimeFormat(locale(), { weekday: style }).format(new Date(2024, 0, 1 + wd));
    const dayLabel = (year, doy) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(new Date(year, 0, 1 + doy));
    const tsLabel = (ts) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(new Date(ts * 1000));

    function hue(text) {
        let h = 0;
        for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) % 360;
        return h;
    }

    function initials(title) {
        const parts = String(title || '?').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        const first = Array.from(parts[0])[0] || '';
        const second = parts.length > 1 ? Array.from(parts[1])[0] || '' : '';
        return (first + second).toUpperCase();
    }

    /** Avatar bubble: initials on a hue derived from the name; a real photo is painted over it later. */
    function avatar(id, title, cls = '') {
        return `<span class="ava ${cls}" data-ava="${esc(id)}" style="--h:${hue(title || id)}"><i>${esc(initials(title))}</i></span>`;
    }

    const avatarCache = new Map();
    function paintAvatars(map) {
        for (const [id, src] of Object.entries(map || {})) avatarCache.set(String(id), src);
        document.querySelectorAll('[data-ava]').forEach((el) => {
            const src = avatarCache.get(el.dataset.ava);
            if (src) {
                el.style.backgroundImage = `url("${src}")`;
                el.classList.add('has-img');
            }
        });
    }

    let toastTimer = null;
    function toast(message, kind = '') {
        const el = document.getElementById('toast');
        el.textContent = message;
        el.className = `show ${kind}`;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => (el.className = ''), 3600);
    }

    /** Calls the main process; throws an Error whose message is a machine-readable code. */
    async function call(channel, ...args) {
        const res = await window.bridge.invoke(channel, ...args);
        if (res && res.ok) return res.data;
        const err = new Error((res && res.error) || 'UNKNOWN');
        err.seconds = (res && res.seconds) || 0;
        throw err;
    }

    function errorText(err) {
        const { t, has } = window.I18N;
        const code = String((err && err.message) || err || 'UNKNOWN');
        if (/^FLOOD/.test(code) || (err && err.seconds)) return t('err.FLOOD', { time: duration(err.seconds || 60) });
        return has(`err.${code}`) ? t(`err.${code}`) : t('err.generic', { code });
    }

    window.UI = { esc, num, compact, duration, bigDuration, monthName, weekdayName, dayLabel, tsLabel, hue, initials, avatar, paintAvatars, toast, call, errorText };
})();
