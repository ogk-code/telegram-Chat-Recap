// Model outputs -> the "mood" block of a recap. Pure: no models are loaded here.
//
// Per item the models give:
//   s: [positive, neutral, negative] probabilities (sentiment classifier)
//   e: similarity to every emotion anchor, t: similarity to every topic anchor (embedding model)
// Raw similarities of this embedding model sit in a narrow band, so labels are assigned relative to the
// user's own corpus: a message gets an emotion only if it is unusually close to it (z-score) and the
// sentiment model agrees with the emotion's polarity.

const { EMOTIONS, TOPICS } = require('./labels');

const EMOTION_Z = 1.15;
const TOPIC_Z = 1.35;

function zStats(rows, pick, size) {
    const mean = new Array(size).fill(0);
    const sd = new Array(size).fill(0);
    if (!rows.length) return { mean, sd };
    for (const r of rows) for (let j = 0; j < size; j++) mean[j] += pick(r)[j];
    for (let j = 0; j < size; j++) mean[j] /= rows.length;
    for (const r of rows) for (let j = 0; j < size; j++) sd[j] += (pick(r)[j] - mean[j]) ** 2;
    for (let j = 0; j < size; j++) sd[j] = Math.sqrt(sd[j] / rows.length) || 1;
    return { mean, sd };
}

function bestLabel(values, stats, threshold, allowed) {
    let best = -1;
    let bestZ = threshold;
    for (let j = 0; j < values.length; j++) {
        if (allowed && !allowed(j)) continue;
        const z = (values[j] - stats.mean[j]) / stats.sd[j];
        if (z > bestZ) {
            bestZ = z;
            best = j;
        }
    }
    return best;
}

class Tally {
    constructor() {
        this.w = 0; // messages
        // utterances (rows)
        this.n = 0;
        this.pos = 0;
        this.neu = 0;
        this.neg = 0;
        this.emotions = new Array(EMOTIONS.length).fill(0);
        this.topics = new Array(TOPICS.length).fill(0);
    }

    add(row, w) {
        this.w += w;
        this.n++;
        this.pos += row.s[0] * w;
        this.neu += row.s[1] * w;
        this.neg += row.s[2] * w;
        if (row.emotion >= 0) this.emotions[row.emotion] += w;
        if (row.topic >= 0) this.topics[row.topic] += w;
    }

    toJSON() {
        const w = this.w || 1;
        const share = (arr, labels) =>
            arr
                .map((v, i) => [labels[i].key, +(v / w).toFixed(4)])
                .filter((x) => x[1] > 0)
                .sort((a, b) => b[1] - a[1]);
        const pos = this.pos / w;
        const neg = this.neg / w;
        return {
            n: this.n,
            messages: Math.round(this.w),
            pos: +pos.toFixed(4),
            neu: +(this.neu / w).toFixed(4),
            neg: +neg.toFixed(4),
            // 0..100, 50 is perfectly balanced.
            index: this.n ? Math.round(50 + 50 * (pos - neg)) : null,
            emotions: share(this.emotions, EMOTIONS),
            topics: share(this.topics, TOPICS),
        };
    }
}

/**
 * @param {object[]} items from sampler.plan(): { key, tk, chat, o, month, day, hour, t, w }
 * @param {Map<string, {s:number[], e:number[], t:number[]}>} scores by text key (item.tk)
 * @param {{ titles: Record<string,string>, detailChats: string[], days?: boolean }} ctx days=false when only part
 *        of the messages was scored: single days cannot be compared then
 */
