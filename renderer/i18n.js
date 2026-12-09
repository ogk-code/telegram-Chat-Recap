// Strings. Plural entries are arrays: en [one, other], ru [one, few, many].
(function () {
    const en = {
        'u.h': 'h', 'u.min': 'min', 'u.sec': 's',
        'p.hours': ['hour', 'hours'], 'p.minutes': ['minute', 'minutes'], 'p.seconds': ['second', 'seconds'],
        'p.messages': ['message', 'messages'], 'p.chats': ['chat', 'chats'], 'p.people': ['person', 'people'],
        'm.photo': ['photo', 'photos'], 'm.video': ['video', 'videos'], 'm.voice': ['voice message', 'voice messages'],
        'm.round': ['video note', 'video notes'], 'm.sticker': ['sticker', 'stickers'], 'm.gif': ['GIF', 'GIFs'],
        'm.file': ['file', 'files'], 'm.link': ['link', 'links'],
        you: 'You', unknown: 'Unknown', with: 'with {name}', openChatRecap: 'Open this chat’s recap', savePng: 'Save as PNG', loading: 'Loading…',

        'type.user': 'Private chat', 'type.bot': 'Bot', 'type.saved': 'Saved Messages', 'type.group': 'Group', 'type.supergroup': 'Supergroup', 'type.channel': 'Channel',

        'intro.title': 'Your year in Telegram', 'intro.hint': 'Click or press → to continue',
        'volume.kicker': 'You wrote', 'volume.lead': 'About {perDay} a day, across {chats}', 'volume.fwd': 'forwarded on top of that', 'volume.fwdShare': '{pct}% of everything you sent', 'chat.volume.fwd': 'of them forwarded', 'chat.volume.fwdWho': 'you {mine} · them {theirs}', 'chat.split.fwd': 'Written messages only, forwards are not counted', 'volume.received': 'messages received',
        'volume.words': 'words typed', 'volume.pages': 'a {pages}-page book', 'volume.people': 'people you talked to',
        'cal.kicker': 'Your calendar', 'cal.title': 'You wrote on {active} of {total} days', 'cal.streak': 'days in a row', 'cal.busiest': 'busiest day · {count} messages',
        'cal.busiestWith': 'mostly with {name}', 'cal.month': 'most active month',
        'people.kicker': 'Your people', 'people.title': 'Who you talked to the most', 'people.split': '{mine}% of it is you', 'people.note': 'Click a name to open that chat’s own recap',
        'bestie.kicker': 'Person of the year', 'bestie.days': '{days} days in touch', 'bestie.init': 'conversations started by you', 'bestie.initYou': 'you usually text first',
        'bestie.initThem': '{name} usually texts first', 'bestie.reply': 'your typical reply time', 'bestie.replyThem': '{name} replies in {time}', 'bestie.streak': 'days in a row', 'bestie.calls': 'on calls',
        'months.kicker': 'Month by month', 'months.title': 'Who owned each month',
        'time.kicker': 'Your peak hour', 'time.peak': 'and {day} is your chattiest day', 'time.night': '{pct}% of messages were sent at night · {count} between midnight and 5 am',
        'media.kicker': 'Not only text', 'media.title': 'What you shared',
        'voice.kicker': 'Out loud', 'voice.lead': 'of voice messages, video notes and calls', 'voice.voice': '{n} voice messages', 'voice.round': '{n} video notes', 'voice.calls': '{n} calls', 'voice.longest': 'longest call',
        'words.kicker': 'Your vocabulary', 'words.title': 'Word of the year: {word}', 'words.note': '{unique} different words · average message is {avg} characters',
        'emoji.kicker': 'Emotions', 'emoji.title': 'Your emoji of the year', 'emoji.given': 'Reactions you gave', 'emoji.received': 'Reactions you got', 'emoji.stickers': 'Favourite stickers',
        'groups.kicker': 'Group chats', 'groups.title': 'Where you were the loudest', 'groups.share': '{pct}% of the chat is you', 'groups.mineOnly': 'your messages',
        'vibe.kicker': 'Your vibe', 'vibe.title': 'How you text', 'vibe.laughs': 'times you laughed', 'vibe.questions': 'questions asked', 'vibe.swears': 'strong words',
        'vibe.shouts': 'MESSAGES IN CAPS', 'vibe.edited': 'messages edited', 'vibe.fwd': 'forwards', 'vibe.fwdFrom': 'mostly from {name}', 'vibe.longest': 'Your longest message: {len} characters, to {name}',
        'reply.kicker': 'Reply speed', 'reply.lead': 'is how long you usually take to answer', 'reply.fastestThem': 'replies to you fastest', 'reply.fastestMe': 'gets your fastest replies', 'reply.slowestMe': 'waits the longest',
        'persona.kicker': 'Your Telegram persona', 'persona.night': 'night messages', 'persona.avgLen': 'characters per message', 'persona.peak': 'peak hour',
        'persona.nightOwl.title': 'Night Owl', 'persona.nightOwl.desc': 'Your best conversations start when everyone else is asleep.',
        'persona.earlyBird.title': 'Early Bird', 'persona.earlyBird.desc': 'While others reach for coffee, you have already replied to everyone.',
        'persona.voiceLover.title': 'Podcast Host', 'persona.voiceLover.desc': 'Why type when you can say it? Your chats sound more than they read.',
        'persona.stickerMaster.title': 'Sticker Master', 'persona.stickerMaster.desc': 'A sticker is worth a thousand words, and you have a pack for every occasion.',
        'persona.novelist.title': 'Novelist', 'persona.novelist.desc': 'Short replies are not your genre. Every message is a little essay.',
        'persona.sprinter.title': 'Machine Gun', 'persona.sprinter.desc': 'One thought. Five messages. Sent before anyone could answer.',
        'persona.socialButterfly.title': 'Social Butterfly', 'persona.socialButterfly.desc': 'Your contact list is a small city, and you are on first-name terms with all of it.',
        'persona.soulmate.title': 'One and Only', 'persona.soulmate.desc': 'Half of everything you wrote this year went to a single person.',
        'persona.photographer.title': 'Photographer', 'persona.photographer.desc': 'You do not describe things. You show them.',
        'persona.balanced.title': 'Harmony', 'persona.balanced.desc': 'A bit of everything, at reasonable hours. Suspiciously well-balanced.',
        'finale.activeDays': 'active days', 'finale.streak': 'day streak', 'finale.talk': 'of voice', 'finale.emoji': 'emoji of the year', 'finale.media': 'photos & videos',
        'finale.title': 'That was your {year}', 'finale.lead': 'Every top chat has its own story. Open one:', 'finale.allChats': 'All chats', 'finale.partial': 'Download was stopped early: the recap covers only part of your chats.',
        'finale.failed': 'Could not read {n} chats: {names}',

        'chat.intro': 'Chat recap · {year}', 'chat.mineOnly': 'Only your messages were downloaded for this chat', 'chat.volume.kicker': 'Together you wrote', 'chat.volume.lead': 'About {perDay} a day · {active} active days',
        'chat.first': 'first message of the year', 'chat.avgLen': 'avg. length · {name}', 'chat.split.kicker': 'Who talks more', 'chat.split.title': 'The balance of power',
        'chat.cal.title': 'This chat was alive on {active} of {total} days', 'chat.cal.weekday': 'favourite weekday', 'chat.time.kicker': 'Peak hour of this chat', 'chat.media.title': 'What was shared here',
        'chat.voice.lead': 'of voice messages, video notes and calls here', 'chat.words.title': 'The word of this chat: {word}', 'chat.emoji.title': 'The emoji of this chat', 'chat.emoji.reactions': 'Reactions',
        'chat.reply.youFaster': 'You reply faster', 'chat.reply.themFaster': '{name} replies faster', 'chat.reply.you': 'your typical reply', 'chat.reply.them': 'typical reply · {name}', 'chat.reply.init': 'who texted first: you vs. them',
        'chat.vibe.title': 'How this chat talks', 'chat.vibe.mostReacted': 'Most reacted message · {n} reactions', 'chat.finale.title': 'That’s this chat', 'chat.finale.back': '← Back',

        'app.tagline': 'Stats across all your chats plus a separate recap for every top chat, straight from your account.', 'app.privacy': 'Everything is computed on this computer. Messages are never uploaded anywhere.',
        'app.keychain': 'Session is stored in the system keychain.', 'app.noKeychain': 'No system keychain found: the session file is stored unencrypted in the app folder.',
        'setup.title': 'Connect to Telegram', 'setup.text': 'Telegram requires every app to use its own API key. Create one in a minute: sign in on my.telegram.org, open “API development tools”, create an app and paste api_id and api_hash here.',
        'setup.open': 'Open my.telegram.org', 'setup.apiId': 'api_id', 'setup.apiHash': 'api_hash', 'setup.save': 'Continue',
        'login.title': 'Sign in', 'login.qr': 'QR code', 'login.phone': 'Phone number', 'login.qrHint': 'On your phone: Settings → Devices → Link Desktop Device, then scan the code.',
        'login.qrWait': 'Generating QR code…', 'login.phoneLabel': 'Phone number with country code', 'login.sendCode': 'Send code', 'login.codeLabel': 'Login code',
        'login.codeHintApp': 'The code was sent to your Telegram app.', 'login.codeHintSms': 'The code was sent by SMS.', 'login.signIn': 'Sign in', 'login.passwordLabel': 'Two-step verification password',
        'login.passwordHint': 'Hint: {hint}', 'login.back': '← Back', 'login.changeKeys': 'Change API key',
        'alt.or': 'or without signing in', 'alt.import': 'Open a Telegram Desktop export', 'alt.demo': 'See a demo',
        'picker.title': 'What goes into your {year}', 'picker.sub': 'All chats that were active this year are selected. Full history for private chats and small groups, only your own messages for big ones.',
        'picker.search': 'Search chats', 'picker.filter.all': 'All', 'picker.filter.people': 'People', 'picker.filter.groups': 'Groups', 'picker.filter.other': 'Channels & bots',
        'picker.scope.full': 'Full', 'picker.scope.mine': 'Mine only', 'picker.scope.skip': 'Skip', 'picker.preset.recommended': 'Recommended', 'picker.preset.people': 'People only', 'picker.preset.none': 'Clear',
        'picker.selected': '{n} selected', 'picker.build': 'Build my recap', 'picker.hidden': '{n} chats without activity in {year} are hidden', 'picker.empty': 'Nothing found', 'picker.logout': 'Log out',
        'picker.loading': 'Loading your chats…', 'picker.members': '{n} members', 'picker.last': 'last message {date}',
        'progress.step1': 'Downloading chats', 'progress.step2': 'Reading the mood', 'progress.step3': 'Recap', 'progress.elapsed': 'Elapsed',
        'progress.title': 'Downloading your chats', 'progress.chat': 'Chat {i} of {total}', 'progress.messages': '{n} messages', 'progress.wait': 'Telegram asked to slow down. Resuming in {time}…',
        'progress.stop': 'Stop and show what we have', 'progress.tip': 'This can take a while. Downloaded chats are cached: the next run only fetches what is new.',
        'hub.title': 'All chats', 'hub.sub': 'Pick a chat to see its own recap', 'hub.search': 'Search', 'hub.close': 'Close',
        'deck.pause': 'Pause', 'deck.play': 'Play', 'deck.close': 'Close', 'deck.chats': 'Chats', 'deck.saved': 'Saved: {path}', 'deck.back': 'Back to the main recap',
        'settings.title': 'Settings', 'settings.year': 'Year', 'settings.stopWords': 'Stop words', 'settings.stopHint': 'Comma or space separated. Excluded from word statistics.', 'settings.save': 'Save', 'settings.reset': 'Reset to defaults',
        'settings.clearCache': 'Delete downloaded messages', 'settings.cacheCleared': 'Cache deleted', 'settings.language': 'Language',

        'err.generic': 'Something went wrong ({code})', 'err.FLOOD': 'Too many attempts. Try again in {time}.', 'err.NO_CREDENTIALS': 'Enter your API key first.', 'err.BAD_CREDENTIALS': 'api_id must be a number and api_hash a 32-character string.',
        'err.API_ID_INVALID': 'Telegram rejected this api_id / api_hash pair.', 'err.PHONE_NUMBER_INVALID': 'This phone number looks wrong.', 'err.PHONE_CODE_INVALID': 'Wrong code.', 'err.PHONE_CODE_EXPIRED': 'The code has expired. Request a new one.',
        'err.PHONE_CODE_EMPTY': 'Enter the code.', 'err.PASSWORD_HASH_INVALID': 'Wrong password.', 'err.PASSWORD_EMPTY': 'Enter the password.', 'err.PHONE_NUMBER_UNOCCUPIED': 'There is no Telegram account with this number.',
        'err.PHONE_NUMBER_BANNED': 'This number is banned by Telegram.', 'err.EXPORT_NOT_FOUND': 'result.json was not found in that folder.', 'err.EXPORT_INVALID': 'That file is not a Telegram Desktop JSON export.',
        'err.NO_MESSAGES_IN_YEAR': 'There are no messages for the selected year.', 'err.CANCELLED': 'Stopped.', 'err.CHAT_NOT_CACHED': 'This chat was not downloaded.', 'err.CHAT_EMPTY': 'This chat has no messages in the selected year.',
        'err.AUTH_KEY_UNREGISTERED': 'The session has expired. Sign in again.', 'err.SESSION_REVOKED': 'The session was terminated from another device. Sign in again.', 'err.NOT_AUTHORIZED': 'Sign in first.',
        'err.NOTHING_SELECTED': 'Select at least one chat.', 'err.NO_SLIDES': 'No slides were captured.', 'err.UPLOAD_FAILED': 'Could not upload the slides.', 'err.SHARE_TARGET_UNKNOWN': 'Pick a contact first.',
        'mood.days.kicker': 'Days of the year', 'mood.days.title': 'Your brightest and your darkest day', 'mood.days.happy': 'happiest day', 'mood.days.sad': 'saddest day', 'mood.days.sub': 'mood index {index} · {n} of your messages', 'mood.days.partial': 'The analysis was stopped early, so single days are not compared.',
        'mood.eta': '≈ {min} min left', 'mood.note.all': 'Estimated by on-device AI models from all {n} messages you wrote (forwards are not read). Nothing was uploaded.',
        'mood.kicker': 'Mood of the year', 'mood.unit': 'out of 100 · mood index', 'mood.lead': '{pos}% of your messages sound positive, {neg}% negative',
        'mood.t.sunny': 'A sunny year', 'mood.t.bright': 'Mostly bright', 'mood.t.mixed': 'A year of ups and downs', 'mood.t.tense': 'A tense year', 'mood.t.heavy': 'A heavy year',
        'mood.pos': 'positive', 'mood.neu': 'neutral', 'mood.neg': 'negative', 'mood.best': 'brightest month', 'mood.worst': 'toughest month', 'mood.bestPart': 'your best time of day',
        'mood.part0': 'Night', 'mood.part1': 'Morning', 'mood.part2': 'Daytime', 'mood.part3': 'Evening', 'mood.note': 'Estimated by on-device AI models from a sample of {n} messages. Nothing was uploaded.',
        'mood.emotions.kicker': 'Emotions', 'mood.emotions.title': 'What you felt out loud', 'mood.emotions.none': 'Most of your messages are calm and to the point.',
        'mood.topics.kicker': 'Topics', 'mood.topics.title': 'What you talked about', 'mood.warm.kicker': 'Atmosphere', 'mood.warm.title': 'Your warmest chats', 'mood.warm.sub': 'mood index {index}', 'mood.warm.tense': 'Most tense: {name} · {index}',
        'mood.warmest': 'Your warmest message, to {name}', 'mood.chat.kicker': 'Mood of this chat', 'mood.chat.you': 'your mood index', 'mood.chat.them': 'mood index · {name}', 'mood.chat.title.you': 'You bring the sunshine here', 'mood.chat.title.them': '{name} brings the sunshine here', 'mood.chat.title.even': 'You are on the same wavelength',
        'emo.joy': 'Joy', 'emo.love': 'Tenderness', 'emo.gratitude': 'Gratitude', 'emo.humor': 'Humor', 'emo.pride': 'Pride & support', 'emo.surprise': 'Surprise', 'emo.anger': 'Irritation', 'emo.sadness': 'Sadness', 'emo.anxiety': 'Anxiety', 'emo.tired': 'Tiredness', 'emo.apology': 'Apologies',
        'topic.work': 'Work', 'topic.study': 'Studies', 'topic.food': 'Food', 'topic.travel': 'Travel', 'topic.money': 'Money', 'topic.health': 'Health', 'topic.family': 'Family', 'topic.romance': 'Relationships', 'topic.fun': 'Movies, music & games', 'topic.plans': 'Plans & meetups', 'topic.tech': 'Tech', 'topic.sport': 'Sport', 'topic.home': 'Home', 'topic.news': 'News & politics',
        'mood.toggle': 'Mood analysis (on-device AI models: ~850 MB downloaded once, can take a long time)', 'progress.mood.title': 'Reading the mood', 'progress.mood.load': 'Loading models…', 'progress.mood.download': 'Downloading models · {loaded} of {total} MB',
        'progress.mood.analyze': 'Models are reading messages · {done} of {total}', 'progress.mood.skip': 'Skip mood analysis', 'mood.error': 'Mood analysis was skipped: {code}',
        'share.button': 'Share', 'share.title': 'Share this recap', 'share.sub': 'Pick who gets the slides. Nothing is sent until you press “Send”.', 'share.search': 'Search contacts',
        'share.saved': 'Saved Messages', 'share.slides': '{n} slides', 'share.to': 'To: {name}', 'share.send': 'Send', 'share.modeRich': 'Slideshow', 'share.modeAlbum': 'Album',
        'share.richHint': 'Premium: one message with text and a swipeable slideshow.', 'share.albumHint': 'Slides are sent as photo albums with a caption.',
        'share.note': 'The slides show the names of the people you talk to.', 'share.capturing': 'Rendering slides…', 'share.sending': 'Sending… {done} / {total}',
        'share.done': 'Sent to {name}', 'share.doneFallback': 'Slideshow was refused by Telegram ({code}). Sent to {name} as an album instead.', 'share.footer': 'Made with Chat Recap',
        'share.lineAccount': '**{sent}** messages sent · **{people}** people · **{days}** active days', 'share.lineChat': '**{total}** messages · **{days}** active days',
    };

    const ru = {
        'u.h': 'ч', 'u.min': 'мин', 'u.sec': 'с',
        'p.hours': ['час', 'часа', 'часов'], 'p.minutes': ['минута', 'минуты', 'минут'], 'p.seconds': ['секунда', 'секунды', 'секунд'],
        'p.messages': ['сообщение', 'сообщения', 'сообщений'], 'p.chats': ['чат', 'чата', 'чатов'], 'p.people': ['человек', 'человека', 'человек'],
        'm.photo': ['фото', 'фото', 'фото'], 'm.video': ['видео', 'видео', 'видео'], 'm.voice': ['голосовое', 'голосовых', 'голосовых'],
        'm.round': ['кружок', 'кружка', 'кружков'], 'm.sticker': ['стикер', 'стикера', 'стикеров'], 'm.gif': ['гифка', 'гифки', 'гифок'],
        'm.file': ['файл', 'файла', 'файлов'], 'm.link': ['ссылка', 'ссылки', 'ссылок'],
        you: 'Вы', unknown: 'Неизвестный', with: 'с {name}', openChatRecap: 'Открыть рекап этого чата', savePng: 'Сохранить PNG', loading: 'Загрузка…',

        'type.user': 'Личный чат', 'type.bot': 'Бот', 'type.saved': 'Избранное', 'type.group': 'Группа', 'type.supergroup': 'Супергруппа', 'type.channel': 'Канал',

        'intro.title': 'Ваш год в Telegram', 'intro.hint': 'Кликните или нажмите →, чтобы продолжить',
        'volume.kicker': 'Вы написали', 'volume.lead': 'Примерно {perDay} в день, на {chats}', 'volume.fwd': 'ещё переслано', 'volume.fwdShare': '{pct}% всего отправленного', 'chat.volume.fwd': 'из них пересланных', 'chat.volume.fwdWho': 'вы {mine} · собеседники {theirs}', 'chat.split.fwd': 'Только написанные сообщения, пересылки не считаются', 'volume.received': 'сообщений получено',
        'volume.words': 'слов напечатано', 'volume.pages': 'книга на {pages} страниц', 'volume.people': 'собеседников',
        'cal.kicker': 'Ваш календарь', 'cal.title': 'Вы писали в {active} из {total} дней', 'cal.streak': 'дней подряд', 'cal.busiest': 'самый жаркий день · {count} сообщений',
        'cal.busiestWith': 'в основном с {name}', 'cal.month': 'самый активный месяц',
        'people.kicker': 'Ваши люди', 'people.title': 'С кем вы общались больше всего', 'people.split': '{mine}% написали вы', 'people.note': 'Кликните по имени, чтобы открыть отдельный рекап чата',
        'bestie.kicker': 'Человек года', 'bestie.days': '{days} дней на связи', 'bestie.init': 'разговоров начали вы', 'bestie.initYou': 'обычно первым пишете вы',
        'bestie.initThem': 'обычно первым пишет {name}', 'bestie.reply': 'ваше обычное время ответа', 'bestie.replyThem': '{name} отвечает за {time}', 'bestie.streak': 'дней подряд', 'bestie.calls': 'в звонках',
        'months.kicker': 'Месяц за месяцем', 'months.title': 'Кто был главным в каждом месяце',
        'time.kicker': 'Ваш пиковый час', 'time.peak': 'а самый разговорчивый день — {day}', 'time.night': '{pct}% сообщений отправлено ночью · {count} между полуночью и 5 утра',
        'media.kicker': 'Не только текст', 'media.title': 'Чем вы делились',
        'voice.kicker': 'Вслух', 'voice.lead': 'голосовых, кружков и звонков', 'voice.voice': 'голосовые · {n}', 'voice.round': 'кружки · {n}', 'voice.calls': 'звонки · {n}', 'voice.longest': 'самый долгий звонок',
        'words.kicker': 'Ваш словарь', 'words.title': 'Слово года: {word}', 'words.note': '{unique} разных слов · среднее сообщение — {avg} символов',
        'emoji.kicker': 'Эмоции', 'emoji.title': 'Ваши эмодзи года', 'emoji.given': 'Реакции, которые ставили вы', 'emoji.received': 'Реакции, которые ставили вам', 'emoji.stickers': 'Любимые стикеры',
        'groups.kicker': 'Групповые чаты', 'groups.title': 'Где вас было больше всего', 'groups.share': '{pct}% чата — это вы', 'groups.mineOnly': 'ваши сообщения',
        'vibe.kicker': 'Ваш стиль', 'vibe.title': 'Как вы пишете', 'vibe.laughs': 'раз посмеялись', 'vibe.questions': 'вопросов задано', 'vibe.swears': 'крепких слов',
        'vibe.shouts': 'СООБЩЕНИЙ КАПСОМ', 'vibe.edited': 'сообщений исправлено', 'vibe.fwd': 'пересылок', 'vibe.fwdFrom': 'чаще всего от {name}', 'vibe.longest': 'Самое длинное сообщение: {len} символов, в чате {name}',
        'reply.kicker': 'Скорость ответа', 'reply.lead': '— столько обычно ждут вашего ответа', 'reply.fastestThem': 'отвечает вам быстрее всех', 'reply.fastestMe': 'получает ваши самые быстрые ответы', 'reply.slowestMe': 'ждёт дольше всех',
        'persona.kicker': 'Ваш типаж в Telegram', 'persona.night': 'ночных сообщений', 'persona.avgLen': 'символов в сообщении', 'persona.peak': 'пиковый час',
        'persona.nightOwl.title': 'Ночная сова', 'persona.nightOwl.desc': 'Лучшие разговоры начинаются, когда все остальные уже спят.',
        'persona.earlyBird.title': 'Жаворонок', 'persona.earlyBird.desc': 'Пока другие тянутся за кофе, вы уже всем ответили.',
        'persona.voiceLover.title': 'Ведущий подкаста', 'persona.voiceLover.desc': 'Зачем печатать, если можно сказать? Ваши чаты скорее слушают, чем читают.',
        'persona.stickerMaster.title': 'Мастер стикеров', 'persona.stickerMaster.desc': 'Стикер стоит тысячи слов, и у вас есть пак на любой случай.',
        'persona.novelist.title': 'Писатель', 'persona.novelist.desc': 'Короткие ответы — не ваш жанр. Каждое сообщение — маленькое эссе.',
        'persona.sprinter.title': 'Пулемёт', 'persona.sprinter.desc': 'Одна мысль. Пять сообщений. Отправлено раньше, чем кто-то успел ответить.',
        'persona.socialButterfly.title': 'Душа компании', 'persona.socialButterfly.desc': 'Ваш список контактов — небольшой город, и вы со всеми на «ты».',
        'persona.soulmate.title': 'Однолюб', 'persona.soulmate.desc': 'Половина всего, что вы написали за год, ушла одному человеку.',
        'persona.photographer.title': 'Фотограф', 'persona.photographer.desc': 'Вы не описываете. Вы показываете.',
        'persona.balanced.title': 'Гармония', 'persona.balanced.desc': 'Всего понемногу и в разумное время. Подозрительно сбалансированно.',
        'finale.activeDays': 'активных дней', 'finale.streak': 'дней подряд', 'finale.talk': 'голосом', 'finale.emoji': 'эмодзи года', 'finale.media': 'фото и видео',
        'finale.title': 'Таким был ваш {year}', 'finale.lead': 'У каждого топ-чата — своя история. Откройте любой:', 'finale.allChats': 'Все чаты', 'finale.partial': 'Загрузка была остановлена раньше времени: рекап построен по части чатов.',
        'finale.failed': 'Не удалось прочитать чатов: {n} ({names})',

        'chat.intro': 'Рекап чата · {year}', 'chat.mineOnly': 'Для этого чата загружены только ваши сообщения', 'chat.volume.kicker': 'Вместе вы написали', 'chat.volume.lead': 'Примерно {perDay} в день · {active} активных дней',
        'chat.first': 'первое сообщение года', 'chat.avgLen': 'средняя длина · {name}', 'chat.split.kicker': 'Кто пишет больше', 'chat.split.title': 'Баланс сил',
        'chat.cal.title': 'Чат жил {active} из {total} дней', 'chat.cal.weekday': 'любимый день недели', 'chat.time.kicker': 'Пиковый час чата', 'chat.media.title': 'Чем здесь делились',
        'chat.voice.lead': 'голосовых, кружков и звонков в этом чате', 'chat.words.title': 'Слово этого чата: {word}', 'chat.emoji.title': 'Эмодзи этого чата', 'chat.emoji.reactions': 'Реакции',
        'chat.reply.youFaster': 'Вы отвечаете быстрее', 'chat.reply.themFaster': '{name} отвечает быстрее', 'chat.reply.you': 'ваш обычный ответ', 'chat.reply.them': 'обычный ответ · {name}', 'chat.reply.init': 'кто писал первым: вы и собеседник',
        'chat.vibe.title': 'Манера общения', 'chat.vibe.mostReacted': 'Сообщение с наибольшим числом реакций · {n}', 'chat.finale.title': 'Вот и весь чат', 'chat.finale.back': '← Назад',

        'app.tagline': 'Статистика по всем чатам и отдельный рекап для каждого топ-чата — прямо из вашего аккаунта.', 'app.privacy': 'Всё считается на этом компьютере. Сообщения никуда не отправляются.',
        'app.keychain': 'Сессия хранится в системном хранилище ключей.', 'app.noKeychain': 'Системное хранилище ключей не найдено: файл сессии лежит в папке приложения без шифрования.',
        'setup.title': 'Подключение к Telegram', 'setup.text': 'Telegram требует, чтобы у каждого приложения был свой API-ключ. Это минута: войдите на my.telegram.org, откройте «API development tools», создайте приложение и вставьте сюда api_id и api_hash.',
        'setup.open': 'Открыть my.telegram.org', 'setup.apiId': 'api_id', 'setup.apiHash': 'api_hash', 'setup.save': 'Продолжить',
        'login.title': 'Вход', 'login.qr': 'QR-код', 'login.phone': 'Номер телефона', 'login.qrHint': 'В телефоне: Настройки → Устройства → Подключить устройство, затем отсканируйте код.',
        'login.qrWait': 'Генерируем QR-код…', 'login.phoneLabel': 'Номер телефона с кодом страны', 'login.sendCode': 'Отправить код', 'login.codeLabel': 'Код для входа',
        'login.codeHintApp': 'Код отправлен в приложение Telegram.', 'login.codeHintSms': 'Код отправлен по SMS.', 'login.signIn': 'Войти', 'login.passwordLabel': 'Облачный пароль (двухэтапная проверка)',
        'login.passwordHint': 'Подсказка: {hint}', 'login.back': '← Назад', 'login.changeKeys': 'Сменить API-ключ',
        'alt.or': 'или без входа', 'alt.import': 'Открыть экспорт из Telegram Desktop', 'alt.demo': 'Посмотреть демо',
        'picker.title': 'Что войдёт в ваш {year}', 'picker.sub': 'Выбраны все чаты, где была активность в этом году. Личные чаты и небольшие группы — полностью, большие — только ваши сообщения.',
        'picker.search': 'Поиск по чатам', 'picker.filter.all': 'Все', 'picker.filter.people': 'Люди', 'picker.filter.groups': 'Группы', 'picker.filter.other': 'Каналы и боты',
        'picker.scope.full': 'Весь', 'picker.scope.mine': 'Только мои', 'picker.scope.skip': 'Пропустить', 'picker.preset.recommended': 'Рекомендуемое', 'picker.preset.people': 'Только люди', 'picker.preset.none': 'Снять всё',
        'picker.selected': 'Выбрано: {n}', 'picker.build': 'Собрать рекап', 'picker.hidden': 'Скрыто чатов без активности в {year}: {n}', 'picker.empty': 'Ничего не найдено', 'picker.logout': 'Выйти',
        'picker.loading': 'Загружаем список чатов…', 'picker.members': 'участников: {n}', 'picker.last': 'последнее сообщение {date}',
        'progress.step1': 'Загрузка чатов', 'progress.step2': 'Анализ настроения', 'progress.step3': 'Рекап', 'progress.elapsed': 'Прошло',
        'progress.title': 'Загружаем ваши чаты', 'progress.chat': 'Чат {i} из {total}', 'progress.messages': 'сообщений: {n}', 'progress.wait': 'Telegram попросил притормозить. Продолжим через {time}…',
        'progress.stop': 'Остановить и показать, что есть', 'progress.tip': 'Это может занять время. Загруженные чаты кэшируются: в следующий раз докачается только новое.',
        'hub.title': 'Все чаты', 'hub.sub': 'Выберите чат, чтобы открыть его отдельный рекап', 'hub.search': 'Поиск', 'hub.close': 'Закрыть',
        'deck.pause': 'Пауза', 'deck.play': 'Играть', 'deck.close': 'Закрыть', 'deck.chats': 'Чаты', 'deck.saved': 'Сохранено: {path}', 'deck.back': 'К общему рекапу',
        'settings.title': 'Настройки', 'settings.year': 'Год', 'settings.stopWords': 'Стоп-слова', 'settings.stopHint': 'Через запятую или пробел. Не попадают в статистику слов.', 'settings.save': 'Сохранить', 'settings.reset': 'Сбросить',
        'settings.clearCache': 'Удалить загруженные сообщения', 'settings.cacheCleared': 'Кэш удалён', 'settings.language': 'Язык',

        'err.generic': 'Что-то пошло не так ({code})', 'err.FLOOD': 'Слишком много попыток. Повторите через {time}.', 'err.NO_CREDENTIALS': 'Сначала укажите API-ключ.', 'err.BAD_CREDENTIALS': 'api_id — это число, api_hash — строка из 32 символов.',
        'err.API_ID_INVALID': 'Telegram не принял эту пару api_id / api_hash.', 'err.PHONE_NUMBER_INVALID': 'Номер телефона выглядит неверно.', 'err.PHONE_CODE_INVALID': 'Неверный код.', 'err.PHONE_CODE_EXPIRED': 'Код устарел. Запросите новый.',
        'err.PHONE_CODE_EMPTY': 'Введите код.', 'err.PASSWORD_HASH_INVALID': 'Неверный пароль.', 'err.PASSWORD_EMPTY': 'Введите пароль.', 'err.PHONE_NUMBER_UNOCCUPIED': 'Аккаунта Telegram с таким номером нет.',
        'err.PHONE_NUMBER_BANNED': 'Этот номер заблокирован в Telegram.', 'err.EXPORT_NOT_FOUND': 'В этой папке нет result.json.', 'err.EXPORT_INVALID': 'Это не JSON-экспорт Telegram Desktop.',
        'err.NO_MESSAGES_IN_YEAR': 'За выбранный год сообщений нет.', 'err.CANCELLED': 'Остановлено.', 'err.CHAT_NOT_CACHED': 'Этот чат не был загружен.', 'err.CHAT_EMPTY': 'В этом чате нет сообщений за выбранный год.',
        'err.AUTH_KEY_UNREGISTERED': 'Сессия устарела. Войдите заново.', 'err.SESSION_REVOKED': 'Сессия завершена с другого устройства. Войдите заново.', 'err.NOT_AUTHORIZED': 'Сначала войдите.',
        'err.NOTHING_SELECTED': 'Выберите хотя бы один чат.', 'err.NO_SLIDES': 'Не удалось снять слайды.', 'err.UPLOAD_FAILED': 'Не удалось загрузить слайды.', 'err.SHARE_TARGET_UNKNOWN': 'Сначала выберите контакт.',
        'mood.days.kicker': 'Дни года', 'mood.days.title': 'Самый весёлый и самый грустный день', 'mood.days.happy': 'самый весёлый день', 'mood.days.sad': 'самый грустный день', 'mood.days.sub': 'индекс настроения {index} · {n} ваших сообщений', 'mood.days.partial': 'Анализ был остановлен раньше времени, поэтому отдельные дни не сравниваются.',
        'mood.eta': '≈ {min} мин осталось', 'mood.note.all': 'Оценка локальных ИИ-моделей по всем {n} написанным вами сообщениям (пересланные не читаются). Ничего никуда не отправлялось.',
        'mood.kicker': 'Настроение года', 'mood.unit': 'из 100 · индекс настроения', 'mood.lead': '{pos}% ваших сообщений звучат позитивно, {neg}% — негативно',
        'mood.t.sunny': 'Солнечный год', 'mood.t.bright': 'Скорее светлый год', 'mood.t.mixed': 'Год на качелях', 'mood.t.tense': 'Год на нервах', 'mood.t.heavy': 'Тяжёлый год',
        'mood.pos': 'позитив', 'mood.neu': 'нейтрально', 'mood.neg': 'негатив', 'mood.best': 'самый светлый месяц', 'mood.worst': 'самый тяжёлый месяц', 'mood.bestPart': 'ваше лучшее время суток',
        'mood.part0': 'Ночь', 'mood.part1': 'Утро', 'mood.part2': 'День', 'mood.part3': 'Вечер', 'mood.note': 'Оценка локальных ИИ-моделей по выборке из {n} сообщений. Ничего никуда не отправлялось.',
        'mood.emotions.kicker': 'Эмоции', 'mood.emotions.title': 'Что вы чувствовали вслух', 'mood.emotions.none': 'Большинство ваших сообщений спокойные и по делу.',
        'mood.topics.kicker': 'Темы', 'mood.topics.title': 'О чём вы говорили', 'mood.warm.kicker': 'Атмосфера', 'mood.warm.title': 'Ваши самые тёплые чаты', 'mood.warm.sub': 'индекс настроения {index}', 'mood.warm.tense': 'Самый напряжённый: {name} · {index}',
        'mood.warmest': 'Ваше самое тёплое сообщение, в чате {name}', 'mood.chat.kicker': 'Настроение чата', 'mood.chat.you': 'ваш индекс настроения', 'mood.chat.them': 'индекс настроения · {name}', 'mood.chat.title.you': 'Солнце в этом чате — вы', 'mood.chat.title.them': 'Солнце в этом чате — {name}', 'mood.chat.title.even': 'Вы на одной волне',
        'emo.joy': 'Радость', 'emo.love': 'Нежность', 'emo.gratitude': 'Благодарность', 'emo.humor': 'Юмор', 'emo.pride': 'Гордость и поддержка', 'emo.surprise': 'Удивление', 'emo.anger': 'Раздражение', 'emo.sadness': 'Грусть', 'emo.anxiety': 'Тревога', 'emo.tired': 'Усталость', 'emo.apology': 'Извинения',
        'topic.work': 'Работа', 'topic.study': 'Учёба', 'topic.food': 'Еда', 'topic.travel': 'Путешествия', 'topic.money': 'Деньги', 'topic.health': 'Здоровье', 'topic.family': 'Семья', 'topic.romance': 'Отношения', 'topic.fun': 'Кино, музыка, игры', 'topic.plans': 'Планы и встречи', 'topic.tech': 'Технологии', 'topic.sport': 'Спорт', 'topic.home': 'Дом и быт', 'topic.news': 'Новости и политика',
        'mood.toggle': 'Анализ настроения (локальные ИИ-модели: ~850 МБ скачаются один раз, считает долго, но точно)', 'progress.mood.title': 'Считываем настроение', 'progress.mood.load': 'Загружаем модели…', 'progress.mood.download': 'Скачиваем модели · {loaded} из {total} МБ',
        'progress.mood.analyze': 'Модели читают сообщения · {done} из {total}', 'progress.mood.skip': 'Пропустить анализ настроения', 'mood.error': 'Анализ настроения пропущен: {code}',
        'share.button': 'Поделиться', 'share.title': 'Поделиться рекапом', 'share.sub': 'Выберите, кому отправить слайды. Ничего не уйдёт, пока вы не нажмёте «Отправить».', 'share.search': 'Поиск по контактам',
        'share.saved': 'Избранное', 'share.slides': 'слайдов: {n}', 'share.to': 'Кому: {name}', 'share.send': 'Отправить', 'share.modeRich': 'Слайд-шоу', 'share.modeAlbum': 'Альбом',
        'share.richHint': 'Premium: одно сообщение с текстом и прокруткой слайдов.', 'share.albumHint': 'Слайды уйдут фотоальбомами с подписью.',
        'share.note': 'На слайдах видны имена ваших собеседников.', 'share.capturing': 'Готовим слайды…', 'share.sending': 'Отправляем… {done} / {total}',
        'share.done': 'Отправлено: {name}', 'share.doneFallback': 'Telegram не принял слайд-шоу ({code}). Отправлено альбомом: {name}.', 'share.footer': 'Сделано в Chat Recap',
        'share.lineAccount': '**{sent}** сообщений отправлено · собеседников: **{people}** · активных дней: **{days}**', 'share.lineChat': 'сообщений: **{total}** · активных дней: **{days}**',
    };

    const dict = { en, ru };
    const saved = localStorage.getItem('lang');
    const I18N = {
        lang: dict[saved] ? saved : (navigator.language || '').startsWith('ru') ? 'ru' : 'en',
        setLang(lang) {
            if (!dict[lang]) return;
            I18N.lang = lang;
            localStorage.setItem('lang', lang);
            document.documentElement.lang = lang;
        },
        has: (key) => dict[I18N.lang][key] !== undefined || en[key] !== undefined,
        t(key, vars) {
            let s = dict[I18N.lang][key];
            if (s === undefined) s = en[key];
            if (s === undefined) return key;
            if (Array.isArray(s)) s = s[s.length - 1];
            return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
        },
        plural(n, key) {
            const forms = dict[I18N.lang][key] || en[key];
            if (!Array.isArray(forms)) return forms || key;
            n = Math.abs(Math.round(n));
            if (I18N.lang === 'ru') {
                const m10 = n % 10;
                const m100 = n % 100;
                if (m10 === 1 && m100 !== 11) return forms[0];
                if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
                return forms[2];
            }
            return n === 1 ? forms[0] : forms[1];
        },
    };
    document.documentElement.lang = I18N.lang;
    window.I18N = I18N;
})();
