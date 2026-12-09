# Chat Recap

Your year in Telegram as a stories-style recap, built straight from your account. No manual export:
the app signs in through MTProto, reads the year's history of your chats, and computes everything locally.

## What you get

- **Account recap** across all chats: messages sent and received, activity calendar and streaks, top people,
  "person of the year", who owned each month, peak hours, media, voice and call time, vocabulary, emoji and
  reactions, group chats, reply speed, a persona, and a summary card.
- **A separate recap for every chat**: balance between participants, calendar, hours, words per person,
  reply times and who texts first. Open one from the top lists, the finale, or the "Chats" list.
- **Share with a contact**: pick a person and send them the slides. With Telegram Premium the slides go as a
  single Rich Message with a swipeable slideshow; otherwise as photo albums with a caption.
- Save any slide as PNG. English and Russian UI.

## Getting started

```bash
npm install
npm start
```

1. Telegram requires every third-party app to use its own API key. Sign in at <https://my.telegram.org/apps>,
   create an app and paste `api_id` and `api_hash` on the first screen
   (or set `TG_API_ID` / `TG_API_HASH` in the environment).
2. Sign in with a QR code (Settings → Devices → Link Desktop Device) or with your phone number.
   Two-step verification passwords are supported.
3. Review the chat list. By default every chat with activity in the selected year is included:
   private chats and small groups in full, large groups with your own messages only, channels skipped.
4. Press **Build my recap**.

Without signing in you can open a Telegram Desktop JSON export (single chat or full account) or the built-in demo.

## Privacy

- Messages are downloaded to this computer only and are never uploaded anywhere. There is no server.
- The session and `api_hash` are stored through the OS keychain (Electron `safeStorage`). If no keychain is
  available (some Linux setups), they are stored unencrypted in the app's data folder with `0600` permissions,
  and the welcome screen says so.
- Downloaded messages are cached (gzip) in the app's data folder so the next run only fetches what is new.
  "Settings → Delete downloaded messages" removes the cache; "Log out" terminates the session on Telegram's
  side and removes the cache for that account.
- Nothing is sent to anyone unless you press "Send" in the share dialog. Shared slides never include quoted
  message text.

## Development

```bash
npm run dev      # with DevTools
npm test         # offline tests: analyzer, sync/resume logic, store, import, share request layout
npm run shots    # renders every slide on demo data into ./shots
npm run build:win | build:linux | build:mac
```

```
main.js                  Electron main process, IPC
preload.js               whitelisted IPC bridge
src/analyze.js           statistics engine (pure, no Electron/Telegram imports)
src/telegram/client.js   MTProto session and login (GramJS)
src/telegram/sync.js     dialog list, incremental and resumable history download
src/telegram/share.js    sending slides (albums, Rich Message slideshow)
src/importExport.js      Telegram Desktop JSON export adapter
src/demo.js              synthetic demo account
renderer/                UI: screens, slide decks, styles, i18n
```

Notes for contributors:

- The Rich Message request is serialized by hand in `src/telegram/share.js`, because GramJS ships an older API
  layer. The constructor ids come from Telegram Desktop's `api.tl` (layer 237).

## License

MIT

## Mood analysis (optional, off by default)

Tick **Mood analysis** in the chat picker or in Settings to add mood slides: mood index of the year and by
month, the happiest and the saddest day, emotions, topics, the warmest chats, and a mood slide in every chat recap.

- Two models run **on your machine** (ONNX via `@huggingface/transformers`): `twitter-xlm-roberta-base-sentiment`
  for positive / neutral / negative, and `multilingual-e5-large` for emotions and topics (similarity to anchor
  phrases in `src/mood/labels.js`). Messages never leave the computer; the only network access is the one-time
  model download from Hugging Face (~850 MB, stored in the app data folder).
- Every message **you wrote** is read. Forwarded messages are never read: they are someone else's words. In the
  top private chats a random sample of the other side is read as well, for the per-chat slide.
- Messages sent within two minutes of each other are read as one utterance.
- It is slow on purpose (accuracy first): roughly 0.15 s per distinct text on a laptop CPU, so a busy year can
  take an hour or more. Scores are cached, a rebuild only reads new messages. "Skip" stops early: the mood slides are then built from the random part already read, without the
  happiest / saddest day (single days cannot be compared on partial data).
- These are estimates by small models: sarcasm and in-jokes are often misread.

## Written vs forwarded

Forwards count as sent messages, but never as your words, media, emoji or mood. The recap shows both numbers
(written / forwarded), and "who talks more" compares written messages only.

Emoji are drawn with bundled [Twemoji](https://github.com/jdecked/twemoji) pictures (graphics CC-BY 4.0), so they look the same everywhere and do not need an emoji font.

## Music

The recap plays a soundtrack that is synthesised on the fly with Web Audio (`renderer/music.js`): there are no audio files and nothing to license. The arrangement follows the slides: a quiet opening, a softer minor loop on the mood slides, the full groove for the finale. The "♪ Music" button in the deck (or the `M` key) mutes it; the choice is remembered.

## Calls recap

One-to-one Telegram calls get their own deck (the "Calls" slide in the main recap, or the first card in "Chats"): total time, who you talked to and for how long, the longest calls, usual hours and weekdays, month by month, who calls whom and missed calls. Each private chat recap has a calls slide too. Group calls are not included.
