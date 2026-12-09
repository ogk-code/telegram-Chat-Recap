// Turns statistics (see src/analyze.js) into slide decks. Pure string building: no DOM access here.
(function () {
    const { esc, num, compact, duration, bigDuration, monthName, weekdayName, dayLabel, tsLabel, avatar } = window.UI;
    const t = (...a) => window.I18N.t(...a);
    const plural = (...a) => window.I18N.plural(...a);

    const count = (n) => `<span data-count="${Math.round(n || 0)}">0</span>`;
    const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
    const sumRange = (arr, from, to) => arr.slice(from, to).reduce((a, b) => a + b, 0);

    // ---- building blocks --------------------------------------------------------------------

    function hero({ kicker, value, unit, lead, small }) {
        return `
            <div class="hero">
                ${kicker ? `<div class="kicker" data-a>${kicker}</div>` : ''}
                <div class="mega ${small ? 'mega-s' : ''}" data-a>${value}${unit ? `<em>${unit}</em>` : ''}</div>
                ${lead ? `<div class="lead" data-a>${lead}</div>` : ''}
            </div>`;
    }

    function facts(items) {
        const list = items.filter(Boolean);
        if (!list.length) return '';
        return `<div class="facts" data-a>${list
            .map((f) => `<div class="fact"><b>${f.value}</b><span>${f.label}</span>${f.sub ? `<small>${f.sub}</small>` : ''}</div>`)
            .join('')}</div>`;
    }

    function calendar(days, year, daysInYear) {
        const offset = (new Date(year, 0, 1).getDay() + 6) % 7;
        const max = Math.max(1, ...days);
        const cols = Math.ceil((offset + daysInYear) / 7);
        let cells = '';
        for (let i = 0; i < offset; i++) cells += '<i class="x"></i>';
        for (let d = 0; d < daysInYear; d++) {
            const v = days[d] || 0;
            const level = v ? Math.min(4, 1 + Math.floor(Math.sqrt(v / max) * 3.999)) : 0;
            cells += `<i class="l${level}" title="${esc(dayLabel(year, d))}: ${num(v)}"></i>`;
        }
        let months = '';
        for (let m = 0; m < 12; m++) {
            const doy = Math.round((Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / 864e5);
            months += `<span style="grid-column:${Math.floor((doy + offset) / 7) + 1}">${esc(monthName(m, 'short'))}</span>`;
        }
        return `
            <div class="cal" data-a>
                <div class="cal-months" style="grid-template-columns:repeat(${cols},1fr)">${months}</div>
                <div class="cal-grid" style="grid-template-columns:repeat(${cols},1fr)">${cells}</div>
            </div>`;
    }

    function clock(hours) {
        const max = Math.max(1, ...hours);
        const peak = hours.indexOf(Math.max(...hours));
        const r0 = 30;
        const r1 = 100;
        const pt = (r, deg) => {
            const a = ((deg - 90) * Math.PI) / 180;
            return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
        };
        let wedges = '';
        for (let h = 0; h < 24; h++) {
            const r = r0 + (r1 - r0) * Math.sqrt(hours[h] / max);
            const a0 = h * 15 + 1.2;
            const a1 = (h + 1) * 15 - 1.2;
            wedges += `<path class="${h === peak ? 'peak' : ''}" style="--i:${h}" d="M ${pt(r0, a0)} L ${pt(r, a0)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${pt(r, a1)} L ${pt(r0, a1)} A ${r0} ${r0} 0 0 0 ${pt(r0, a0)} Z"/>`;
        }
        const labels = [0, 6, 12, 18].map((h) => `<text x="${pt(116, h * 15).split(' ')[0]}" y="${pt(116, h * 15).split(' ')[1]}">${h}</text>`).join('');
        return `<svg class="clock" viewBox="-128 -128 256 256" data-a><circle r="${r1}" class="ring"/>${wedges}${labels}</svg>`;
    }

    function weekdays(wd) {
        const max = Math.max(1, ...wd);
        const peak = wd.indexOf(Math.max(...wd));
        return `<div class="bars" data-a>${wd
            .map((v, i) => `<div class="bar ${i === peak ? 'peak' : ''}"><i style="--v:${(v / max).toFixed(3)}"></i><span>${esc(weekdayName(i))}</span></div>`)
            .join('')}</div>`;
    }

    function rank(items, { open = false, fmt = num } = {}) {
        const max = Math.max(1, ...items.map((i) => i.value));
        return `<ol class="rank" data-a>${items
            .map(
                (it, i) => `
                <li ${open ? `data-open-chat="${esc(it.id)}" tabindex="0"` : ''}>
                    <span class="pos">${i + 1}</span>
                    ${avatar(it.id, it.title)}
                    <span class="who"><b>${esc(it.title)}</b>${it.sub ? `<small>${it.sub}</small>` : ''}</span>
                    <span class="meter"><i style="--v:${(it.value / max).toFixed(3)}"></i></span>
                    <span class="val">${fmt(it.value)}</span>
                </li>`
            )
            .join('')}</ol>`;
    }

    function split(left, right) {
        const total = Math.max(1, left.value + right.value);
        const lp = Math.round((left.value / total) * 100);
        return `
            <div class="split" data-a>
                <div class="split-bar"><i style="--v:${lp}%"></i></div>
                <div class="split-legend">
                    <span><b>${lp}%</b> ${esc(left.label)} · ${num(left.value)}</span>
                    <span>${num(right.value)} · ${esc(right.label)} <b>${100 - lp}%</b></span>
                </div>
            </div>`;
    }

    function cloud(words, limit = 26) {
        const list = words.slice(0, limit);
        if (!list.length) return '';
        const max = list[0][1];
        return `<div class="cloud" data-a>${list
            // Size follows frequency, with a gentle rank decay so near-equal counts still form a hierarchy.
            .map(([w, n], i) => `<span class="${i === 0 ? 'top' : ''}" style="--s:${((0.3 + 0.7 * Math.sqrt(n / max)) * (1 - (0.5 * i) / list.length)).toFixed(3)}" title="${num(n)}">${esc(w)}</span>`)
            .join('')}</div>`;
    }

    function emojiRow(list, limit = 6) {
        const items = list.slice(0, limit);
        if (!items.length) return '';
        return `<div class="emojis" data-a>${items.map(([e, n], i) => `<div class="${i === 0 ? 'top' : ''}"><span>${esc(e)}</span><small>${compact(n)}</small></div>`).join('')}</div>`;
    }

    function mediaTiles(b) {
        const k = b.kinds;
        const tiles = [
            ['📷', k.photo, 'm.photo'],
            ['🎬', k.video, 'm.video'],
            ['🎙', k.voice, 'm.voice', b.voiceDur],
            ['⭕', k.round, 'm.round', b.roundDur],
            ['🧸', k.sticker, 'm.sticker'],
            ['🎞', k.gif, 'm.gif'],
            ['📎', k.file + k.audio, 'm.file'],
            ['🔗', b.links, 'm.link'],
        ].filter((x) => x[1] > 0);
        return `<div class="tiles" data-a>${tiles
            .map(([icon, n, key, dur]) => `<div class="tile"><span class="ico">${icon}</span><b>${count(n)}</b><span>${plural(n, key)}</span>${dur ? `<small>${duration(dur)}</small>` : ''}</div>`)
            .join('')}</div>`;
    }

    function quote(text, caption) {
        if (!text) return '';
        return `<figure class="quote" data-a><blockquote>${esc(text)}</blockquote>${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
    }

    function vibeFacts(b) {
        return facts([
            b.laughs && { value: count(b.laughs), label: t('vibe.laughs') },
            b.questions && { value: count(b.questions), label: t('vibe.questions') },
            b.swears && { value: count(b.swears), label: t('vibe.swears') },
            b.shouts && { value: count(b.shouts), label: t('vibe.shouts') },
            b.edited && { value: count(b.edited), label: t('vibe.edited') },
            b.fwd && { value: count(b.fwd), label: t('vibe.fwd'), sub: b.fwdTop[0] ? esc(t('vibe.fwdFrom', { name: b.fwdTop[0][0] })) : '' },
        ]);
    }

    function streakText(streak, year) {
        if (!streak || streak.len < 2) return '';
        return `${esc(dayLabel(year, streak.start))} — ${esc(dayLabel(year, streak.end))}`;
    }

    function timeSlide(b, kicker) {
        const n = Math.max(1, b.n);
        const night = pct(sumRange(b.hours, 0, 5) + b.hours[23], n);
        return `
            <div class="cols">
                <div class="col-fit">${clock(b.hours)}</div>
                <div class="col">
                    <div class="kicker" data-a>${kicker}</div>
                    <div class="mega mega-s" data-a>${String(b.peakHour).padStart(2, '0')}:00</div>
                    <div class="lead" data-a>${t('time.peak', { day: esc(weekdayName(b.peakWd, 'long')) })}</div>
                    ${weekdays(b.wd)}
                    <div class="note" data-a>${t('time.night', { pct: night, count: num(b.lateNight) })}</div>
                </div>
            </div>`;
    }

    // ---- mood (on-device models) --------------------------------------------------------------

    const dateLabel = (year, month, day) => new Date(year, month, day).toLocaleDateString(window.I18N.lang === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'long', weekday: 'long' });
    const moodTitle = (index) => t(index >= 68 ? 'mood.t.sunny' : index >= 56 ? 'mood.t.bright' : index >= 46 ? 'mood.t.mixed' : index >= 36 ? 'mood.t.tense' : 'mood.t.heavy');
    const p100 = (x) => Math.round((x || 0) * 100);

    function moodBar(m) {
        const pos = p100(m.pos);
        const neg = p100(m.neg);
        const neu = Math.max(0, 100 - pos - neg);
        return `
            <div class="mood" data-a>
                <div class="mood-bar"><i class="pos" style="--v:${pos}%"></i><i class="neu" style="--v:${neu}%"></i><i class="neg" style="--v:${neg}%"></i></div>
                <div class="mood-legend"><span class="pos"><b>${pos}%</b> ${t('mood.pos')}</span><span class="neu"><b>${neu}%</b> ${t('mood.neu')}</span><span class="neg"><b>${neg}%</b> ${t('mood.neg')}</span></div>
            </div>`;
    }

    function moodMonths(months) {
        const peak = months.reduce((best, m, i) => (m.index != null && (best < 0 || m.index > months[best].index) ? i : best), -1);
        return `<div class="bars bars-mood" data-a>${months
            .map((m, i) => `<div class="bar ${i === peak ? 'peak' : ''} ${m.index == null ? 'nil' : ''}"><em>${m.index == null ? '' : m.index}</em><i style="--v:${m.index == null ? 0 : (m.index / 100).toFixed(3)}"></i><span>${esc(monthName(i, 'short'))}</span></div>`)
            .join('')}</div>`;
    }

    function shareRank(list, prefix, limit = 6) {
        const items = list.slice(0, limit);
        if (!items.length) return '';
        const max = items[0][1] || 1;
        return `<ol class="rank rank-plain" data-a>${items
            .map(([key, share], i) => `<li><span class="pos">${i + 1}</span><span class="who"><b>${t(`${prefix}.${key}`)}</b></span><span class="meter"><i style="--v:${(share / max).toFixed(3)}"></i></span><span class="val">${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%</span></li>`)
            .join('')}</ol>`;
    }

    function accountMoodSlides(s, add) {
        const m = s.mood;
        if (!m || m.me.index == null) return;
        const parts = m.parts.map((v, i) => ({ v, i })).filter((x) => x.v != null).sort((a, b) => b.v - a.v);
        add(
            'mood',
            't-blue',
            `<div class="kicker" data-a>${t('mood.kicker')}</div>
            <h2 data-a>${moodTitle(m.me.index)}</h2>
            <div class="cols cols-top">
                <div class="col-fit col-index" data-a><div class="mega mega-s">${count(m.me.index)}</div><div class="lead">${t('mood.unit')}</div></div>
                <div class="col">${moodBar(m.me)}${moodMonths(m.months)}</div>
            </div>
            ${facts([
                m.bestMonth != null && { value: esc(monthName(m.bestMonth)), label: t('mood.best') },
                m.worstMonth != null && m.worstMonth !== m.bestMonth && { value: esc(monthName(m.worstMonth)), label: t('mood.worst') },
                parts.length > 1 && { value: t(`mood.part${parts[0].i}`), label: t('mood.bestPart') },
            ])}
            <div class="note" data-a>${t(m.partial ? 'mood.note' : 'mood.note.all', { n: num(m.mine) })}</div>`
        );
        const dayCard = (d, key, cls) =>
            d
                ? `<div class="day-card ${cls}" data-a>
                        <small>${t(key)}</small>
                        <div class="day-date">${esc(dateLabel(s.year, d.month, d.day))}</div>
                        <div class="day-sub">${t('mood.days.sub', { index: d.index, n: num(d.n) })}</div>
                        ${d.quote ? `<blockquote>${esc(d.quote.text)}</blockquote><cite>${esc(d.quote.chat)}</cite>` : ''}
                    </div>`
                : '';
        if (m.happiestDay || m.saddestDay) {
            add(
                'mood-days',
                't-night',
                `<div class="kicker" data-a>${t('mood.days.kicker')}</div>
                <h2 data-a>${t('mood.days.title')}</h2>
                <div class="day-cards">${dayCard(m.happiestDay, 'mood.days.happy', 'happy')}${dayCard(m.saddestDay, 'mood.days.sad', 'sad')}</div>`
            );
        }
        if (m.me.emotions.length >= 3) {
            add(
                'emotions',
                't-pink',
                `<div class="kicker" data-a>${t('mood.emotions.kicker')}</div>
                <h2 data-a>${t('mood.emotions.title')}</h2>
                ${shareRank(m.me.emotions, 'emo')}
                ${m.warmest ? quote(m.warmest.text, esc(t('mood.warmest', { name: m.warmest.chat }))) : ''}`
            );
        }
        if (m.me.topics.length >= 3) {
            add('topics', 't-forest', `<div class="kicker" data-a>${t('mood.topics.kicker')}</div><h2 data-a>${t('mood.topics.title')}</h2>${shareRank(m.me.topics, 'topic')}`);
        }
        if (m.ranking.length >= 3) {
            const tense = m.ranking[m.ranking.length - 1];
            add(
                'warm',
                't-coral',
                `<div class="kicker" data-a>${t('mood.warm.kicker')}</div>
                <h2 data-a>${t('mood.warm.title')}</h2>
                ${rank(m.ranking.slice(0, 5).map((c) => ({ id: c.id, title: c.title, value: c.index, sub: t('mood.warm.sub', { index: c.index }) })), { open: true })}
                ${m.ranking.length > 5 ? `<div class="note" data-a>${esc(t('mood.warm.tense', { name: tense.title, index: tense.index }))}</div>` : ''}`
            );
        }
    }

    function chatMoodSlide(s, add, otherName) {
        const m = s.mood;
        if (!m || m.all.index == null) return;
        const both = m.mine.index != null && m.theirs.index != null && m.theirs.n >= 20 && m.mine.n >= 20;
        const diff = both ? m.mine.index - m.theirs.index : 0;
        const title = !both ? moodTitle(m.all.index) : Math.abs(diff) < 5 ? t('mood.chat.title.even') : diff > 0 ? t('mood.chat.title.you') : esc(t('mood.chat.title.them', { name: otherName }));
        add(
            'c-mood',
            't-blue',
            `<div class="kicker" data-a>${t('mood.chat.kicker')}</div>
            <h2 data-a>${title}</h2>
            ${moodBar(m.all)}
            ${facts(
                both
                    ? [{ value: count(m.mine.index), label: t('mood.chat.you') }, { value: count(m.theirs.index), label: esc(t('mood.chat.them', { name: otherName })) }]
                    : [{ value: count(m.all.index), label: t('mood.unit') }]
            )}
            <div class="duo" data-a>
                ${m.all.emotions.length ? `<div><small>${t('mood.emotions.kicker')}</small><div class="chips">${m.all.emotions.slice(0, 4).map(([k, v]) => `<span>${t(`emo.${k}`)} <b>${p100(v)}%</b></span>`).join('')}</div></div>` : ''}
                ${m.all.topics.length ? `<div><small>${t('mood.topics.kicker')}</small><div class="chips">${m.all.topics.slice(0, 4).map(([k, v]) => `<span>${t(`topic.${k}`)} <b>${p100(v)}%</b></span>`).join('')}</div></div>` : ''}
            </div>
            <div class="note" data-a>${t('mood.note', { n: num(m.all.messages) })}</div>`
        );
    }

    // ---- account deck -------------------------------------------------------------------------

    function accountDeck(s) {
        const me = s.me;
        const T = s.totals;
        const slides = [];
        const add = (id, theme, html) => slides.push({ id, theme, html });
        const top = s.topPeople;

        add(
            'intro',
            't-ink',
            `<div class="intro">
                <div class="intro-year" data-a>${s.year}</div>
                <div class="intro-title" data-a>${t('intro.title')}</div>
                <div class="intro-who" data-a>${avatar('me', s.meName || 'Me', 'ava-m')}<span>${esc(s.meName || '')}</span></div>
                <div class="hint" data-a>${t('intro.hint')}</div>
            </div>`
        );

        const pages = Math.round(me.wordCount / 275);
        add(
            'volume',
            't-violet',
            hero({
                kicker: t('volume.kicker'),
                value: count(T.written),
                unit: plural(T.written, 'p.messages'),
                lead: t('volume.lead', { perDay: num(T.perDay), chats: `${num(T.chats)} ${plural(T.chats, 'p.chats')}` }),
            }) +
                facts([
                    T.forwarded > 0 && { value: count(T.forwarded), label: t('volume.fwd'), sub: t('volume.fwdShare', { pct: pct(T.forwarded, T.sent) }) },
                    { value: count(T.received), label: t('volume.received') },
                    { value: count(me.wordCount), label: t('volume.words'), sub: pages > 20 ? t('volume.pages', { pages: num(pages) }) : '' },
                    { value: count(T.people), label: t('volume.people') },
                ])
        );

        const busiest = T.busiest;
        add(
            'calendar',
            't-forest',
            `<div class="kicker" data-a>${t('cal.kicker')}</div>
            <h2 data-a>${t('cal.title', { active: num(me.activeDays), total: num(T.daysElapsed) })}</h2>
            ${calendar(me.days, s.year, T.daysInYear)}
            ${facts([
                me.streak.len > 1 && { value: count(me.streak.len), label: t('cal.streak'), sub: streakText(me.streak, s.year) },
                busiest && {
                    value: esc(dayLabel(s.year, busiest.doy)),
                    label: t('cal.busiest', { count: num(busiest.count) }),
                    sub: busiest.topChat ? esc(t('cal.busiestWith', { name: busiest.topChat })) : '',
                },
                { value: esc(monthName(me.peakMonth)), label: t('cal.month') },
            ])}`
        );

        if (top.length) {
            add(
                'people',
                't-coral',
                `<div class="kicker" data-a>${t('people.kicker')}</div>
                <h2 data-a>${t('people.title')}</h2>
                ${rank(
                    top.slice(0, 5).map((p) => ({ id: p.id, title: p.title, value: p.total, sub: t('people.split', { mine: pct(p.mine, p.total) }) })),
                    { open: true }
                )}
                <div class="note" data-a>${t('people.note')}</div>`
            );

            const p = top[0];
            const init = p.init.mine + p.init.theirs;
            add(
                'bestie',
                't-cream',
                `<div class="spot">
                    <div class="spot-head" data-a>
                        ${avatar(p.id, p.title, 'ava-xl')}
                        <div>
                            <div class="kicker">${t('bestie.kicker')}</div>
                            <h2>${esc(p.title)}</h2>
                            <div class="lead">${count(p.total)} ${plural(p.total, 'p.messages')} · ${t('bestie.days', { days: num(p.activeDays) })}</div>
                        </div>
                    </div>
                    ${split({ value: p.mine, label: t('you') }, { value: p.theirs, label: p.title })}
                    ${facts([
                        init > 4 && {
                            value: `${pct(p.init.mine, init)}%`,
                            label: t('bestie.init'),
                            sub: p.init.mine >= p.init.theirs ? t('bestie.initYou') : esc(t('bestie.initThem', { name: p.title })),
                        },
                        p.reply.mine != null &&
                            p.reply.theirs != null && {
                                value: duration(p.reply.mine),
                                label: t('bestie.reply'),
                                sub: esc(t('bestie.replyThem', { name: p.title, time: duration(p.reply.theirs) })),
                            },
                        p.streak.len > 2 && { value: count(p.streak.len), label: t('bestie.streak'), sub: streakText(p.streak, s.year) },
                        p.calls.dur > 60 && { value: duration(p.calls.dur), label: t('bestie.calls') },
                    ])}
                    <button class="btn btn-ink" data-open-chat="${esc(p.id)}" data-a>${t('openChatRecap')} →</button>
                </div>`
            );
        }

        if (s.monthly.filter((m) => m.id).length >= 3) {
            add(
                'months',
                't-blue',
                `<div class="kicker" data-a>${t('months.kicker')}</div>
                <h2 data-a>${t('months.title')}</h2>
                <div class="months" data-a>${s.monthly
                    .map((m) =>
                        m.id
                            ? `<div class="month" data-open-chat="${esc(m.id)}" tabindex="0"><small>${esc(monthName(m.month))}</small>${avatar(m.id, m.title)}<b>${esc(m.title)}</b><span>${num(m.count)}</span></div>`
                            : `<div class="month empty"><small>${esc(monthName(m.month))}</small><span class="ava"><i>·</i></span><b>—</b><span>&nbsp;</span></div>`
                    )
                    .join('')}</div>`
            );
        }

        add('time', 't-night', timeSlide(me, t('time.kicker')));

        const mediaTotal = Object.values(me.kinds).reduce((a, b) => a + b, 0);
        if (mediaTotal > 0) {
            add('media', 't-pink', `<div class="kicker" data-a>${t('media.kicker')}</div><h2 data-a>${t('media.title')}</h2>${mediaTiles(me)}`);
        }

        const talk = me.voiceDur + me.roundDur + s.calls.dur;
        if (talk >= 600) {
            const big = bigDuration(talk);
            add(
                'voice',
                't-lime',
                hero({ kicker: t('voice.kicker'), value: count(big.value), unit: big.unit, lead: t('voice.lead') }) +
                    facts([
                        me.voiceDur > 0 && { value: duration(me.voiceDur), label: t('voice.voice', { n: num(me.kinds.voice) }) },
                        me.roundDur > 0 && { value: duration(me.roundDur), label: t('voice.round', { n: num(me.kinds.round) }) },
                        s.calls.n > 0 && { value: duration(s.calls.dur), label: t('voice.calls', { n: num(s.calls.n) }) },
                        s.calls.longest &&
                            s.calls.longest.dur > 300 && {
                                value: duration(s.calls.longest.dur),
                                label: t('voice.longest'),
                                sub: esc(t('with', { name: s.calls.longest.chat })),
                            },
                    ])
            );
        }

        if (s.calls.answered >= 3) {
            const big = bigDuration(s.calls.dur);
            add(
                'calls',
                't-blue',
                hero({ kicker: t('calls.kicker'), value: count(big.value), unit: big.unit, lead: callsLead(s.calls) }) +
                    facts([
                        s.calls.people[0] && { value: esc(s.calls.people[0].title), label: t('calls.most'), sub: duration(s.calls.people[0].dur) },
                        { value: duration(s.calls.avg), label: t('calls.avg') },
                        s.calls.longest && { value: duration(s.calls.longest.dur), label: t('voice.longest'), sub: esc(t('with', { name: s.calls.longest.chat })) },
                    ]) +
                    `<div class="actions no-shot" data-a><button class="btn" data-action="calls">${t('calls.open')}</button></div>`
            );
        }

        if (me.topWords.length >= 8) {
            add(
                'words',
                't-ink',
                `<div class="kicker" data-a>${t('words.kicker')}</div>
                <h2 data-a>${t('words.title', { word: `<mark>${esc(me.topWords[0][0])}</mark>`, n: num(me.topWords[0][1]) })}</h2>
                ${cloud(me.topWords)}
                <div class="note" data-a>${t('words.note', { unique: num(me.uniqueWords), avg: num(me.avgLen) })}</div>`
            );
        }

        if (me.topEmojis.length || me.rxGiven.length) {
            add(
                'emoji',
                't-violet',
                `<div class="kicker" data-a>${t('emoji.kicker')}</div>
                <h2 data-a>${t('emoji.title')}</h2>
                ${emojiRow(me.topEmojis)}
                <div class="duo" data-a>
                    ${me.rxGiven.length ? `<div><small>${t('emoji.given')}</small><div class="chips">${me.rxGiven.slice(0, 5).map(([e, n]) => `<span>${esc(e)} <b>${compact(n)}</b></span>`).join('')}</div></div>` : ''}
                    ${me.rxReceived.length ? `<div><small>${t('emoji.received')}</small><div class="chips">${me.rxReceived.slice(0, 5).map(([e, n]) => `<span>${esc(e)} <b>${compact(n)}</b></span>`).join('')}</div></div>` : ''}
                    ${me.topStickers.length ? `<div><small>${t('emoji.stickers')}</small><div class="chips">${me.topStickers.slice(0, 5).map(([e, n]) => `<span>${esc(e)} <b>${compact(n)}</b></span>`).join('')}</div></div>` : ''}
                </div>`
            );
        }

        if (s.topGroups.length) {
            add(
                'groups',
                't-forest',
                `<div class="kicker" data-a>${t('groups.kicker')}</div>
                <h2 data-a>${t('groups.title')}</h2>
                ${rank(
                    s.topGroups.slice(0, 5).map((g) => ({
                        id: g.id,
                        title: g.title,
                        value: g.mine,
                        sub: g.scope === 'full' ? t('groups.share', { pct: pct(g.mine, g.total) }) : t('groups.mineOnly'),
                    })),
                    { open: true }
                )}`
            );
        }

        const vibe = vibeFacts(me);
        if (vibe) {
            add(
                'vibe',
                't-coral',
                `<div class="kicker" data-a>${t('vibe.kicker')}</div>
                <h2 data-a>${t('vibe.title')}</h2>
                ${vibe}
                ${me.longest && me.longest.len > 120 ? quote(me.longest.text, esc(t('vibe.longest', { len: num(me.longest.len), name: me.longest.chat }))) : ''}`
            );
        }

        accountMoodSlides(s, add);

        if (s.reply.myMedian != null && s.reply.samples >= 30) {
            const r = s.reply;
            const big = r.myMedian >= 90 ? bigDuration(r.myMedian) : { value: Math.round(r.myMedian), unit: plural(Math.round(r.myMedian), 'p.seconds') };
            add(
                'reply',
                't-cream',
                hero({ kicker: t('reply.kicker'), value: count(big.value), unit: big.unit, lead: t('reply.lead') }) +
                    facts([
                        r.fastestThem && { value: duration(r.fastestThem.sec), label: t('reply.fastestThem'), sub: esc(r.fastestThem.title) },
                        r.fastestMe && { value: duration(r.fastestMe.sec), label: t('reply.fastestMe'), sub: esc(r.fastestMe.title) },
                        r.slowestMe && r.slowestMe.id !== (r.fastestMe && r.fastestMe.id) && { value: duration(r.slowestMe.sec), label: t('reply.slowestMe'), sub: esc(r.slowestMe.title) },
                    ])
            );
        }

        const night = pct(sumRange(me.hours, 0, 5) + me.hours[23], Math.max(1, me.n));
        add(
            'persona',
            't-night',
            `<div class="persona">
                <div class="kicker" data-a>${t('persona.kicker')}</div>
                <div class="persona-title" data-a>${t(`persona.${s.persona.key}.title`)}</div>
                <div class="lead" data-a>${t(`persona.${s.persona.key}.desc`)}</div>
                ${facts([
                    { value: `${night}%`, label: t('persona.night') },
                    { value: num(me.avgLen), label: t('persona.avgLen') },
                    { value: `${String(me.peakHour).padStart(2, '0')}:00`, label: t('persona.peak') },
                ])}
            </div>`
        );

        const talkBig = bigDuration(talk);
        add(
            'finale',
            't-ink',
            `<div class="finale">
                <div class="card" data-a>
                    <div class="card-top"><span>Chat Recap</span><b>${s.year}</b></div>
                    <div class="card-who">${avatar('me', s.meName || 'Me', 'ava-m')}<div><b>${esc(s.meName || '')}</b><small>${t(`persona.${s.persona.key}.title`)}</small></div></div>
                    <div class="card-grid">
                        <div><b>${num(T.sent)}</b><span>${plural(T.sent, 'p.messages')}</span></div>
                        <div><b>${num(T.people)}</b><span>${plural(T.people, 'p.people')}</span></div>
                        <div><b>${num(me.activeDays)}</b><span>${t('finale.activeDays')}</span></div>
                        <div><b>${num(me.streak.len)}</b><span>${t('finale.streak')}</span></div>
                        <div><b>${num(talkBig.value)}</b><span>${talkBig.unit} ${t('finale.talk')}</span></div>
                        <div><b>${me.topEmojis[0] ? esc(me.topEmojis[0][0]) : '—'}</b><span>${t('finale.emoji')}</span></div>
                    </div>
                    ${top.length ? `<div class="card-top3">${top.slice(0, 3).map((p, i) => `<div><i>${i + 1}</i>${avatar(p.id, p.title, 'ava-s')}<span>${esc(p.title)}</span></div>`).join('')}</div>` : ''}
                </div>
                <div class="finale-side">
                    <h2 data-a>${t('finale.title', { year: s.year })}</h2>
                    <div class="lead" data-a>${t('finale.lead')}</div>
                    <div class="chat-links" data-a>
                        ${s.chats.slice(0, 6).map((c) => `<button class="chat-link" data-open-chat="${esc(c.id)}">${avatar(c.id, c.title, 'ava-s')}<span>${esc(c.title)}</span><b>${compact(c.total)}</b></button>`).join('')}
                    </div>
                    <div class="actions" data-a>
                        <button class="btn" data-action="hub">${t('finale.allChats')}</button>
                        <button class="btn btn-ghost" data-action="shot">${t('savePng')}</button>
                    </div>
                    ${s.partial ? `<div class="note" data-a>${t('finale.partial')}</div>` : ''}
                    ${s.failed && s.failed.length ? `<div class="note" data-a>${esc(t('finale.failed', { n: s.failed.length, names: s.failed.slice(0, 3).map((f) => f.title).join(', ') }))}</div>` : ''}
                </div>
            </div>`
        );

        return slides;
    }

    // ---- calls deck ---------------------------------------------------------------------------

    const callsLead = (k) => t('calls.lead', { n: num(k.answered), calls: plural(k.answered, 'p.calls'), people: num(k.peopleCount), who: plural(k.peopleCount, 'p.peopleWith') });

    function valueBars(values, fmt) {
        const max = Math.max(1, ...values);
        const peak = values.indexOf(Math.max(...values));
        return `<div class="bars bars-mood" data-a>${values
            .map((v, i) => `<div class="bar ${i === peak ? 'peak' : ''} ${v ? '' : 'nil'}"><em>${v ? fmt(v) : ''}</em><i style="--v:${(v / max).toFixed(3)}"></i><span>${esc(monthName(i, 'short'))}</span></div>`)
            .join('')}</div>`;
    }

    /** A separate recap of one-to-one calls for the whole account. */
    function callsDeck(s) {
        const k = s.calls;
        const slides = [];
        const add = (id, theme, html) => slides.push({ id, theme, html });
        const hours = (sec) => (sec >= 3600 ? `${Math.round(sec / 3600)} ${t('u.h')}` : `${Math.max(1, Math.round(sec / 60))} ${t('u.min')}`);
        const big = bigDuration(k.dur);

        add(
            'calls-intro',
            't-blue',
            hero({ kicker: t('calls.kicker'), value: count(big.value), unit: big.unit, lead: callsLead(k) }) +
                facts([
                    { value: duration(k.avg), label: t('calls.avg'), sub: t('calls.median', { time: duration(k.median) }) },
                    { value: num(k.activeDays), label: t('calls.days') },
                    k.video > 0 && { value: duration(k.videoDur), label: t('calls.videoN', { n: num(k.video) }) },
                    k.n > k.answered && { value: num(k.n - k.answered), label: t('calls.failed') },
                ])
        );

        const people = k.people.filter((p) => p.dur > 0);
        if (people.length >= 2) {
            add(
                'calls-people',
                't-violet',
                `<div class="kicker" data-a>${t('calls.people.kicker')}</div>
                <h2 data-a>${t('calls.people.title', { name: `<mark>${esc(people[0].title)}</mark>` })}</h2>
                ${rank(
                    people.slice(0, 7).map((p) => ({ id: p.id, title: p.title, value: p.dur, sub: `${num(p.n)} ${plural(p.n, 'p.calls')} · ${t('calls.upTo', { time: duration(p.longest) })}` })),
                    { fmt: duration }
                )}
                <div class="note" data-a>${t('calls.people.note', { pct: pct(people[0].dur, k.dur), name: esc(people[0].title) })}</div>`
            );
        }

        if (k.longest) {
            const top = k.longest;
            add(
                'calls-long',
                't-night',
                hero({ kicker: t('calls.long.kicker'), value: esc(duration(top.dur)), small: true, lead: esc(t('calls.long.lead', { name: top.chat, date: tsLabel(top.d) })) }) +
                    facts(k.top.slice(1, 5).map((c) => ({ value: duration(c.dur), label: esc(c.chat), sub: esc(tsLabel(c.d)) })))
            );
        }

        if (k.answered >= 5) {
            const peakWd = k.wd.indexOf(Math.max(...k.wd));
            add(
                'calls-time',
                't-ink',
                `<div class="cols">
                    <div class="col-fit">${clock(k.hours)}</div>
                    <div class="col">
                        <div class="kicker" data-a>${t('calls.time.kicker')}</div>
                        <div class="mega mega-s" data-a>${String(k.peakHour).padStart(2, '0')}:00</div>
                        <div class="lead" data-a>${t('calls.time.lead', { day: esc(weekdayName(peakWd, 'long')) })}</div>
                        ${weekdays(k.wd)}
                        ${k.night ? `<div class="note" data-a>${t('calls.time.night', { n: num(k.night) })}</div>` : ''}
                    </div>
                </div>`
            );
        }

        if (k.months.filter(Boolean).length >= 2) {
            add(
                'calls-months',
                't-forest',
                `<div class="kicker" data-a>${t('calls.months.kicker')}</div>
                <h2 data-a>${t('calls.months.title', { month: `<mark>${esc(monthName(k.peakMonth))}</mark>` })}</h2>
                ${valueBars(k.months, hours)}
                ${facts([
                    { value: duration(k.months[k.peakMonth]), label: t('calls.months.peak', { n: num(k.monthsN[k.peakMonth]) }) },
                    k.busiest && { value: esc(dayLabel(s.year, k.busiest.doy)), label: t('calls.busiest'), sub: `${duration(k.busiest.dur)} · ${num(k.busiest.n)} ${plural(k.busiest.n, 'p.calls')}` },
                ])}`
            );
        }

        if (k.made.n && k.got.n) {
            add(
                'calls-dir',
                't-coral',
                `<div class="kicker" data-a>${t('calls.dir.kicker')}</div>
                <h2 data-a>${t(k.made.n >= k.got.n ? 'calls.dir.you' : 'calls.dir.them')}</h2>
                ${split({ value: k.made.n, label: t('calls.made') }, { value: k.got.n, label: t('calls.got') })}
                ${facts([
                    { value: duration(k.made.dur), label: t('calls.dir.madeDur') },
                    { value: duration(k.got.dur), label: t('calls.dir.gotDur') },
                    k.got.missed > 0 && { value: num(k.got.missed), label: t('calls.dir.missedMine') },
                    k.made.missed > 0 && { value: num(k.made.missed), label: t('calls.dir.missedTheirs') },
                ])}`
            );
        }

        add(
            'calls-finale',
            't-ink',
            `<div class="finale">
                <div class="card" data-a>
                    <div class="card-top"><span>Chat Recap · ${t('calls.kicker')}</span><b>${s.year}</b></div>
                    <div class="card-who">${avatar('me', s.meName || 'Me', 'ava-m')}<div><b>${esc(s.meName || '')}</b><small>${callsLead(k)}</small></div></div>
                    <div class="card-grid">
                        <div><b>${num(big.value)}</b><span>${big.unit} ${t('calls.card.total')}</span></div>
                        <div><b>${num(k.answered)}</b><span>${plural(k.answered, 'p.calls')}</span></div>
                        <div><b>${duration(k.avg)}</b><span>${t('calls.avg')}</span></div>
                        <div><b>${k.longest ? duration(k.longest.dur) : '—'}</b><span>${t('voice.longest')}</span></div>
                        <div><b>${num(k.activeDays)}</b><span>${t('calls.days')}</span></div>
                        <div><b>${k.peakHour == null ? '—' : `${String(k.peakHour).padStart(2, '0')}:00`}</b><span>${t('calls.peakHour')}</span></div>
                    </div>
                    ${people.length ? `<div class="card-top3">${people.slice(0, 3).map((p, i) => `<div><i>${i + 1}</i>${avatar(p.id, p.title, 'ava-s')}<span>${esc(p.title)}</span></div>`).join('')}</div>` : ''}
                </div>
                <div class="finale-side">
                    <h2 data-a>${t('calls.finale.title')}</h2>
                    <div class="lead" data-a>${t('calls.finale.lead')}</div>
                    <div class="actions" data-a>
                        <button class="btn" data-action="back">${t('deck.back')}</button>
                        <button class="btn btn-ghost" data-action="shot">${t('savePng')}</button>
                    </div>
                </div>
            </div>`
        );
        return slides;
    }

    // ---- single chat deck ---------------------------------------------------------------------

    function senderName(sender) {
        if (sender.isMe) return t('you');
        return sender.name || t('unknown');
    }

    function chatDeck(s) {
        const slides = [];
        const add = (id, theme, html) => slides.push({ id, theme, html });
        const all = s.all;
        const T = s.totals;
        const chat = s.chat;
        const isPrivate = chat.type === 'user' || chat.type === 'bot';
        const senders = s.senders.filter((x) => x.n > 0);
        const mineOnly = chat.scope === 'mine';

        add(
            'c-intro',
            't-ink',
            `<div class="intro">
                ${avatar(chat.id, chat.title, 'ava-xxl')}
                <div class="intro-chat" data-a>${esc(chat.title)}</div>
                <div class="intro-title" data-a>${t('chat.intro', { year: s.year })}</div>
                ${mineOnly ? `<div class="hint" data-a>${t('chat.mineOnly')}</div>` : ''}
            </div>`
        );

        add(
            'c-volume',
            't-violet',
            hero({
                kicker: t('chat.volume.kicker'),
                value: count(T.written),
                unit: plural(T.written, 'p.messages'),
                lead: t('chat.volume.lead', { perDay: num(T.perDay), active: num(all.activeDays) }),
            }) +
                facts([
                    all.streak.len > 1 && { value: count(all.streak.len), label: t('cal.streak'), sub: streakText(all.streak, s.year) },
                    T.busiest && { value: esc(dayLabel(s.year, T.busiest.doy)), label: t('cal.busiest', { count: num(T.busiest.count) }) },
                    all.first && { value: esc(tsLabel(all.first.d)), label: t('chat.first') },
                    T.forwarded > 0 && { value: count(T.forwarded), label: t('volume.fwd'), sub: t('chat.volume.fwdWho', { mine: num(T.mineForwarded), theirs: num(T.theirsForwarded) }) },
                ])
        );

        if (senders.length >= 2) {
            const body =
                isPrivate && senders.length === 2
                    ? (() => {
                          const meS = senders.find((x) => x.isMe) || senders[0];
                          const other = senders.find((x) => x !== meS);
                          return (
                              split({ value: meS.written, label: senderName(meS) }, { value: other.written, label: senderName(other) }) +
                              facts([
                                  { value: num(meS.avgLen), label: t('chat.avgLen', { name: esc(senderName(meS)) }) },
                                  { value: num(other.avgLen), label: t('chat.avgLen', { name: esc(senderName(other)) }) },
                                  s.init.mine + s.init.theirs > 4 && {
                                      value: `${pct(s.init.mine, s.init.mine + s.init.theirs)}%`,
                                      label: t('bestie.init'),
                                      sub: s.init.mine >= s.init.theirs ? t('bestie.initYou') : esc(t('bestie.initThem', { name: senderName(other) })),
                                  },
                              ])
                          );
                      })()
                    : rank(
                          senders
                              .slice()
                              .sort((a, b) => b.written - a.written)
                              .slice(0, 6)
                              .map((x) => ({ id: x.isMe ? 'me' : `u${x.id}`, title: senderName(x), value: x.written, sub: `${pct(x.written, T.written)}%` }))
                      );
            add('c-split', 't-coral', `<div class="kicker" data-a>${t('chat.split.kicker')}</div><h2 data-a>${t('chat.split.title')}</h2>${body}${T.forwarded > 0 ? `<div class="note" data-a>${t('chat.split.fwd')}</div>` : ''}`);
        }

        add(
            'c-calendar',
            't-forest',
            `<div class="kicker" data-a>${t('cal.kicker')}</div>
            <h2 data-a>${t('chat.cal.title', { active: num(all.activeDays), total: num(T.daysElapsed) })}</h2>
            ${calendar(all.days, s.year, T.daysInYear)}
            ${facts([{ value: esc(monthName(all.peakMonth)), label: t('cal.month') }, { value: esc(weekdayName(all.peakWd, 'long')), label: t('chat.cal.weekday') }])}`
        );

        add('c-time', 't-night', timeSlide(all, t('chat.time.kicker')));

        const mediaTotal = Object.values(all.kinds).reduce((a, b) => a + b, 0);
        if (mediaTotal > 0) {
            add('c-media', 't-pink', `<div class="kicker" data-a>${t('media.kicker')}</div><h2 data-a>${t('chat.media.title')}</h2>${mediaTiles(all)}`);
        }

        const talk = all.voiceDur + all.roundDur + s.calls.dur;
        if (talk >= 300) {
            const big = bigDuration(talk);
            add(
                'c-voice',
                't-lime',
                hero({ kicker: t('voice.kicker'), value: count(big.value), unit: big.unit, lead: t('chat.voice.lead') }) +
                    facts([
                        all.voiceDur > 0 && { value: duration(all.voiceDur), label: t('voice.voice', { n: num(all.kinds.voice) }) },
                        all.roundDur > 0 && { value: duration(all.roundDur), label: t('voice.round', { n: num(all.kinds.round) }) },
                        s.calls.n > 0 && { value: duration(s.calls.dur), label: t('voice.calls', { n: num(s.calls.n) }) },
                    ])
            );
        }

        if (s.calls.answered >= 2) {
            const k = s.calls;
            const big = bigDuration(k.dur);
            add(
                'c-calls',
                't-blue',
                hero({ kicker: t('calls.kicker'), value: count(big.value), unit: big.unit, lead: t('calls.chat.lead', { n: num(k.answered), calls: plural(k.answered, 'p.calls') }) }) +
                    facts([
                        { value: duration(k.avg), label: t('calls.avg') },
                        k.longest && { value: duration(k.longest.dur), label: t('voice.longest'), sub: esc(tsLabel(k.longest.d)) },
                        k.video > 0 && { value: num(k.video), label: t('calls.video') },
                        k.peakHour != null && { value: `${String(k.peakHour).padStart(2, '0')}:00`, label: t('calls.peakHour') },
                    ]) +
                    (k.made.n && k.got.n ? split({ value: k.made.n, label: t('calls.made') }, { value: k.got.n, label: t('calls.got') }) : '') +
                    (k.missed ? `<div class="note" data-a>${t('calls.missed.note', { mine: num(k.got.missed), theirs: num(k.made.missed) })}</div>` : '')
            );
        }

        if (all.topWords.length >= 6) {
            const pair = isPrivate && senders.length === 2 && senders.every((x) => x.topWords.length >= 5);
            add(
                'c-words',
                't-ink',
                `<div class="kicker" data-a>${t('words.kicker')}</div>
                <h2 data-a>${t('chat.words.title', { word: `<mark>${esc(all.topWords[0][0])}</mark>` })}</h2>
                ${pair ? `<div class="duo duo-clouds">${senders.map((x) => `<div><small data-a>${esc(senderName(x))}</small>${cloud(x.topWords, 12)}</div>`).join('')}</div>` : cloud(all.topWords)}`
            );
        }

        if (all.topEmojis.length || all.rxReceived.length) {
            add(
                'c-emoji',
                't-violet',
                `<div class="kicker" data-a>${t('emoji.kicker')}</div>
                <h2 data-a>${t('chat.emoji.title')}</h2>
                ${emojiRow(all.topEmojis)}
                <div class="duo" data-a>
                    ${all.rxReceived.length ? `<div><small>${t('chat.emoji.reactions')}</small><div class="chips">${all.rxReceived.slice(0, 6).map(([e, n]) => `<span>${esc(e)} <b>${compact(n)}</b></span>`).join('')}</div></div>` : ''}
                    ${all.topStickers.length ? `<div><small>${t('emoji.stickers')}</small><div class="chips">${all.topStickers.slice(0, 6).map(([e, n]) => `<span>${esc(e)} <b>${compact(n)}</b></span>`).join('')}</div></div>` : ''}
                </div>`
            );
        }

        if (isPrivate && s.reply.mine != null && s.reply.theirs != null && s.reply.mineN + s.reply.theirsN >= 20) {
            const other = senders.find((x) => !x.isMe);
            const otherName = other ? senderName(other) : chat.title;
            const faster = s.reply.mine <= s.reply.theirs;
            add(
                'c-reply',
                't-cream',
                `<div class="kicker" data-a>${t('reply.kicker')}</div>
                <h2 data-a>${faster ? t('chat.reply.youFaster') : esc(t('chat.reply.themFaster', { name: otherName }))}</h2>
                ${facts([
                    { value: duration(s.reply.mine), label: t('chat.reply.you') },
                    { value: duration(s.reply.theirs), label: esc(t('chat.reply.them', { name: otherName })) },
                    { value: `${num(s.init.mine)} : ${num(s.init.theirs)}`, label: t('chat.reply.init') },
                ])}`
            );
        }

        chatMoodSlide(s, add, (senders.find((x) => !x.isMe) && senderName(senders.find((x) => !x.isMe))) || chat.title);

        const vibe = vibeFacts(all);
        if (vibe) {
            add(
                'c-vibe',
                't-coral',
                `<div class="kicker" data-a>${t('vibe.kicker')}</div>
                <h2 data-a>${t('chat.vibe.title')}</h2>
                ${vibe}
                ${all.mostReacted && all.mostReacted.text ? quote(all.mostReacted.text, t('chat.vibe.mostReacted', { n: num(all.mostReacted.count) })) : ''}`
            );
        }

        const talkBig = bigDuration(talk);
        add(
            'c-finale',
            't-ink',
            `<div class="finale">
                <div class="card" data-a>
                    <div class="card-top"><span>Chat Recap</span><b>${s.year}</b></div>
                    <div class="card-who">${avatar(chat.id, chat.title, 'ava-m')}<div><b>${esc(chat.title)}</b><small>${t(`type.${chat.type}`)}</small></div></div>
                    <div class="card-grid">
                        <div><b>${num(T.total)}</b><span>${plural(T.total, 'p.messages')}</span></div>
                        <div><b>${num(all.activeDays)}</b><span>${t('finale.activeDays')}</span></div>
                        <div><b>${num(all.streak.len)}</b><span>${t('finale.streak')}</span></div>
                        <div><b>${num(all.kinds.photo + all.kinds.video)}</b><span>${t('finale.media')}</span></div>
                        <div><b>${num(talkBig.value)}</b><span>${talkBig.unit} ${t('finale.talk')}</span></div>
                        <div><b>${all.topEmojis[0] ? esc(all.topEmojis[0][0]) : '—'}</b><span>${t('finale.emoji')}</span></div>
                    </div>
                </div>
                <div class="finale-side">
                    <h2 data-a>${t('chat.finale.title')}</h2>
                    <div class="actions" data-a>
                        <button class="btn" data-action="back">${t('chat.finale.back')}</button>
                        <button class="btn btn-ghost" data-action="shot">${t('savePng')}</button>
                    </div>
                </div>
            </div>`
        );

        return slides;
    }

    window.Slides = { accountDeck, chatDeck, callsDeck };
})();
