// Offline tests: `npm test`. No network, no Telegram account needed.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createAnalyzer } = require('../src/analyze');
const { generateDemo } = require('../src/demo');
const { createStore } = require('../src/store');
const { loadExport } = require('../src/importExport');
const { syncChat, defaultScope, CancelledError } = require('../src/telegram/sync');
const { SendRichMarkdown } = require('../src/telegram/share');

const YEAR = new Date().getFullYear() - 1; // a finished year keeps the fixtures deterministic
const ts = (month, day, hour = 12) => Math.floor(new Date(YEAR, month, day, hour).getTime() / 1000);
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('analyzer: totals, reply times and initiations', () => {
    const a = createAnalyzer({ year: YEAR, stopWords: ['the'] });
    a.add({ id: '1', title: 'Ann', type: 'user', scope: 'full', names: {} }, [
        { i: 1, d: ts(0, 5, 10), f: 'me', o: 1, k: 'text', t: 'hello the world?' },
        { i: 2, d: ts(0, 5, 10) + 60, f: '1', o: 0, k: 'text', t: 'hahaha world', rx: [['🔥', 1, 1]] },
        { i: 3, d: ts(0, 5, 10) + 180, f: 'me', o: 1, k: 'voice', du: 30 },
        { i: 4, d: ts(0, 6, 23), f: '1', o: 0, k: 'text', t: 'new day' },
        { i: 5, d: ts(0, 6, 23) + 10, f: '1', o: 0, k: 'call', c: { du: 600, v: 0, m: 0 } },
        { i: 6, d: ts(0, 6, 23) - 400 * 86400, f: 'me', o: 1, k: 'text', t: 'other year' },
    ]);
    const s = a.finish();
    assert.strictEqual(s.totals.sent, 2);
    assert.strictEqual(s.totals.received, 2);
    assert.strictEqual(s.me.kinds.voice, 1);
    assert.strictEqual(s.me.voiceDur, 30);
    assert.strictEqual(s.me.questions, 1);
    assert.deepStrictEqual(s.me.topWords.map((w) => w[0]).sort(), ['hello', 'world']);
    assert.deepStrictEqual(s.me.rxGiven, [['🔥', 1]]);
    assert.strictEqual(s.calls.n, 1);
    assert.strictEqual(s.calls.dur, 600);
    const p = s.topPeople[0];
    assert.deepStrictEqual(p.init, { mine: 1, theirs: 1 });
    assert.strictEqual(p.reply.theirs, 60);
    assert.strictEqual(p.reply.mine, 120);
    assert.strictEqual(p.streak.len, 2);
});

test('analyzer: demo account and single-chat detail', () => {
    const demo = generateDemo({ year: YEAR, lang: 'en' });
    const a = createAnalyzer({ year: YEAR });
    for (const c of demo.chats) a.add(c.chat, c.messages);
    const s = a.finish();
    assert.ok(s.totals.sent > 1000);
    assert.strictEqual(s.me.days.reduce((x, y) => x + y, 0), s.totals.sent);
    assert.strictEqual(s.me.hours.reduce((x, y) => x + y, 0), s.totals.sent);
    assert.strictEqual(s.chats.reduce((x, c) => x + c.mine, 0), s.totals.sent);
    const d = createAnalyzer({ year: YEAR, detail: true });
    d.add(demo.chats[0].chat, demo.chats[0].messages);
    const cs = d.finishChat();
    assert.strictEqual(cs.senders.reduce((x, y) => x + y.n, 0), cs.totals.total);
    assert.ok(cs.senders.some((x) => x.isMe));
});

test('swear / laugh counters avoid common false positives', () => {
    const a = createAnalyzer({ year: YEAR });
    const texts = ['три рубля', 'хлебать суп', 'вебинар завтра', 'для себя', 'блять', 'ахахах', 'сахара нет'];
    a.add({ id: '1', title: 'x', type: 'user', names: {} }, texts.map((t, i) => ({ i: i + 1, d: ts(2, 1) + i, f: 'me', o: 1, k: 'text', t })));
    const s = a.finish();
    assert.strictEqual(s.me.swears, 1);
    assert.strictEqual(s.me.laughs, 1);
});

