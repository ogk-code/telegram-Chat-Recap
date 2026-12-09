// "Share with a contact": sends rendered slides from the user's own account.
//
// Two delivery modes:
//   album  - works for everyone: photo albums (10 per album) with a formatted caption.
//   rich   - Telegram Premium: one Rich Message whose markdown contains a <tg-slideshow> block,
//            so the recipient swipes through the slides inside a single message.
//
// GramJS ships an older API layer that has no rich-message constructors, so the rich request is
// serialized by hand from the current schema (Telegram Desktop api.tl, layer 237):
//
//   messages.sendMessage#fef48f62 flags:# ... peer:InputPeer reply_to:flags.0?InputReplyTo message:string
//       random_id:long ... rich_message:flags.23?InputRichMessage = Updates;
//   inputRichMessageMarkdown#4b572c flags:# rtl:flags.0?true noautolink:flags.1?true markdown:string
//       files:flags.2?Vector<InputRichFile> = InputRichMessage;
//   inputRichFilePhoto#9b00622b id:string photo:InputPhoto = InputRichFile;

const bigInt = require('big-integer');
const { Api } = require('telegram');
const { CustomFile } = require('telegram/client/uploads');
const { serializeBytes } = require('telegram/tl/generationHelpers');
const { generateRandomBytes } = require('telegram/Helpers');
const { displayName } = require('./normalize');
const { errorCode } = require('./client');

const ALBUM_SIZE = 10;
const RICH_MEDIA_LIMIT = 50;
const VECTOR_ID = 0x1cb5c415;

function u32(value) {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(value >>> 0, 0);
    return b;
}

function vector(items) {
    return Buffer.concat([u32(VECTOR_ID), u32(items.length), ...items]);
}

/** messages.sendMessage carrying an inputRichMessageMarkdown. Shaped like a GramJS request. */
class SendRichMarkdown {
    constructor({ peer, markdown, files }) {
        this.CONSTRUCTOR_ID = 0xfef48f62;
        this.className = 'messages.SendMessage';
        this.classType = 'request';
        this.peer = peer;
        this.markdown = markdown;
        this.files = files; // [{ id, photo: Api.InputPhoto }]
        this.randomId = generateRandomBytes(8);
    }

    async resolve() {
        /* peer is already an InputPeer */
    }

    getBytes() {
        const files = this.files.map((f) => Buffer.concat([u32(0x9b00622b), serializeBytes(f.id), f.photo.getBytes()]));
        const rich = Buffer.concat([
            u32(0x004b572c),
            u32(files.length ? 1 << 2 : 0),
            serializeBytes(this.markdown),
            ...(files.length ? [vector(files)] : []),
        ]);
        return Buffer.concat([
            u32(this.CONSTRUCTOR_ID),
            u32(1 << 23), // only rich_message is set
            this.peer.getBytes(),
            serializeBytes(''), // message: the content lives in rich_message
            this.randomId,
            rich,
        ]);
    }

    readResult(reader) {
        // Reaching this point means Telegram accepted the message (a refusal arrives as rpc_error and never
        // gets here). The reply describes the new message with constructors newer than GramJS knows, so it
        // often cannot be parsed. That must not turn a delivered message into an error.
        try {
            return reader.tgReadObject();
        } catch {
            return { className: 'RichMessageSent' };
        }
    }
}

/** People the recap can be sent to: Saved Messages first, then contacts and private chats. */
async function listTargets(client, me, dialogCache) {
    const entities = new Map();
    const list = [];
    const add = (id, entity, info) => {
        if (entities.has(id)) return;
        entities.set(id, entity);
        list.push({ id, ...info });
    };

    add(String(me.id), 'me', { name: 'Saved Messages', username: null, kind: 'saved' });

    if (dialogCache) {
        for (const d of dialogCache.list) {
            if (d.type !== 'user') continue;
            const entry = dialogCache.inputs.get(d.id);
            if (entry) add(d.id, entry.input, { name: d.title, username: (entry.entity && entry.entity.username) || null, kind: 'chat' });
        }
    }
    try {
        const res = await client.invoke(new Api.contacts.GetContacts({ hash: bigInt.zero }));
        for (const u of res.users || []) {
            if (u.className !== 'User' || u.deleted || u.bot || u.self) continue;
            add(String(u.id), u, { name: displayName(u) || 'Unknown', username: u.username || null, kind: 'contact' });
        }
    } catch {
        /* contacts are optional: private chats are already listed */
    }
    return { list, entities };
}

function uploadable(buffer, index) {
    return new CustomFile(`recap-${String(index + 1).padStart(2, '0')}.jpg`, buffer.length, '', buffer);
}

async function sendAlbum({ client, entity, images, caption, onProgress }) {
    let sent = 0;
    for (let i = 0; i < images.length; i += ALBUM_SIZE) {
        const chunk = images.slice(i, i + ALBUM_SIZE);
        const files = chunk.map((buf, j) => uploadable(buf, i + j));
        const captions = chunk.map((_, j) => (i === 0 && j === 0 ? caption : ''));
        await client.sendFile(entity, { file: files.length === 1 ? files[0] : files, caption: files.length === 1 ? captions[0] : captions, forceDocument: false });
        sent += chunk.length;
        onProgress(sent, images.length);
    }
}

async function sendRich({ client, entity, images, title, text, footer, onProgress }) {
    const peer = await client.getInputEntity(entity);
    const files = [];
    for (let i = 0; i < images.length; i++) {
        const file = await client.uploadFile({ file: uploadable(images[i], i), workers: 1 });
        const media = await client.invoke(new Api.messages.UploadMedia({ peer, media: new Api.InputMediaUploadedPhoto({ file }) }));
        const photo = media && media.photo;
        if (!photo || !photo.id) throw new Error('UPLOAD_FAILED');
        files.push({
            id: `slide${i + 1}`,
            photo: new Api.InputPhoto({ id: photo.id, accessHash: photo.accessHash, fileReference: photo.fileReference }),
        });
        onProgress(i + 1, images.length);
    }
    const markdown = [
        `# ${title}`,
        '',
        text,
        '',
        '<tg-slideshow>',
        ...files.map((f) => `![](tg://photo?id=${f.id})`),
        '</tg-slideshow>',
        ...(footer ? ['', footer] : []),
    ].join('\n');
    await client.invoke(new SendRichMarkdown({ peer, markdown, files }));
}

/**
 * @returns {{ mode: 'rich'|'album', fallbackFrom?: string }} what was actually sent.
 * If the rich message is refused (no Premium, older server, ...), the album is sent instead.
 */
async function sendSlides({ client, entity, images, title, text, footer, mode, onProgress = () => {} }) {
    if (!images.length) throw new Error('NO_SLIDES');
    const caption = [`**${title}**`, text, footer].filter(Boolean).join('\n\n').slice(0, 1000);
    if (mode === 'rich') {
        try {
            await sendRich({ client, entity, images: images.slice(0, RICH_MEDIA_LIMIT), title, text, footer, onProgress });
            return { mode: 'rich' };
        } catch (err) {
            const code = errorCode(err);
            // Fall back only when Telegram itself rejected the request; after a network error the
            // message may have gone through, and a flood wait must not be retried.
            if (!err || !err.errorMessage || /^FLOOD/.test(code) || err.seconds) throw err;
            await sendAlbum({ client, entity, images, caption, onProgress });
            return { mode: 'album', fallbackFrom: code };
        }
    }
    await sendAlbum({ client, entity, images, caption, onProgress });
    return { mode: 'album' };
}

module.exports = { listTargets, sendSlides, SendRichMarkdown };
