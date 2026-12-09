// Pure statistics engine. No Electron / Telegram imports: it only sees normalized messages.
//
// Normalized message (short keys keep the on-disk cache small):
//   i  id                      d  unix seconds            f  sender id (string)
//   o  1 if sent by me         t  text                    k  kind (text|photo|video|voice|round|
//   du duration, seconds                                     sticker|gif|file|audio|poll|geo|contact|call|other)
//   fw forwarded-from name     r  reply-to message id     e  1 if edited
//   se sticker emoji           ln number of links
//   rx reactions: [[emoji, count, chosenByMe 0|1], ...]
//   c  call info for k === 'call': { du, v (video 0|1), m (missed 0|1) }
//
// Chat: { id, title, type: user|bot|saved|group|supergroup|channel, scope: full|mine, names: {id: name} }

const MEDIA_KINDS = ['photo', 'video', 'voice', 'round', 'sticker', 'gif', 'file', 'audio', 'poll', 'geo', 'contact'];

const URL_RE = /https?:\/\/\S+|www\.\S+/gi;
const WORD_RE = /[\p{L}][\p{L}\p{M}'’-]{2,}/gu;
const EMOJI_RE = /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*)/gu;
const LAUGH_RE = /(?:[ах]*(?:ах|ха){2,}[ах]*)|(?:хе){2,}|(?:хи){2,}|(?:^|[^\p{L}])(?:лол|кек|ору|ржу)(?=$|[^\p{L}])|(?:a?ha){2,}|(?:he){3,}|\b(?:lol|lmao|rofl|kek)\b|[😂🤣😹]/iu;
// Roots are anchored to the word start (plus a fixed prefix list) so that "рубля", "хлебать" or
// "вебинар" do not count. It is a fun counter, not a moderation tool.
const SWEAR_RE = /(?:^|[^\p{L}])(?:(?:на|по|за|вы|от|при|до|пере|разъ|раз|съ|ни|не|объ|подъ|про|изъ|у)?(?:ху[йеёяию]|пизд|бля|[её]б(?:а|и|ну|л|у|ы|о)|муда[кч]|говн|сук[аи]|сучк|мраз|залуп|дроч|долбо[её]б)[а-яё]*|f+u+c+k+\w*|shit\w*|bullshit|bitch\w*|asshole)(?=$|[^\p{L}])/giu;

const HOUR = 3600;
const SESSION_GAP = 6 * HOUR; // a message after this much silence starts a new conversation
const REPLY_CAP = 12 * HOUR; // slower than this is not counted as a "reply"

function isLeap(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function daysElapsed(year, now = new Date()) {
    const total = isLeap(year) ? 366 : 365;
    if (now.getFullYear() < year) return 0;
    if (now.getFullYear() > year) return total;
    return Math.min(total, Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(year, 0, 1)) / 864e5) + 1);
}

function inc(map, key, by = 1) {
    map.set(key, (map.get(key) || 0) + by);
}

function topN(map, n) {
    return Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, n);
}

