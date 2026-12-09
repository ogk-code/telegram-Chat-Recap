// Zero-shot anchors for the embedding model. Each label is the average of a few short phrases
// (Russian + English, the model is multilingual). `pol` ties an emotion to sentiment polarity so the two
// models have to agree: +1 needs a non-negative message, -1 a non-positive one, 0 does not care.

const EMOTIONS = [
    { key: 'joy', pol: 1, phrases: ['ура, я так рада, это просто счастье', 'как же круто, я в восторге', 'so happy, this is amazing, yay'] },
    { key: 'love', pol: 1, phrases: ['люблю тебя, скучаю, обнимаю', 'ты мне очень дорог, целую', 'I love you, miss you so much'] },
    { key: 'gratitude', pol: 1, phrases: ['спасибо тебе огромное, ты очень помог', 'благодарю, выручил', 'thank you so much, I really appreciate it'] },
    { key: 'humor', pol: 1, phrases: ['ахаха, это очень смешно, ржу', 'шутка, прикол, угар', 'haha that is hilarious, lol'] },
    { key: 'pride', pol: 1, phrases: ['горжусь тобой, ты молодец, поздравляю', 'у меня получилось, я смог', 'so proud of you, congratulations, well done'] },
    { key: 'surprise', pol: 0, phrases: ['ого, серьёзно, не может быть', 'вот это да, не ожидал', 'wow, really, no way, I did not expect that'] },
    { key: 'anger', pol: -1, phrases: ['как же это бесит, ненавижу, достало', 'я злюсь, это возмутительно', 'this makes me so angry, I hate it'] },
    { key: 'sadness', pol: -1, phrases: ['мне грустно и одиноко, хочется плакать', 'очень жаль, тоска, всё плохо', 'I feel so sad and lonely'] },
    { key: 'anxiety', pol: -1, phrases: ['мне страшно, я очень волнуюсь и переживаю', 'тревожно, боюсь что не успею', 'I am worried and anxious, I am scared'] },
    { key: 'tired', pol: -1, phrases: ['я так устал, нет сил, хочу спать', 'вымотался, выгорел, ничего не хочу', 'I am exhausted, so tired, no energy'] },
    { key: 'apology', pol: 0, phrases: ['прости пожалуйста, мне очень стыдно, я виноват', 'извини, я не хотел', 'I am so sorry, my fault, forgive me'] },
];

const TOPICS = [
    { key: 'work', phrases: ['работа, дедлайн, созвон, отчёт, начальник, проект, задача', 'work, meeting, deadline, report, boss, client'] },
    { key: 'study', phrases: ['учёба, экзамен, универ, лекция, домашка, курсовая', 'study, exam, university, homework, lecture'] },
    { key: 'food', phrases: ['еда, ужин, обед, приготовить, вкусно, ресторан, кофе, пицца', 'food, dinner, lunch, cooking, restaurant, coffee'] },
    { key: 'travel', phrases: ['путешествие, отпуск, билеты, самолёт, отель, море, поездка', 'travel, vacation, flight tickets, hotel, trip'] },
    { key: 'money', phrases: ['деньги, зарплата, перевод, цена, дорого, кредит, купить, скидка', 'money, salary, price, expensive, payment, buy'] },
    { key: 'health', phrases: ['здоровье, болею, врач, температура, таблетки, больница', 'health, sick, doctor, fever, medicine, hospital'] },
    { key: 'family', phrases: ['семья, мама, папа, дети, ребёнок, бабушка, родители', 'family, mom, dad, kids, parents, grandma'] },
    { key: 'romance', phrases: ['отношения, свидание, любовь, парень, девушка, ревность', 'relationship, date, boyfriend, girlfriend, romance'] },
    { key: 'fun', phrases: ['кино, сериал, музыка, концерт, игра, посмотреть фильм, вечеринка', 'movie, series, music, concert, game, party'] },
    { key: 'plans', phrases: ['во сколько встречаемся, давай завтра, где ты, я выхожу, буду через десять минут', 'what time do we meet, see you tomorrow, on my way'] },
    { key: 'tech', phrases: ['код, баг, сервер, программа, телефон, обновление, компьютер, нейросеть', 'code, bug, server, software, phone, update, AI model'] },
    { key: 'sport', phrases: ['спорт, тренировка, зал, пробежка, матч, футбол, йога', 'sport, workout, gym, running, match, football'] },
    { key: 'home', phrases: ['дом, квартира, ремонт, уборка, аренда, сосед, переезд, мебель', 'home, apartment, renovation, cleaning, rent, moving'] },
    { key: 'news', phrases: ['новости, политика, выборы, война, закон, правительство, экономика', 'news, politics, election, war, government, economy'] },
];

module.exports = { EMOTIONS, TOPICS };