function aggregate(items, scores, { titles = {}, detailChats = [], days: withDays = true } = {}) {
    const rows = [];
    for (const it of items) {
        const sc = scores.get(it.tk);
        if (sc) rows.push({ ...it, s: sc.s, e: sc.e, tp: sc.t });
    }
    if (rows.length < 30) return null;

    const eStats = zStats(rows, (r) => r.e, EMOTIONS.length);
    const tStats = zStats(rows, (r) => r.tp, TOPICS.length);
    for (const r of rows) {
        const [pos, , neg] = r.s;
        r.emotion = bestLabel(r.e, eStats, EMOTION_Z, (j) => {
            const pol = EMOTIONS[j].pol;
            if (pol > 0) return neg < 0.4 && pos >= neg;
            if (pol < 0) return pos < 0.4 && neg >= pos;
            return true;
        });
        r.topic = r.t.split(' ').length >= 3 ? bestLabel(r.tp, tStats, TOPIC_Z) : -1;
        if (!r.s.every(Number.isFinite)) r.s = [0, 1, 0];
    }

    const me = new Tally();
    const months = Array.from({ length: 12 }, () => new Tally());
    const parts = Array.from({ length: 4 }, () => new Tally()); // night, morning, day, evening
    const partOf = (h) => (h < 6 ? 0 : h < 12 ? 1 : h < 18 ? 2 : 3);
    const chats = new Map();
    const days = new Map(); // month * 32 + day -> { sum, n, best, worst }
    let warmest = null;
    let darkest = null;

    for (const r of rows) {
        if (r.o) {
            me.add(r, r.w);
            months[r.month].add(r, r.w);
            parts[partOf(r.hour)].add(r, r.w);
            const dk = r.month * 32 + r.day;
            let d = days.get(dk);
            if (!d) days.set(dk, (d = { sum: 0, n: 0, best: null, worst: null }));
            d.sum += (r.s[0] - r.s[2]) * r.w;
            d.n += r.w;
            if (r.t.length >= 12) {
                if (!d.best || r.s[0] > d.best.p) d.best = { p: r.s[0], text: r.t, chat: titles[r.chat] || '' };
                if (!d.worst || r.s[2] > d.worst.p) d.worst = { p: r.s[2], text: r.t, chat: titles[r.chat] || '' };
            }
            if (r.t.length >= 20) {
                if (!warmest || r.s[0] > warmest.p) warmest = { p: r.s[0], text: r.t, chat: titles[r.chat] || '' };
                if (!darkest || r.s[2] > darkest.p) darkest = { p: r.s[2], text: r.t, chat: titles[r.chat] || '' };
            }
        }
        let c = chats.get(r.chat);
        if (!c) chats.set(r.chat, (c = { mine: new Tally(), theirs: new Tally(), all: new Tally() }));
        (r.o ? c.mine : c.theirs).add(r, r.w);
        c.all.add(r, r.w);
    }

    const detail = new Set(detailChats.map(String));
    const byChat = {};
    const ranking = [];
    for (const [id, c] of chats) {
        if (!detail.has(id) || c.all.n < 40) continue;
        const all = c.all.toJSON();
        byChat[id] = { title: titles[id] || '', mine: c.mine.toJSON(), theirs: c.theirs.toJSON(), all };
        ranking.push({ id, title: titles[id] || '', index: all.index, n: all.n });
    }
    ranking.sort((a, b) => b.index - a.index);

    const monthJson = months.map((m) => ({ index: m.n >= 8 ? m.toJSON().index : null, n: m.n }));
    const rated = monthJson.map((m, i) => ({ ...m, month: i })).filter((m) => m.index != null);
    const by = (dir) => (rated.length ? rated.slice().sort((a, b) => dir * (b.index - a.index))[0].month : null);

    // Happiest / saddest day. A day with three messages is noise, so the day's average is pulled towards the
    // yearly average (as if every day had DAY_PRIOR extra average messages) and quiet days are skipped.
    const DAY_PRIOR = 6;
    const DAY_MIN = 6;
    const yearMean = me.w ? (me.pos - me.neg) / me.w : 0;
    let happiest = null;
    let saddest = null;
    if (withDays) {
        for (const [dk, d] of days) {
            if (d.n < DAY_MIN) continue;
            const score = (d.sum + DAY_PRIOR * yearMean) / (d.n + DAY_PRIOR);
            const day = { month: dk >> 5, day: dk & 31, n: d.n, index: Math.round(50 + 50 * (d.sum / d.n)), score };
            if (!happiest || score > happiest.score) happiest = { ...day, quote: d.best && d.best.p > 0.6 ? { text: d.best.text, chat: d.best.chat } : null };
            if (!saddest || score < saddest.score) saddest = { ...day, quote: d.worst && d.worst.p > 0.6 ? { text: d.worst.text, chat: d.worst.chat } : null };
        }
        if (happiest && saddest && (happiest.month === saddest.month && happiest.day === saddest.day)) saddest = null;
    }

    return {
        sample: rows.length,
        mine: Math.round(me.w),
        happiestDay: happiest,
        saddestDay: saddest,
        me: me.toJSON(),
        months: monthJson,
        bestMonth: by(1),
        worstMonth: rated.length > 1 ? by(-1) : null,
        parts: parts.map((p) => (p.n >= 8 ? p.toJSON().index : null)),
        warmest: warmest && warmest.p > 0.75 ? { text: warmest.text, chat: warmest.chat } : null,
        darkest: darkest && darkest.p > 0.75 ? { text: darkest.text, chat: darkest.chat } : null,
        byChat,
        ranking,
    };
}

module.exports = { aggregate };
