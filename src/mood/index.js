// Orchestrates mood analysis: cache lookup, worker thread, progress, aggregation.

const path = require('path');
const { Worker } = require('worker_threads');
const { aggregate } = require('./aggregate');
const { mulberry32, hash } = require('./sample');
const { EMOTIONS, TOPICS } = require('./labels');

const SCORE_VERSION = 2;

/**
 * @param {object} o
 * @param {object[]} o.items sampler.plan() output
 * @param {string} o.cacheDir where model files live
 * @param {{read():object|null, write(data:object):void}} [o.scoreCache] persisted per-message scores
 * @param {(p:object)=>void} [o.onProgress]
 * @param {()=>boolean} [o.isCancelled]
 * @returns {Promise<Map<string, object>>} scores by text key (item.tk); partial when cancelled
 */
async function scoreItems({ items, cacheDir, scoreCache, onProgress = () => {}, isCancelled = () => false }) {
    const scores = new Map();
    const cached = scoreCache && scoreCache.read();
    if (cached && cached.v === SCORE_VERSION && cached.scores) {
        for (const it of items) if (cached.scores[it.tk]) scores.set(it.tk, cached.scores[it.tk]);
    }
    // Each distinct text is read once. Random order: if the user skips halfway, what was read is a fair sample.
    const seen = new Set();
    const todo = items.filter((it) => !scores.has(it.tk) && !seen.has(it.tk) && seen.add(it.tk));
    if (!todo.length) return scores;
    const rnd = mulberry32(todo.length);
    for (let i = todo.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [todo[i], todo[j]] = [todo[j], todo[i]];
    }

    await new Promise((resolve, reject) => {
        const worker = new Worker(path.join(__dirname, 'worker.js'), { workerData: { cacheDir, texts: todo.map((it) => it.t) } });
        const poll = setInterval(() => isCancelled() && worker.postMessage({ type: 'cancel' }), 300);
        const finish = (err) => {
            clearInterval(poll);
            worker.terminate();
            if (err) reject(err);
            else resolve();
        };
        worker.on('message', (msg) => {
            if (msg.type === 'download') onProgress({ stage: 'download', fraction: msg.total ? msg.loaded / msg.total : 0, loaded: msg.loaded, total: msg.total });
            else if (msg.type === 'stage') onProgress({ stage: msg.stage, fraction: 0, done: msg.done || 0, total: msg.total || todo.length });
            else if (msg.type === 'rows') {
                msg.rows.forEach((row, j) => scores.set(todo[msg.offset + j].tk, row));
                onProgress({ stage: 'analyze', fraction: msg.done / msg.total, done: msg.done, total: msg.total });
            } else if (msg.type === 'done') finish();
            else if (msg.type === 'error') finish(new Error(`MOOD_FAILED: ${msg.error}`));
        });
        worker.on('error', (err) => finish(new Error(`MOOD_FAILED: ${err.message}`)));
    });

    if (scoreCache) {
        const merged = cached && cached.v === SCORE_VERSION ? { ...cached.scores } : {};
        for (const [k, v] of scores) merged[k] = v;
        scoreCache.write({ v: SCORE_VERSION, scores: merged });
    }
    return scores;
}

/** Plausible made-up scores for the demo account, so the demo shows mood slides without downloading models. */
function demoScores(items) {
    const scores = new Map();
    const unit = (key) => mulberry32(hash(key))();
    // How often each label shows up in the demo: a few clear leaders instead of a flat list.
    const boost = (n, salt) => Array.from({ length: n }, (_, j) => 0.25 + 1.1 * unit(`${salt}${j}`) ** 2);
    const eBoost = boost(EMOTIONS.length, 'e');
    const tBoost = boost(TOPICS.length, 't');
    for (const it of items) {
        const rnd = mulberry32(hash(it.key));
        const chatBias = (unit(`b${it.chat}`) - 0.35) * 0.5;
        const season = Math.sin(((it.month - 2) / 12) * Math.PI * 2) * 0.12;
        const dayBias = (unit(`d${it.month}:${it.day}`) - 0.5) * 0.7;
        const lean = Math.max(-0.9, Math.min(0.9, chatBias + season + dayBias + (rnd() - 0.5) * 1.1));
        const neu = 0.15 + rnd() * 0.45;
        const pos = (1 - neu) * (0.5 + lean / 2);
        const sims = (w) => w.map((k) => 0.8 + rnd() * rnd() * 0.12 * k);
        scores.set(it.tk, { s: [+pos.toFixed(4), +neu.toFixed(4), +(1 - neu - pos).toFixed(4)], e: sims(eBoost), t: sims(tBoost) });
    }
    return scores;
}

module.exports = { scoreItems, demoScores, aggregate };