function fakeClient(history, { failAt = -1 } = {}) {
    // history: newest first, like Telegram returns it.
    const calls = [];
    return {
        calls,
        async getMessages(_input, params) {
            calls.push({ ...params });
            if (calls.length === failAt) throw Object.assign(new Error('boom'), { errorMessage: 'CHANNEL_PRIVATE' });
            let list = history;
            if (params.fromUser) list = list.filter((m) => m.out);
            if (params.offsetId) list = list.filter((m) => m.id < params.offsetId);
            else if (params.offsetDate) list = list.filter((m) => m.date < params.offsetDate);
            return list.slice(0, params.limit);
        },
    };
}

const fakeMsg = (id, date, out = false) => ({ className: 'Message', id, date, out, message: `m${id}`, senderId: out ? 1 : 2 });

test('sync: full download, cache hit, incremental head, resume after failure', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recap-test-'));
    const store = createStore({ dir, safeStorage: null });
    const year = new Date().getFullYear();
    const start = Math.floor(new Date(year, 0, 1).getTime() / 1000);
    const now = Math.floor(Date.now() / 1000);
    const span = Math.max(now - start - 10, 1000);
    // 250 messages this year + 30 from last year, newest first.
    const history = [];
    for (let i = 280; i >= 1; i--) history.push(fakeMsg(i, i > 30 ? start + Math.floor(((i - 30) / 250) * span) : start - (31 - i) * 3600, i % 3 === 0));
    const info = { id: '42', title: 'Chat', type: 'user' };
    const base = { store, account: 'acc', info, input: {}, year, scope: 'full', onProgress() {}, isCancelled: () => false };

    const c1 = fakeClient(history);
    const r1 = await syncChat({ ...base, client: c1 });
    assert.strictEqual(r1.messages.length, 250);
    assert.strictEqual(c1.calls.length, 3);
    assert.strictEqual(new Set(r1.messages.map((m) => m.i)).size, 250);

    // Second run: one cheap request, nothing new.
    const c2 = fakeClient(history);
    const r2 = await syncChat({ ...base, client: c2 });
    assert.strictEqual(r2.messages.length, 250);
    assert.strictEqual(c2.calls.length, 1);

    // Three new messages arrive: only they are fetched.
    const grown = [fakeMsg(283, now - 1), fakeMsg(282, now - 2, true), fakeMsg(281, now - 3)].concat(history);
    const c3 = fakeClient(grown);
    const r3 = await syncChat({ ...base, client: c3 });
    assert.strictEqual(r3.messages.length, 253);
    assert.strictEqual(new Set(r3.messages.map((m) => m.i)).size, 253);

    // "Mine only" uses a separate cache entry and the search path.
    const c4 = fakeClient(grown);
    const r4 = await syncChat({ ...base, client: c4, scope: 'mine' });
    assert.ok(r4.messages.length > 0 && r4.messages.every((m) => m.o === 1));
    assert.ok(c4.calls.every((p) => p.fromUser === 'me'));

    // A failure on the second page keeps the first page; the next run resumes from there.
    const info2 = { id: '43', title: 'Chat2', type: 'user' };
    const c5 = fakeClient(history, { failAt: 2 });
    await assert.rejects(() => syncChat({ ...base, info: info2, client: c5 }));
    assert.strictEqual(store.readChat('acc', year, '43').messages.length, 100);
    const c6 = fakeClient(history);
    const r6 = await syncChat({ ...base, info: info2, client: c6 });
    assert.strictEqual(r6.messages.length, 250);
    assert.strictEqual(new Set(r6.messages.map((m) => m.i)).size, 250);

    // Cancelling surfaces as CancelledError.
    await assert.rejects(() => syncChat({ ...base, info: { id: '44', title: 'c', type: 'user' }, client: fakeClient(history), isCancelled: () => true }), CancelledError);
    fs.rmSync(dir, { recursive: true, force: true });
});

