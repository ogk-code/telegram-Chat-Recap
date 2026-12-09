// GramJS objects -> the compact message / chat shapes that src/analyze.js understands.

function displayName(entity) {
    if (!entity) return '';
    if (entity.title) return entity.title;
    const name = [entity.firstName, entity.lastName].filter(Boolean).join(' ').trim();
    if (name) return name;
    if (entity.username) return `@${entity.username}`;
    return entity.deleted ? 'Deleted Account' : '';
}

function mediaInfo(media) {
    if (!media) return { k: 'text' };
    switch (media.className) {
        case 'MessageMediaPhoto':
            return { k: 'photo' };
        case 'MessageMediaPoll':
            return { k: 'poll' };
        case 'MessageMediaGeo':
        case 'MessageMediaGeoLive':
        case 'MessageMediaVenue':
            return { k: 'geo' };
        case 'MessageMediaContact':
            return { k: 'contact' };
        case 'MessageMediaWebPage':
        case 'MessageMediaEmpty':
            return { k: 'text' };
        case 'MessageMediaDocument': {
            const attrs = (media.document && media.document.attributes) || [];
            const find = (name) => attrs.find((a) => a.className === name);
            const sticker = find('DocumentAttributeSticker');
            if (sticker) return { k: 'sticker', se: sticker.alt || '' };
            const video = find('DocumentAttributeVideo');
            const audio = find('DocumentAttributeAudio');
            if (video && video.roundMessage) return { k: 'round', du: Math.round(video.duration || 0) };
            if (audio && audio.voice) return { k: 'voice', du: Math.round(audio.duration || 0) };
            if (find('DocumentAttributeAnimated')) return { k: 'gif' };
            if (video) return { k: 'video', du: Math.round(video.duration || 0) };
            if (audio) return { k: 'audio', du: Math.round(audio.duration || 0) };
            return { k: 'file' };
        }
        default:
            return { k: 'other' };
    }
}

function reactionEmoji(reaction) {
    if (!reaction) return null;
    if (reaction.className === 'ReactionEmoji') return reaction.emoticon;
    if (reaction.className === 'ReactionPaid') return '⭐';
    if (reaction.className === 'ReactionCustomEmoji') return '✨';
    return null;
}

function forwardName(msg) {
    const fwd = msg.fwdFrom;
    if (!fwd) return null;
    let name = '';
    try {
        const f = msg.forward;
        if (f) name = displayName(f.sender) || displayName(f.chat);
    } catch {
        /* entity not resolved; fall through */
    }
    return name || fwd.fromName || fwd.postAuthor || 'Unknown';
}

/**
 * @returns normalized message, or null when the message is irrelevant (most service messages).
 * `names` is filled with sender id -> display name as a side effect.
 */
function normalizeMessage(msg, names) {
    let sender = '';
    try {
        if (msg.senderId != null) sender = String(msg.senderId);
    } catch {
        /* ignore */
    }
    if (sender && names && !names[sender]) {
        try {
            const n = displayName(msg.sender);
            if (n) names[sender] = n;
        } catch {
            /* ignore */
        }
    }

    if (msg.className === 'MessageService') {
        const action = msg.action;
        if (!action || action.className !== 'MessageActionPhoneCall') return null;
        const reason = action.reason && action.reason.className;
        return {
            i: msg.id,
            d: msg.date,
            f: sender,
            o: msg.out ? 1 : 0,
            k: 'call',
            c: {
                du: action.duration || 0,
                v: action.video ? 1 : 0,
                m: reason === 'PhoneCallDiscardReasonMissed' || reason === 'PhoneCallDiscardReasonBusy' ? 1 : 0,
            },
        };
    }
    if (msg.className !== 'Message') return null;

    const out = { i: msg.id, d: msg.date, f: sender, o: msg.out ? 1 : 0, ...mediaInfo(msg.media) };
    if (msg.message) out.t = msg.message;
    if (msg.editDate && !msg.editHide) out.e = 1;
    if (msg.replyTo && msg.replyTo.replyToMsgId) out.r = msg.replyTo.replyToMsgId;
    const fw = forwardName(msg);
    if (fw) out.fw = fw;
    if (Array.isArray(msg.entities)) {
        const links = msg.entities.filter((e) => e.className === 'MessageEntityUrl' || e.className === 'MessageEntityTextUrl').length;
        if (links) out.ln = links;
    }
    const results = msg.reactions && msg.reactions.results;
    if (Array.isArray(results) && results.length) {
        const rx = [];
        for (const r of results) {
            const emoji = reactionEmoji(r.reaction);
            if (emoji && r.count > 0) rx.push([emoji, r.count, r.chosenOrder != null ? 1 : 0]);
        }
        if (rx.length) out.rx = rx;
    }
    return out;
}

function dialogInfo(dialog, meId) {
    const e = dialog.entity;
    if (!e) return null;
    const id = String(dialog.id);
    let type;
    if (e.className === 'User') {
        if (id === String(meId) || e.self) type = 'saved';
        else if (e.bot) type = 'bot';
        else type = 'user';
    } else if (e.className === 'Chat' || e.className === 'ChatForbidden') {
        type = 'group';
    } else if (e.className === 'Channel' || e.className === 'ChannelForbidden') {
        type = e.megagroup && !e.gigagroup ? 'supergroup' : 'channel';
    } else {
        return null;
    }
    return {
        id,
        title: type === 'saved' ? 'Saved Messages' : displayName(e) || 'Unknown',
        type,
        members: typeof e.participantsCount === 'number' ? e.participantsCount : null,
        lastDate: dialog.date || (dialog.message && dialog.message.date) || 0,
        archived: !!dialog.archived,
    };
}

module.exports = { normalizeMessage, dialogInfo, displayName };
