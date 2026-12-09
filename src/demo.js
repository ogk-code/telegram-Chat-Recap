// Deterministic synthetic account, used by the "Demo" button and by the test script.
// No real data: names and phrases are made up.

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const PEOPLE = {
    ru: ['Аня Морозова', 'Макс', 'Лёха Соколов', 'Мама', 'Катя К.', 'Дима Орлов', 'Саша', 'Ира Белова', 'Тимур', 'Ника', 'Паша Ветров', 'Оля', 'Артём', 'Юля Зайцева', 'Кирилл', 'Даша', 'Вова', 'Соня', 'Гоша', 'Лиза'],
    en: ['Anna Frost', 'Max', 'Alex Falcon', 'Mom', 'Kate K.', 'Dan Eagle', 'Sasha', 'Irene White', 'Tim', 'Nika', 'Paul Wind', 'Olly', 'Arthur', 'Julia Hare', 'Cyril', 'Dasha', 'Will', 'Sonya', 'George', 'Liza'],
};
const GROUPS = {
    ru: ['Пятничный движ', 'Семья', 'Работа · дизайн', 'Поход на Алтай', 'Мемы и боль', 'Соседи, дом 14'],
    en: ['Friday crew', 'Family', 'Work · design', 'Altai trip', 'Memes & pain', 'Neighbours, bld. 14'],
};
const WORDS = {
    ru: ['кофе', 'сегодня', 'погнали', 'дедлайн', 'красота', 'серьёзно', 'жесть', 'созвон', 'пицца', 'поезд', 'отпуск', 'ремонт', 'кот', 'музыка', 'кино', 'выходные', 'работа', 'проект', 'идея', 'спать', 'бегу', 'опаздываю', 'обнял', 'смешно', 'погода', 'дождь', 'релиз', 'билеты', 'концерт', 'море', 'горы', 'шашлык', 'дача', 'планы', 'подарок', 'сюрприз', 'ужин', 'завтрак', 'собака', 'тренировка'],
    en: ['coffee', 'today', 'letsgo', 'deadline', 'beautiful', 'seriously', 'wild', 'call', 'pizza', 'train', 'vacation', 'renovation', 'cat', 'music', 'movie', 'weekend', 'work', 'project', 'idea', 'sleep', 'running', 'late', 'hugs', 'funny', 'weather', 'rain', 'release', 'tickets', 'concert', 'sea', 'mountains', 'barbecue', 'cabin', 'plans', 'gift', 'surprise', 'dinner', 'breakfast', 'dog', 'workout'],
};
const LAUGHS = { ru: ['ахахах', 'хахаха', 'ору', 'ахаха ну ты даёшь'], en: ['hahaha', 'lol', 'lmao', 'hahah no way'] };
const EMOJIS = ['😂', '❤️', '🔥', '😭', '👍', '🥲', '✨', '🤝', '😅', '🙏', '💀', '🎉'];
const REACTIONS = ['❤️', '🔥', '👍', '😁', '🤯', '😢', '🎉'];
const STICKERS = ['😺', '🐸', '🥹', '😎', '🫠', '🤡'];