test('analyzer: calls recap (who, how long, direction, missed)', () => {
    const a = createAnalyzer({ year: YEAR });
    const call = (i, d, o, du, extra = {}) => ({ i, d, f: o ? 'me' : 'x', o, k: 'call', c: { du, v: 0, m: 0, ...extra } });
    a.add({ id: '1', title: 'Ann', type: 'user', scope: 'full', names: {} }, [
        call(1, ts(2, 3, 21), 1, 3600),
        call(2, ts(2, 3, 23), 0, 600, { v: 1 }),
        call(3, ts(4, 9, 2), 0, 0, { m: 1 }),
    ]);
    a.add({ id: '2', title: 'Bob', type: 'user', scope: 'full', names: {} }, [call(4, ts(2, 10, 21), 1, 120), call(5, ts(5, 1, 9), 1, 0, { m: 1 })]);
    const k = a.finish().calls;
    assert.deepStrictEqual([k.n, k.answered, k.dur, k.avg, k.median], [5, 3, 4320, 1440, 600]);
    assert.deepStrictEqual([k.video, k.videoDur, k.missed], [1, 600, 2]);
    assert.deepStrictEqual(k.made, { n: 3, dur: 3720, missed: 1 });
    assert.deepStrictEqual(k.got, { n: 2, dur: 600, missed: 1 });
    assert.deepStrictEqual(k.people.map((p) => [p.title, p.n, p.dur, p.longest]), [['Ann', 3, 4200, 3600], ['Bob', 2, 120, 120]]);
    assert.strictEqual(k.peopleCount, 2);
    assert.deepStrictEqual([k.longest.chat, k.longest.dur, k.top.length], ['Ann', 3600, 3]);
    assert.deepStrictEqual([k.peakMonth, k.peakHour, k.activeDays, k.night], [2, 21, 2, 0]);
    assert.deepStrictEqual([k.busiest.dur, k.busiest.n, k.months[2], k.monthsN[4]], [4200, 2, 4320, 1]);
});

test('analyzer: written and forwarded are counted apart', () => {
    const a = createAnalyzer({ year: 2025, stopWords: [], now: new Date(2025, 11, 31) });
    const d = Math.floor(new Date(2025, 4, 5, 12).getTime() / 1000);
    a.add({ id: '1', title: 'A', type: 'user', scope: 'full' }, [
        { i: 1, d, o: 1, k: 'text', t: 'привет как дела' },
        { i: 2, d: d + 60, o: 1, k: 'text', t: 'чужой длинный текст', fw: 'Channel' },
        { i: 3, d: d + 120, o: 0, k: 'photo', fw: 'Channel' },
        { i: 4, d: d + 180, o: 0, k: 'text', t: 'норм' },
    ]);
    const s = a.finish();
    assert.strictEqual(s.totals.sent, 2);
    assert.strictEqual(s.totals.written, 1);
    assert.strictEqual(s.totals.forwarded, 1);
    assert.strictEqual(s.totals.receivedForwarded, 1);
    assert.strictEqual(s.me.wordCount, 3, 'forwarded text is not my words');
});

test('mood: sampler reads only written messages and merges bursts', () => {
    const { createSampler } = require('../src/mood/sample');
    const d = Math.floor(new Date(2025, 4, 5, 12).getTime() / 1000);
    const s = createSampler({ year: 2025 });
    s.add({ id: '1', title: 'A', type: 'user', scope: 'full' }, [
        { i: 1, d, o: 1, k: 'text', t: 'блин' },
        { i: 2, d: d + 20, o: 1, k: 'text', t: 'опять всё сломалось' },
        { i: 3, d: d + 40, o: 1, k: 'text', t: 'пересланная радость ура ура', fw: 'X' },
        { i: 4, d: d + 60, o: 0, k: 'text', t: 'сочувствую тебе' },
        { i: 5, d: d + 5000, o: 1, k: 'text', t: 'спасибо большое' },
        { i: 6, d: d + 5010, o: 1, k: 'text', t: 'ок' },
    ]);
    s.add({ id: '2', title: 'G', type: 'group', scope: 'full' }, [
        { i: 1, d, o: 0, k: 'text', t: 'чужое сообщение в группе' },
        { i: 2, d: d + 5, o: 1, k: 'text', t: 'моё сообщение в группе' },
    ]);
    const items = s.plan({ detailChats: ['1'] });
    const texts = items.map((x) => `${x.o}:${x.t}`).sort();
    assert.deepStrictEqual(texts, ['0:сочувствую тебе', '1:блин. опять всё сломалось', '1:моё сообщение в группе', '1:спасибо большое. ок']);
    assert.strictEqual(items.find((x) => x.t.startsWith('блин')).w, 2);
    assert.ok(!items.some((x) => x.t.includes('пересланная')));
});