function median(arr) {
    if (!arr.length) return null;
    const s = Float64Array.from(arr).sort();
    const mid = s.length >> 1;
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function longestRun(days) {
    let best = { len: 0, start: -1, end: -1 };
    let runStart = -1;
    for (let i = 0; i <= days.length; i++) {
        if (i < days.length && days[i] > 0) {
            if (runStart < 0) runStart = i;
        } else if (runStart >= 0) {
            const len = i - runStart;
            if (len > best.len) best = { len, start: runStart, end: i - 1 };
            runStart = -1;
        }
    }
    return best;
}

function clip(text, max = 280) {
    if (!text) return '';
    return text.length > max ? text.slice(0, max).trimEnd() + '…' : text;
}

class Bucket {
    constructor(stopWords) {
        this.stop = stopWords;
        this.n = 0;
        this.chars = 0;
        this.wordCount = 0;
        this.textMsgs = 0;
        this.kinds = Object.fromEntries(MEDIA_KINDS.map((k) => [k, 0]));
        this.voiceDur = 0;
        this.roundDur = 0;
        this.links = 0;
        this.fwd = 0;
        this.fwdFrom = new Map();
        this.replies = 0;
        this.edited = 0;
        this.questions = 0;
        this.laughs = 0;
        this.swears = 0;
        this.shouts = 0;
        this.lateNight = 0;
        this.hours = new Array(24).fill(0);
        this.wd = new Array(7).fill(0); // Monday = 0
        this.months = new Array(12).fill(0);
        this.days = new Array(366).fill(0);
        this.matrix = new Array(7 * 24).fill(0);
        this.words = new Map();
        this.emojis = new Map();
        this.stickers = new Map();
        this.rxReceived = new Map();
        this.rxReceivedTotal = 0;
        this.longest = null;
        this.first = null;
        this.mostReacted = null;
    }

    add(m, p, chatTitle) {
        this.n++;
        this.hours[p.hour]++;
        this.wd[p.wd]++;
        this.months[p.month]++;
        this.days[p.doy]++;
        this.matrix[p.wd * 24 + p.hour]++;
        if (p.hour < 5) this.lateNight++;
        if (m.e) this.edited++;
        if (m.r) this.replies++;

        if (m.fw) {
            // Forwards are counted, but their content is someone else's: keep it out of words/media.
            this.fwd++;
            inc(this.fwdFrom, m.fw);
            return;
        }

        if (m.k !== 'text' && this.kinds[m.k] !== undefined) this.kinds[m.k]++;
        if (m.k === 'voice') this.voiceDur += m.du || 0;
        if (m.k === 'round') this.roundDur += m.du || 0;
        if (m.k === 'sticker' && m.se) inc(this.stickers, m.se);
        if (m.ln) this.links += m.ln;

        if (m.rx) {
            let total = 0;
            for (const [emoji, count, mine] of m.rx) {
                const others = count - (mine ? 1 : 0);
                if (others > 0) {
                    inc(this.rxReceived, emoji, others);
                    total += others;
                }
            }
            this.rxReceivedTotal += total;
            if (total > 0 && (!this.mostReacted || total > this.mostReacted.count)) {
                this.mostReacted = { count: total, text: clip(m.t, 200), kind: m.k, chat: chatTitle, d: m.d };
            }
        }

        const text = m.t;
        if (!text) return;
        this.textMsgs++;
        this.chars += text.length;
        if (!this.first || m.d < this.first.d) this.first = { d: m.d, text: clip(text, 200), chat: chatTitle };
        if (!this.longest || text.length > this.longest.len) {
            this.longest = { len: text.length, text: clip(text), chat: chatTitle, d: m.d };
        }
        if (text.includes('?')) this.questions++;
        if (LAUGH_RE.test(text)) this.laughs++;
        const swears = text.match(SWEAR_RE);
        if (swears) this.swears += swears.length;

        const plain = text.replace(URL_RE, ' ');
        const letters = plain.replace(/[^\p{L}]/gu, '');
        if (letters.length >= 6 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) this.shouts++;

        const words = plain.toLowerCase().match(WORD_RE);
        if (words) {
            this.wordCount += words.length;
            for (const w of words) if (!this.stop.has(w)) inc(this.words, w);
        }
        const emojis = text.match(EMOJI_RE);
        if (emojis) for (const e of emojis) inc(this.emojis, e);
    }

    toJSON() {
        const peak = (arr) => arr.reduce((best, v, i) => (v > arr[best] ? i : best), 0);
        return {
            n: this.n,
            // n = written + fwd: forwards are counted as activity, but never as the sender's own words or media.
            written: this.n - this.fwd,
            chars: this.chars,
            wordCount: this.wordCount,
            avgLen: this.textMsgs ? Math.round(this.chars / this.textMsgs) : 0,
            kinds: this.kinds,
            voiceDur: this.voiceDur,
            roundDur: this.roundDur,
            links: this.links,
            fwd: this.fwd,
            fwdTop: topN(this.fwdFrom, 8),
            replies: this.replies,
            edited: this.edited,
            questions: this.questions,
            laughs: this.laughs,
            swears: this.swears,
            shouts: this.shouts,
            lateNight: this.lateNight,
            hours: this.hours,
            wd: this.wd,
            months: this.months,
            days: this.days,
            matrix: this.matrix,
            peakHour: peak(this.hours),
            peakWd: peak(this.wd),
            peakMonth: peak(this.months),
            activeDays: this.days.filter((v) => v > 0).length,
            streak: longestRun(this.days),
            uniqueWords: this.words.size,
            topWords: topN(this.words, 40),
            topEmojis: topN(this.emojis, 12),
            topStickers: topN(this.stickers, 8),
            rxReceived: topN(this.rxReceived, 8),
            rxReceivedTotal: this.rxReceivedTotal,
            longest: this.longest,
            first: this.first,
            mostReacted: this.mostReacted,
        };
    }
}

function dateParts(d, year) {
    const dt = new Date(d * 1000);
    if (dt.getFullYear() !== year) return null;
    const month = dt.getMonth();
    return {
        hour: dt.getHours(),
        wd: (dt.getDay() + 6) % 7,
        month,
        doy: Math.floor((Date.UTC(year, month, dt.getDate()) - Date.UTC(year, 0, 1)) / 864e5),
    };
}

function doyToDate(year, doy) {
    const dt = new Date(Date.UTC(year, 0, 1 + doy));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function pickPersona(me, totals, topPeople) {
    const n = Math.max(me.n, 1);
    const sum = (arr, from, to) => arr.slice(from, to).reduce((a, b) => a + b, 0);
    const night = (sum(me.hours, 0, 5) + sum(me.hours, 23, 24)) / n;
    const morning = sum(me.hours, 5, 10) / n;
    const top1 = topPeople[0] ? topPeople[0].mine / n : 0;
    const scores = {
        nightOwl: night / 0.16,
        earlyBird: morning / 0.2,
        voiceLover: (me.kinds.voice + me.kinds.round) / n / 0.05,
        stickerMaster: me.kinds.sticker / n / 0.12,
        novelist: me.avgLen / 85,
        sprinter: me.avgLen > 0 ? 24 / me.avgLen : 0,
        socialButterfly: totals.people / 60,
        soulmate: top1 / 0.5,
        photographer: (me.kinds.photo + me.kinds.video) / n / 0.08,
    };
    let key = 'balanced';
    let best = 1;
    for (const [k, v] of Object.entries(scores)) {
        if (v > best) {
            best = v;
            key = k;
        }
    }
    return { key, scores };
}

/**
 * @param {object} opts
 * @param {number} opts.year
 * @param {Iterable<string>} [opts.stopWords]
 * @param {boolean} [opts.detail] keep per-sender buckets (single-chat recap)
 */
function createAnalyzer({ year, stopWords = [], detail = false, now = new Date() }) {
    const stop = new Set(stopWords);
    const me = new Bucket(stop);
    const totalDays = new Array(366).fill(0);
    const chats = [];
    const calls = { n: 0, dur: 0, video: 0, missed: 0, longest: null };
    const myReplies = [];
    const rxGiven = new Map(); // reactions I left, on anyone's messages
    let received = 0;

    function add(chat, messages) {
        const sorted = messages.slice().sort((a, b) => a.d - b.d || a.i - b.i);
        const c = {
            id: chat.id,
            title: chat.title,
            type: chat.type,
            scope: chat.scope || 'full',
            total: 0,
            mine: 0,
            theirs: 0,
            mineFwd: 0,
            theirsFwd: 0,
            months: new Array(12).fill(0),
            days: new Array(366).fill(0),
            voiceDur: 0,
            calls: { n: 0, dur: 0 },
            replyMine: [],
            replyTheirs: [],
            initMine: 0,
            initTheirs: 0,
        };
        const all = detail ? new Bucket(stop) : null;
        const bySender = detail ? new Map() : null;
        const trackReplies = c.scope === 'full' && (chat.type === 'user' || chat.type === 'bot');
        let prev = null;

        for (const m of sorted) {
            const p = dateParts(m.d, year);
            if (!p) continue;

            if (m.k === 'call') {
                const du = (m.c && m.c.du) || 0;
                c.calls.n++;
                c.calls.dur += du;
                calls.n++;
                calls.dur += du;
                if (m.c && m.c.v) calls.video++;
                if (m.c && m.c.m) calls.missed++;
                if (!calls.longest || du > calls.longest.dur) calls.longest = { dur: du, chat: chat.title, d: m.d };
                continue;
            }

            const mine = !!m.o;
            if (m.rx) for (const r of m.rx) if (r[2]) inc(rxGiven, r[0]);
            c.total++;
            c.months[p.month]++;
            c.days[p.doy]++;
            totalDays[p.doy]++;
            if (m.k === 'voice' || m.k === 'round') c.voiceDur += m.du || 0;

            if (mine) {
                c.mine++;
                if (m.fw) c.mineFwd++;
                me.add(m, p, chat.title);
            } else {
                c.theirs++;
                if (m.fw) c.theirsFwd++;
                received++;
            }

            if (detail) {
                all.add(m, p, chat.title);
                const sid = mine ? 'me' : String(m.f || 'unknown');
                let b = bySender.get(sid);
                if (!b) bySender.set(sid, (b = new Bucket(stop)));
                b.add(m, p, chat.title);
            }

            if (trackReplies) {
                const gap = prev ? m.d - prev.d : Infinity;
                if (gap >= SESSION_GAP) {
                    if (mine) c.initMine++;
                    else c.initTheirs++;
                } else if (!!prev.o !== mine && gap <= REPLY_CAP) {
                    if (mine) {
                        c.replyMine.push(gap);
                        myReplies.push(gap);
                    } else c.replyTheirs.push(gap);
                }
                prev = m;
            }
        }

        if (c.total === 0 && c.calls.n === 0) return null;
        c.streak = longestRun(c.days);
        c.activeDays = c.days.filter((v) => v > 0).length;
        c.reply = {
            mine: median(c.replyMine),
            theirs: median(c.replyTheirs),
            mineN: c.replyMine.length,
            theirsN: c.replyTheirs.length,
        };
        delete c.replyMine;
        delete c.replyTheirs;
        if (detail) {
            c.all = all;
            c.bySender = bySender;
            c.names = chat.names || {};
        }
        chats.push(c);
        return c;
    }

    function chatCard(c) {
        return {
            id: c.id,
            title: c.title,
            type: c.type,
            scope: c.scope,
            total: c.total,
            mine: c.mine,
            theirs: c.theirs,
            months: c.months,
            streak: c.streak,
            activeDays: c.activeDays,
            reply: c.reply,
            init: { mine: c.initMine, theirs: c.initTheirs },
            voiceDur: c.voiceDur,
            calls: c.calls,
        };
    }

    function busiestDay(days, perChat) {
        let doy = -1;
        for (let i = 0; i < days.length; i++) if (days[i] > 0 && (doy < 0 || days[i] > days[doy])) doy = i;
        if (doy < 0) return null;
        let top = null;
        for (const c of perChat) if (c.days[doy] > 0 && (!top || c.days[doy] > top.days[doy])) top = c;
        return { doy, date: doyToDate(year, doy), count: days[doy], topChat: top ? top.title : null, topChatCount: top ? top.days[doy] : 0 };
    }

    function finish() {
        const meJson = me.toJSON();
        meJson.rxGiven = topN(rxGiven, 8);
        const elapsed = Math.max(daysElapsed(year, now), 1);
        const isPerson = (c) => c.type === 'user';
        const isGroup = (c) => c.type === 'group' || c.type === 'supergroup';
        const people = chats.filter(isPerson).sort((a, b) => b.total - a.total);
        const groups = chats.filter(isGroup).sort((a, b) => b.mine - a.mine);

        const monthly = [];
        for (let month = 0; month < 12; month++) {
            let top = null;
            for (const c of people) if (c.months[month] > 0 && (!top || c.months[month] > top.months[month])) top = c;
            monthly.push(top ? { month, id: top.id, title: top.title, count: top.months[month] } : { month, id: null, title: null, count: 0 });
        }

        const withReplies = people.filter((c) => c.reply.theirsN >= 15 && c.reply.mineN >= 15);
        const fastestThem = withReplies.slice().sort((a, b) => a.reply.theirs - b.reply.theirs)[0];
        const fastestMe = withReplies.slice().sort((a, b) => a.reply.mine - b.reply.mine)[0];
        const slowestMe = withReplies.slice().sort((a, b) => b.reply.mine - a.reply.mine)[0];
        const pickReply = (c, side) => (c ? { id: c.id, title: c.title, sec: c.reply[side] } : null);

        const totals = {
            sent: meJson.n,
            written: meJson.written,
            forwarded: meJson.fwd,
            received,
            receivedForwarded: chats.reduce((sum, c) => sum + c.theirsFwd, 0),
            chats: chats.filter((c) => c.total > 0).length,
            people: people.filter((c) => c.total > 0).length,
            groups: groups.filter((c) => c.mine > 0).length,
            daysElapsed: elapsed,
            daysInYear: isLeap(year) ? 366 : 365,
            perDay: +(meJson.written / elapsed).toFixed(1),
            busiest: busiestDay(totalDays, chats),
        };
        const topPeople = people.slice(0, 10).map(chatCard);

        return {
            kind: 'account',
            year,
            totals,
            me: meJson,
            totalDays,
            calls,
            topPeople,
            topGroups: groups.filter((c) => c.mine > 0).slice(0, 8).map(chatCard),
            monthly,
            reply: {
                myMedian: median(myReplies),
                samples: myReplies.length,
                fastestThem: pickReply(fastestThem, 'theirs'),
                fastestMe: pickReply(fastestMe, 'mine'),
                slowestMe: pickReply(slowestMe, 'mine'),
            },
            persona: pickPersona(meJson, totals, topPeople),
            chats: chats
                .slice()
                .sort((a, b) => b.total - a.total)
                .map((c) => ({ id: c.id, title: c.title, type: c.type, scope: c.scope, total: c.total, mine: c.mine })),
        };
    }

    /** Single-chat recap. Requires `detail: true` and exactly one chat added. */
    function finishChat() {
        const c = chats[0];
        if (!c) return null;
        const elapsed = Math.max(daysElapsed(year, now), 1);
        const all = c.all.toJSON();
        all.rxGiven = topN(rxGiven, 8);
        const senders = Array.from(c.bySender.entries())
            .map(([id, bucket]) => ({ id, isMe: id === 'me', name: id === 'me' ? c.names.me || null : c.names[id] || null, ...bucket.toJSON() }))
            .sort((a, b) => b.n - a.n);
        return {
            kind: 'chat',
            year,
            chat: { id: c.id, title: c.title, type: c.type, scope: c.scope },
            totals: {
                total: c.total,
                mine: c.mine,
                theirs: c.theirs,
                written: c.total - c.mineFwd - c.theirsFwd,
                forwarded: c.mineFwd + c.theirsFwd,
                mineForwarded: c.mineFwd,
                theirsForwarded: c.theirsFwd,
                daysElapsed: elapsed,
                daysInYear: isLeap(year) ? 366 : 365,
                perDay: +(c.total / elapsed).toFixed(1),
                busiest: busiestDay(c.days, [c]),
                participants: senders.length,
            },
            all,
            senders: senders.slice(0, 12),
            calls: { ...c.calls, longest: calls.longest, video: calls.video, missed: calls.missed },
            reply: c.reply,
            init: { mine: c.initMine, theirs: c.initTheirs },
            card: chatCard(c),
        };
    }

    return { add, finish, finishChat };
}

module.exports = { createAnalyzer, MEDIA_KINDS, daysElapsed, doyToDate };
