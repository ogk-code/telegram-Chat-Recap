// Telegram Desktop JSON export (result.json) -> normalized chats. Offline alternative to logging in.

const fs = require('fs');
const path = require('path');

const TYPE_MAP = {
    personal_chat: 'user',
    bot_chat: 'bot',
    saved_messages: 'saved',
    private_group: 'group',
    private_supergroup: 'supergroup',
    public_supergroup: 'supergroup',
    private_channel: 'channel',
    public_channel: 'channel',
};

const MEDIA_MAP = {
    voice_message: 'voice',
    video_message: 'round',
    sticker: 'sticker',
    animation: 'gif',
    video_file: 'video',
    audio_file: 'audio',
};

function flattenText(text) {
    if (!text) return '';
    if (typeof text === 'string') return text;
    if (Array.isArray(text)) return text.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).join('');
    return '';
}

function convertMessage(msg, meFromId, names) {
    const d = Number(msg.date_unixtime) || Math.floor(new Date(msg.date).getTime() / 1000);
    if (!d) return null;
    const from = msg.from_id || msg.actor_id || '';
    const name = msg.from || msg.actor;
    if (from && name && !names[from]) names[from] = name;
    const o = meFromId && from === meFromId ? 1 : 0;

    if (msg.type === 'service') {
        if (msg.action !== 'phone_call') return null;
        const missed = msg.discard_reason === 'missed' || msg.discard_reason === 'busy';
        return { i: msg.id, d, f: from, o, k: 'call', c: { du: msg.duration_seconds || 0, v: 0, m: missed ? 1 : 0 } };
    }
    if (msg.type !== 'message') return null;

    const out = { i: msg.id, d, f: from, o, k: 'text' };
    if (msg.photo) out.k = 'photo';
    else if (msg.media_type && MEDIA_MAP[msg.media_type]) out.k = MEDIA_MAP[msg.media_type];
    else if (msg.file) out.k = 'file';
    else if (msg.poll) out.k = 'poll';
    else if (msg.location_information) out.k = 'geo';
    else if (msg.contact_information) out.k = 'contact';
    if (msg.duration_seconds) out.du = msg.duration_seconds;
    if (msg.sticker_emoji) out.se = msg.sticker_emoji;

    const text = flattenText(msg.text);
    if (text) out.t = text;
    if (msg.edited) out.e = 1;
    if (msg.reply_to_message_id) out.r = msg.reply_to_message_id;
    if (msg.forwarded_from !== undefined) out.fw = msg.forwarded_from || 'Unknown';
    const entities = Array.isArray(msg.text_entities) ? msg.text_entities : [];
    const links = entities.filter((e) => e.type === 'link' || e.type === 'text_link').length;
    if (links) out.ln = links;
    if (Array.isArray(msg.reactions)) {
        const rx = [];
        for (const r of msg.reactions) {
            const emoji = r.emoji || (r.type === 'paid' ? '⭐' : r.type === 'custom_emoji' ? '✨' : null);
            if (!emoji || !r.count) continue;
            const mine = meFromId && Array.isArray(r.recent) && r.recent.some((x) => x.from_id === meFromId);
            rx.push([emoji, r.count, mine ? 1 : 0]);
        }
        if (rx.length) out.rx = rx;
    }
    return out;
}

function convertChat(raw, meFromId) {
    const type = TYPE_MAP[raw.type] || 'group';
    const names = {};
    let me = meFromId;
    // A single personal-chat export does not say who "I" am, but the chat id is the other person.
    if (!me && type === 'user' && raw.id != null) {
        const peer = `user${raw.id}`;
        const other = (raw.messages || []).find((m) => m.from_id && m.from_id !== peer);
        if (other) me = other.from_id;
    }
    if (!me && type === 'saved') {
        const any = (raw.messages || []).find((m) => m.from_id);
        if (any) me = any.from_id;
    }
    const messages = [];
    for (const msg of raw.messages || []) {
        const m = convertMessage(msg, me, names);
        if (m) messages.push(m);
    }
    if (me && names[me]) names.me = names[me];
    return {
        chat: {
            id: String(raw.id != null ? raw.id : raw.name || 'chat'),
            title: raw.name || (type === 'saved' ? 'Saved Messages' : 'Unknown'),
            type,
            scope: 'full',
            names,
        },
        messages,
        knowsMe: !!me,
    };
}

/** @returns {{ single: boolean, meName: string|null, chats: {chat, messages, knowsMe}[] }} */
function loadExport(folderOrFile) {
    let file = folderOrFile;
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'result.json');
    if (!fs.existsSync(file)) throw new Error('EXPORT_NOT_FOUND');
    let data;
    try {
        data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        throw new Error('EXPORT_INVALID');
    }

    if (data && data.chats && Array.isArray(data.chats.list)) {
        const info = data.personal_information || {};
        const meFromId = info.user_id != null ? `user${info.user_id}` : null;
        const meName = [info.first_name, info.last_name].filter(Boolean).join(' ') || null;
        const chats = data.chats.list.map((c) => convertChat(c, meFromId)).filter((c) => c.messages.length);
        return { single: false, meName, chats };
    }
    if (data && Array.isArray(data.messages)) {
        const converted = convertChat(data, null);
        return { single: true, meName: converted.chat.names.me || null, chats: [converted] };
    }
    throw new Error('EXPORT_INVALID');
}

module.exports = { loadExport };