test('mood: aggregate finds the happiest and the saddest day', () => {
    const { aggregate } = require('../src/mood/aggregate');
    const { EMOTIONS, TOPICS } = require('../src/mood/labels');
    const items = [];
    const scores = new Map();
    const flat = (n, hot) => Array.from({ length: n }, (_, j) => (j === hot ? 0.95 : 0.8));
    let id = 0;
    const put = (month, day, s, count, o = 1, emo = -1) => {
        for (let k = 0; k < count; k++) {
            const tk = `k${id++}`;
            items.push({ key: tk, tk, chat: '1', o, n: 1, w: 1, month, day, hour: 12, t: `сообщение номер ${id} про что-то` });
            scores.set(tk, { s, e: flat(EMOTIONS.length, emo), t: flat(TOPICS.length, -1) });
        }
    };
    put(0, 10, [0.2, 0.6, 0.2], 60); // ordinary days
    put(1, 11, [0.2, 0.6, 0.2], 60);
    put(5, 14, [0.9, 0.05, 0.05], 12, 1, 0); // happy day
    put(8, 3, [0.05, 0.05, 0.9], 12); // sad day
    put(9, 9, [1, 0, 0], 2); // two ecstatic messages are not a "day"
    put(3, 3, [0.05, 0.05, 0.9], 50, 0); // other people's gloom must not count as mine
    const m = aggregate(items, scores, { titles: { 1: 'A' }, detailChats: ['1'] });
    assert.deepStrictEqual([m.happiestDay.month, m.happiestDay.day], [5, 14]);
    assert.deepStrictEqual([m.saddestDay.month, m.saddestDay.day], [8, 3]);
    assert.strictEqual(m.mine, 146);
    assert.strictEqual(m.me.emotions[0][0], 'joy');
    assert.ok(m.byChat['1'].theirs.index < 20 && m.byChat['1'].mine.index > 40);
    assert.strictEqual(aggregate(items, scores, { days: false }).happiestDay, null);
});

test('share: an unparseable reply to a rich message still counts as sent', () => {
    const { SendRichMarkdown } = require('../src/telegram/share');
    const { BinaryReader } = require('telegram/extensions');
    const req = new SendRichMarkdown({});
    const unknown = Buffer.from([0xd3, 0xb9, 0x00, 0x76, 1, 2, 3, 4]); // constructor 0x7600b9d3 seen in the wild
    assert.strictEqual(req.readResult(new BinaryReader(unknown)).className, 'RichMessageSent');
});

test('sync: default scopes', () => {
    assert.strictEqual(defaultScope({ type: 'user' }), 'full');
    assert.strictEqual(defaultScope({ type: 'supergroup', members: 20000 }), 'mine');
    assert.strictEqual(defaultScope({ type: 'supergroup', members: 12 }), 'full');
    assert.strictEqual(defaultScope({ type: 'channel' }), 'skip');
});

test('store: settings and secrets round-trip', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recap-test-'));
    const store = createStore({ dir, safeStorage: null });
    assert.ok(store.getSettings().stopWords.length > 100);
    store.saveSettings({ year: 2020, stopWords: ['a'] });
    assert.deepStrictEqual(store.getSettings(), { year: 2020, stopWords: ['a'], mood: false });
    const sc = store.scoreCache('acc', 2020);
    assert.strictEqual(sc.read(), null);
    sc.write({ v: 2, scores: { a: { s: [1, 0, 0] } } });
    assert.deepStrictEqual(sc.read().scores.a.s, [1, 0, 0]);
    store.saveSecrets({ apiId: 5, apiHash: 'h', session: 's' });
    store.saveSecrets({ session: '' });
    assert.deepStrictEqual(store.getSecrets(), { apiId: 5, apiHash: 'h', session: '' });
    fs.rmSync(dir, { recursive: true, force: true });
});

