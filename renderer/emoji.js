// Emoji as bundled SVG images (Twemoji) instead of font glyphs: systems without a colour emoji font
// (bare Linux, WSL) would otherwise show empty boxes. Every emoji that appears anywhere in the page is
// swapped for an <img>; if there is no picture for it, the original character is put back.
(() => {
    const BASE = '../node_modules/@twemoji/svg/';
    const EMOJI_RE =
        /(?:\p{Regional_Indicator}{2}|[#*0-9]️?⃣|\p{Extended_Pictographic})(?:️|\p{Emoji_Modifier}|[\u{e0020}-\u{e007f}]|‍(?:\p{Extended_Pictographic}|\p{Regional_Indicator}))*/gu;
    const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'TITLE']);
    const missing = new Set();

    /** Twemoji file name: code points joined by "-"; U+FE0F is dropped unless the sequence has a joiner. */
    function fileName(emoji) {
        const points = Array.from(emoji.includes('‍') ? emoji : emoji.replace(/️/g, ''), (ch) => ch.codePointAt(0).toString(16));
        return `${points.join('-')}.svg`;
    }

    function replaceIn(textNode) {
        const text = textNode.nodeValue;
        EMOJI_RE.lastIndex = 0;
        if (!EMOJI_RE.test(text)) return;
        EMOJI_RE.lastIndex = 0;
        const frag = document.createDocumentFragment();
        let last = 0;
        let swapped = false;
        for (const match of text.matchAll(EMOJI_RE)) {
            const emoji = match[0];
            // Plain digits, "#", "©" and the like are text unless written as an emoji sequence.
            if (missing.has(emoji) || /^[\u0000-ÿ]$/u.test(emoji)) continue;
            frag.append(text.slice(last, match.index));
            const img = document.createElement('img');
            img.className = 'emo';
            img.alt = emoji;
            img.draggable = false;
            img.src = BASE + fileName(emoji);
            frag.append(img);
            last = match.index + emoji.length;
            swapped = true;
        }
        if (!swapped) return;
        frag.append(text.slice(last));
        textNode.replaceWith(frag);
    }

    function emojify(root) {
        if (root.nodeType === Node.TEXT_NODE) {
            if (root.parentNode && !SKIP.has(root.parentNode.nodeName)) replaceIn(root);
            return;
        }
        if (root.nodeType !== Node.ELEMENT_NODE || SKIP.has(root.nodeName)) return;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: (n) => (n.parentNode && SKIP.has(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
        });
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(replaceIn);
    }

    // No picture for this emoji (newer than the set, or an odd sequence): show the character after all.
    document.addEventListener(
        'error',
        (e) => {
            const img = e.target;
            if (!(img instanceof HTMLImageElement) || !img.classList.contains('emo')) return;
            missing.add(img.alt);
            img.replaceWith(document.createTextNode(img.alt));
        },
        true
    );

    new MutationObserver((records) => {
        for (const r of records) {
            if (r.type === 'characterData') emojify(r.target);
            else r.addedNodes.forEach(emojify);
        }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    document.addEventListener('DOMContentLoaded', () => emojify(document.body));

    window.Emoji = { emojify, fileName };
})();
