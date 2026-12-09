Chat Recap 2 is a full rewrite: instead of importing an exported chat, the app signs in to Telegram and builds the recap of your year from the account itself.

**What is new**

- Sign in with a QR code or phone number (2FA supported); only the selected year is downloaded, and it is cached on disk
- Account-wide recap plus a separate recap for every top chat
- Written and forwarded messages are counted apart
- Share the slides with a contact: as a scrollable slideshow (Telegram rich message) or as an album
- Optional mood analysis with on-device AI models: mood index, the happiest and the saddest day, emotions, topics, the warmest chats
- English and Russian, PNG export, demo mode, Telegram Desktop export import still works

**Download**

- Windows: `Chat-Recap-…-win-x64.exe` (installer) or the `.zip` (unpack and run `Chat Recap.exe`)
- Linux: `Chat-Recap-…-linux-x86_64.AppImage`

**Good to know**

- You need your own Telegram API key (api_id / api_hash) from my.telegram.org; the app explains how
- The builds are not code-signed, so Windows SmartScreen will warn on first launch ("More info" → "Run anyway")
- Mood analysis is off by default; it downloads about 850 MB of models once and can take an hour or more on a busy year
- Everything stays on your computer: messages are never uploaded anywhere