test('import: Telegram Desktop single-chat export', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recap-test-'));
    const iso = (t) => new Date(t * 1000).toISOString().slice(0, 19);
    const m = (id, from, from_id, extra) => ({ id, type: 'message', date: iso(ts(4, 2) + id), date_unixtime: String(ts(4, 2) + id), from, from_id, text: 'hi', ...extra });
    fs.writeFileSync(
        path.join(dir, 'result.json'),
        JSON.stringify({
            name: 'Ann', type: 'personal_chat', id: 777,
            messages: [
                m(1, 'Ann', 'user777', { text: [{ type: 'plain', text: 'see ' }, { type: 'link', text: 'https://x.y' }], text_entities: [{ type: 'link', text: 'https://x.y' }] }),
                m(2, 'Me', 'user1', { photo: 'p.jpg', reactions: [{ type: 'emoji', emoji: '👍', count: 1, recent: [{ from_id: 'user777' }] }] }),
                m(3, 'Me', 'user1', { file: 'v.ogg', media_type: 'voice_message', duration_seconds: 12 }),
                { id: 4, type: 'service', action: 'phone_call', date_unixtime: String(ts(4, 3)), actor: 'Ann', actor_id: 'user777', duration_seconds: 90 },
            ],
        })
    );
    const res = loadExport(dir);
    assert.strictEqual(res.single, true);
    const { chat, messages } = res.chats[0];
    assert.strictEqual(chat.type, 'user');
    assert.deepStrictEqual(messages.map((x) => [x.o, x.k]), [[0, 'text'], [1, 'photo'], [1, 'voice'], [0, 'call']]);
    assert.strictEqual(messages[0].t, 'see https://x.y');
    assert.strictEqual(messages[0].ln, 1);
    assert.strictEqual(chat.names.me, 'Me');
    assert.throws(() => loadExport(path.join(dir, 'nope')), /EXPORT_NOT_FOUND/);
    fs.rmSync(dir, { recursive: true, force: true });
});

test('share: rich message request layout', () => {
    const { Api } = require('telegram');
    const bigInt = require('big-integer');
    const req = new SendRichMarkdown({
        peer: new Api.InputPeerSelf(),
        markdown: '# T',
        files: [{ id: 'slide1', photo: new Api.InputPhoto({ id: bigInt(5), accessHash: bigInt(7), fileReference: Buffer.from([1, 2, 3]) }) }],
    });
    const b = req.getBytes();
    assert.strictEqual(b.readUInt32LE(0), 0xfef48f62); // messages.sendMessage (layer 237)
    assert.strictEqual(b.readUInt32LE(4), 1 << 23); // flags: rich_message only
    assert.strictEqual(b.readUInt32LE(8), 0x7da07ec9); // inputPeerSelf
    assert.strictEqual(b.readUInt32LE(12), 0); // empty `message`
    assert.strictEqual(b.readUInt32LE(24), 0x004b572c); // inputRichMessageMarkdown
    assert.strictEqual(b.readUInt32LE(28), 1 << 2); // flags: files
    assert.strictEqual(b.subarray(32, 36).toString('latin1'), '\x03# T');
    assert.strictEqual(b.readUInt32LE(36), 0x1cb5c415); // vector
    assert.strictEqual(b.readUInt32LE(40), 1);
    assert.strictEqual(b.readUInt32LE(44), 0x9b00622b); // inputRichFilePhoto
    assert.strictEqual(b.length % 4, 0);
});

(async () => {
    let failed = 0;
    for (const [name, fn] of tests) {
        try {
            await fn();
            console.log(`ok   ${name}`);
        } catch (err) {
            failed++;
            console.log(`FAIL ${name}\n${err.stack}`);
        }
    }
    console.log(failed ? `\n${failed} failed` : `\nall ${tests.length} passed`);
    process.exit(failed ? 1 : 0);
})();