function generateDemo({ year, lang = 'en', seed = 2026 }) {
    const L = lang === 'ru' ? 'ru' : 'en';
    const rnd = mulberry32(seed + year);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const now = Math.floor(Date.now() / 1000);
    const start = Math.floor(new Date(year, 0, 1).getTime() / 1000);
    const end = Math.min(Math.floor(new Date(year + 1, 0, 1).getTime() / 1000), now);
    const days = Math.max(1, Math.floor((end - start) / 86400));
    // Evening-heavy with a late-night tail.
    const hourWeights = [5, 3, 1.5, 0.6, 0.3, 0.4, 1, 2.5, 4, 5, 5.5, 6, 6.5, 6, 5.5, 5.5, 6, 7, 8, 9.5, 11, 11.5, 10, 7.5];
    const hourTotal = hourWeights.reduce((a, b) => a + b, 0);
    const pickHour = () => {
        let x = rnd() * hourTotal;
        for (let h = 0; h < 24; h++) if ((x -= hourWeights[h]) <= 0) return h;
        return 21;
    };

    let nextId = 1;
    const sentence = () => {
        const len = 1 + Math.floor(rnd() * rnd() * 14);
        const words = [];
        for (let i = 0; i < len; i++) words.push(WORDS[L][Math.floor(Math.pow(rnd(), 2.2) * WORDS[L].length)]);
        let s = words.join(' ');
        const r = rnd();
        if (r < 0.14) s += '?';
        else if (r < 0.22) s += ' ' + pick(EMOJIS);
        else if (r < 0.26) s = s.toUpperCase() + '!!';
        return s;
    };

    function message(d, sender, mine) {
        const m = { i: nextId++, d, f: sender, o: mine ? 1 : 0, k: 'text' };
        const r = rnd();
        if (r < 0.06) m.k = 'photo';
        else if (r < 0.1) {
            m.k = 'sticker';
            m.se = pick(STICKERS);
        } else if (r < 0.135) {
            m.k = 'voice';
            m.du = 4 + Math.floor(rnd() * 90);
        } else if (r < 0.15) {
            m.k = 'round';
            m.du = 5 + Math.floor(rnd() * 50);
        } else if (r < 0.165) m.k = 'gif';
        else if (r < 0.175) m.k = 'video';
        else if (r < 0.18) m.k = 'file';
        if (m.k === 'text' || (m.k === 'photo' && rnd() < 0.3)) m.t = rnd() < 0.09 ? pick(LAUGHS[L]) : sentence();
        if (m.k === 'text' && rnd() < 0.03) {
            m.t += ' https://example.com/' + Math.floor(rnd() * 999);
            m.ln = 1;
        }
        if (m.k === 'text' && rnd() < 0.025) m.fw = pick(L === 'ru' ? ['Новости дизайна', 'Мемный канал', 'Аня Морозова'] : ['Design news', 'Meme channel', 'Anna Frost']);
        if (rnd() < 0.08) m.r = Math.max(1, m.i - 1 - Math.floor(rnd() * 5));
        if (rnd() < 0.04) m.e = 1;
        if (rnd() < 0.09) m.rx = [[pick(REACTIONS), 1, mine ? 0 : 1]];
        return m;
    }

    const chats = [];

    PEOPLE[L].forEach((title, idx) => {
        const id = String(1000 + idx);
        const volume = Math.floor((8000 / Math.pow(idx + 1, 0.8)) * (0.75 + rnd() * 0.5) * (days / 365));
        const myShare = 0.36 + rnd() * 0.28;
        // Each friendship has a season: activity peaks somewhere in the year.
        const peak = rnd();
        const spread = idx === 0 ? 0.55 : 0.1 + rnd() * 0.3;
        const messages = [];
        let produced = 0;
        while (produced < volume) {
            let pos;
            do pos = peak + (rnd() + rnd() + rnd() - 1.5) * spread;
            while (pos < 0 || pos >= 1);
            const day = Math.floor(pos * days);
            let t = start + day * 86400 + pickHour() * 3600 + Math.floor(rnd() * 3600);
            // A burst: a short back-and-forth.
            const burst = 2 + Math.floor(rnd() * 12);
            let mine = rnd() < myShare;
            for (let b = 0; b < burst && produced < volume; b++) {
                if (t >= end) break;
                messages.push(message(t, mine ? 'me' : id, mine));
                produced++;
                if (rnd() < 0.62) mine = !mine;
                t += 8 + Math.floor(rnd() * rnd() * 900);
            }
        }
        if (idx < 6) {
            const callCount = Math.floor(rnd() * 22) + (idx === 0 ? 30 : 2);
            for (let i = 0; i < callCount; i++) {
                const t = start + Math.floor(rnd() * days) * 86400 + pickHour() * 3600;
                if (t >= end) continue;
                const missed = rnd() < 0.15;
                messages.push({ i: nextId++, d: t, f: rnd() < 0.5 ? 'me' : id, o: rnd() < 0.5 ? 1 : 0, k: 'call', c: { du: missed ? 0 : 40 + Math.floor(rnd() * rnd() * 5400), v: rnd() < 0.25 ? 1 : 0, m: missed ? 1 : 0 } });
            }
        }
        chats.push({ chat: { id, title, type: 'user', scope: 'full', names: { [id]: title } }, messages });
    });

    GROUPS[L].forEach((title, idx) => {
        const id = String(-(5000 + idx));
        const members = PEOPLE[L].slice(idx, idx + 4 + Math.floor(rnd() * 5));
        const names = {};
        members.forEach((n, i) => (names[String(1000 + idx + i)] = n));
        const ids = Object.keys(names);
        const volume = Math.floor((5200 / (idx + 1)) * (0.7 + rnd() * 0.6) * (days / 365));
        const messages = [];
        for (let i = 0; i < volume; i++) {
            const t = start + Math.floor(rnd() * days) * 86400 + pickHour() * 3600 + Math.floor(rnd() * 3600);
            if (t >= end) continue;
            const mine = rnd() < 0.17;
            messages.push(message(t, mine ? 'me' : pick(ids), mine));
        }
        chats.push({ chat: { id, title, type: idx % 2 ? 'supergroup' : 'group', scope: 'full', names }, messages });
    });

    return { meName: L === 'ru' ? 'Вы' : 'You', chats };
}

module.exports = { generateDemo };
