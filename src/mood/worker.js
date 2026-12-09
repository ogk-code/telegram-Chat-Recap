// Worker thread: loads both models once and scores batches of texts. Everything runs on this machine;
// the only network access is the one-time model download from Hugging Face (no user data is sent).

const { parentPort, workerData } = require('worker_threads');
const { EMOTIONS, TOPICS } = require('./labels');

const SENTIMENT_MODEL = 'onnx-community/twitter-xlm-roberta-base-sentiment-ONNX';
// Chosen on a labelled set of 50 Russian/English chat phrases: e5-large got 41 right, e5-base 36, e5-small 34;
// GoEmotions classifiers (multilingual and Russian) did worse on chat slang. Slower, but accuracy comes first.
const EMBED_MODEL = 'Xenova/multilingual-e5-large';
const BATCH = 8;

let cancelled = false;
parentPort.on('message', (msg) => {
    if (msg && msg.type === 'cancel') cancelled = true;
});

const dot = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
};

function centroid(vectors) {
    const out = new Array(vectors[0].length).fill(0);
    for (const v of vectors) for (let i = 0; i < v.length; i++) out[i] += v[i];
    const norm = Math.sqrt(dot(out, out)) || 1;
    return out.map((x) => x / norm);
}

async function main() {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.cacheDir = workerData.cacheDir;
    env.allowLocalModels = false;

    // Download progress: bytes across all files of both models.
    const files = new Map();
    const progress_callback = (p) => {
        if (p.status !== 'progress' || !p.total) return;
        files.set(`${p.name}/${p.file}`, [p.loaded, p.total]);
        let loaded = 0;
        let total = 0;
        for (const [l, t] of files.values()) {
            loaded += l;
            total += t;
        }
        parentPort.postMessage({ type: 'download', loaded, total });
    };

    parentPort.postMessage({ type: 'stage', stage: 'load' });
    const classify = await pipeline('text-classification', SENTIMENT_MODEL, { dtype: 'q8', progress_callback });
    const embed = await pipeline('feature-extraction', EMBED_MODEL, { dtype: 'q8', progress_callback });
    const embedTexts = async (texts) => (await embed(texts.map((t) => `query: ${t}`), { pooling: 'mean', normalize: true })).tolist();

    const anchors = [];
    for (const label of [...EMOTIONS, ...TOPICS]) anchors.push(centroid(await embedTexts(label.phrases)));
    const nEmo = EMOTIONS.length;

    const { texts } = workerData;
    const total = texts.length;
    parentPort.postMessage({ type: 'stage', stage: 'analyze', done: 0, total });
    for (let i = 0; i < total && !cancelled; i += BATCH) {
        const batch = texts.slice(i, i + BATCH);
        const sent = await classify(batch, { top_k: 3 });
        const vecs = await embedTexts(batch);
        const rows = batch.map((_, j) => {
            const probs = { positive: 0, neutral: 0, negative: 0 };
            for (const o of sent[j]) probs[String(o.label).toLowerCase()] = o.score;
            const sims = anchors.map((a) => +dot(a, vecs[j]).toFixed(4));
            return { s: [+probs.positive.toFixed(4), +probs.neutral.toFixed(4), +probs.negative.toFixed(4)], e: sims.slice(0, nEmo), t: sims.slice(nEmo) };
        });
        parentPort.postMessage({ type: 'rows', offset: i, rows, done: Math.min(i + BATCH, total), total });
    }
    parentPort.postMessage({ type: 'done', cancelled });
}

main().catch((err) => parentPort.postMessage({ type: 'error', error: String((err && err.message) || err) }));
