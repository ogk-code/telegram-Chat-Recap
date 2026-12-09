// Soundtrack for the recap, synthesised on the fly with Web Audio: no audio files, nothing to license.
// A four-chord loop in D major; the deck picks the arrangement per slide (see `scene`).
(function () {
    const BPM = 96;
    const STEP = 60 / BPM / 4; // one sixteenth note
    const SWING = 0.14;
    const VOLUME = 0.7;
    const hz = (note) => 440 * Math.pow(2, (note - 69) / 12);

    const CHORDS = {
        D: { root: 38, notes: [62, 66, 69, 73, 76] }, // Dmaj9
        A: { root: 33, notes: [61, 64, 69, 73, 76] }, // A/C#
        Bm: { root: 35, notes: [62, 66, 69, 71, 74] }, // Bm7
        G: { root: 31, notes: [62, 66, 67, 71, 74] }, // Gmaj7
    };
    // Same key, different starting point: the calm loop opens on the minor chord.
    const PROGRESSIONS = { bright: ['D', 'A', 'Bm', 'G'], calm: ['Bm', 'G', 'D', 'A'] };

    const ARP_STEPS = [0, 3, 6, 8, 11, 14];
    const ARP_ORDER = [0, 2, 4, 1, 3, 2];
    const SPARKLE_STEPS = [2, 5, 10, 13];

    /** Builds the instruments on any (realtime or offline) audio context. */
    function createEngine(ctx) {
        const out = ctx.createGain();
        out.gain.value = 0;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 3;
        comp.attack.value = 0.01;
        comp.release.value = 0.25;
        out.connect(comp).connect(ctx.destination);

        const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const noiseData = noise.getChannelData(0);
        for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

        // Reverb: decaying noise as the impulse response.
        const reverb = ctx.createConvolver();
        const irLength = Math.floor(ctx.sampleRate * 2.4);
        const ir = ctx.createBuffer(2, irLength, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const data = ir.getChannelData(ch);
            for (let i = 0; i < irLength; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLength, 3);
        }
        reverb.buffer = ir;
        const wet = ctx.createGain();
        wet.gain.value = 0.3;
        reverb.connect(wet).connect(out);

        // Dotted-eighth echo for the plucks.
        const echo = ctx.createDelay(1);
        echo.delayTime.value = STEP * 3;
        const feedback = ctx.createGain();
        feedback.gain.value = 0.36;
        const echoTone = ctx.createBiquadFilter();
        echoTone.type = 'lowpass';
        echoTone.frequency.value = 2400;
        echo.connect(echoTone).connect(feedback).connect(echo);
        echoTone.connect(out);
        echoTone.connect(reverb);

        const padBus = ctx.createGain(); // ducked by the kick
        const padTone = ctx.createBiquadFilter();
        padTone.type = 'lowpass';
        padTone.frequency.value = 1500;
        padTone.Q.value = 0.4;
        padTone.connect(padBus);
        padBus.connect(out);
        padBus.connect(reverb);

        let scene = { level: 1, mood: 'bright' };
        let step = 0;
        let nextTime = 0;
        let barChord = CHORDS.D;

        function osc(type, freq, at, stop, detune = 0) {
            const o = ctx.createOscillator();
            o.type = type;
            o.frequency.value = freq;
            o.detune.value = detune;
            o.start(at);
            o.stop(stop);
            return o;
        }

        function burst(at, length) {
            const src = ctx.createBufferSource();
            src.buffer = noise;
            src.start(at, Math.random() * 0.5, length);
            return src;
        }

        function pad(at, chord, length) {
            const g = ctx.createGain();
            g.gain.setValueAtTime(0, at);
            g.gain.linearRampToValueAtTime(0.05, at + 0.7);
            g.gain.setValueAtTime(0.05, at + length - 0.2);
            g.gain.linearRampToValueAtTime(0, at + length + 0.9);
            g.connect(padTone);
            for (const note of chord.notes.slice(0, 4)) {
                osc('sawtooth', hz(note - 12), at, at + length + 1, -8).connect(g);
                osc('sawtooth', hz(note - 12), at, at + length + 1, 8).connect(g);
            }
        }

        function bass(at, note, length, level = 0.3) {
            const g = ctx.createGain();
            g.gain.setValueAtTime(0, at);
            g.gain.linearRampToValueAtTime(level, at + 0.015);
            g.gain.setValueAtTime(level, at + length * 0.6);
            g.gain.exponentialRampToValueAtTime(0.001, at + length);
            g.connect(out);
            osc('sine', hz(note), at, at + length + 0.05).connect(g);
            const upper = ctx.createGain();
            upper.gain.value = 0.3; // audible on small speakers
            osc('triangle', hz(note + 12), at, at + length + 0.05).connect(upper).connect(g);
        }

        function pluck(at, note, level) {
            const g = ctx.createGain();
            g.gain.setValueAtTime(0, at);
            g.gain.linearRampToValueAtTime(level, at + 0.006);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
            osc('triangle', hz(note), at, at + 0.55).connect(g);
            const bell = ctx.createGain();
            bell.gain.value = 0.25;
            osc('sine', hz(note + 12), at, at + 0.55).connect(bell).connect(g);
            g.connect(out);
            g.connect(echo);
        }

        function kick(at, level = 0.8) {
            const o = ctx.createOscillator();
            o.frequency.setValueAtTime(150, at);
            o.frequency.exponentialRampToValueAtTime(46, at + 0.11);
            const g = ctx.createGain();
            g.gain.setValueAtTime(level, at);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.32);
            o.connect(g).connect(out);
            o.start(at);
            o.stop(at + 0.35);
            padBus.gain.setValueAtTime(1, at);
            padBus.gain.linearRampToValueAtTime(0.55, at + 0.02);
            padBus.gain.linearRampToValueAtTime(1, at + 0.28);
        }

        function hat(at, level, length = 0.045) {
            const f = ctx.createBiquadFilter();
            f.type = 'highpass';
            f.frequency.value = 7500;
            const g = ctx.createGain();
            g.gain.setValueAtTime(level, at);
            g.gain.exponentialRampToValueAtTime(0.001, at + length);
            burst(at, length + 0.02).connect(f).connect(g).connect(out);
        }

        function snare(at, level = 0.26) {
            const f = ctx.createBiquadFilter();
            f.type = 'bandpass';
            f.frequency.value = 1900;
            f.Q.value = 0.8;
            const g = ctx.createGain();
            g.gain.setValueAtTime(level, at);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
            burst(at, 0.2).connect(f).connect(g);
            g.connect(out);
            g.connect(reverb);
        }

        function playStep(at) {
            const pos = step % 16;
            const bar = Math.floor(step / 16);
            const level = scene.level;
            if (pos === 0) {
                const names = PROGRESSIONS[scene.mood] || PROGRESSIONS.bright;
                barChord = CHORDS[names[bar % names.length]];
                pad(at, barChord, STEP * 16);
            }
            const t = at + (pos % 2 ? STEP * SWING : 0);
            const chord = barChord;
            const human = 0.85 + Math.random() * 0.3;

            const arpAt = ARP_STEPS.indexOf(pos);
            if (arpAt >= 0 && (level > 0 || arpAt % 2 === 0)) {
                pluck(t, chord.notes[ARP_ORDER[(arpAt + bar) % ARP_ORDER.length]] + (level >= 2 ? 12 : 0), 0.11 * human);
            }
            if (level >= 3 && SPARKLE_STEPS.includes(pos)) pluck(t, chord.notes[(pos + bar) % chord.notes.length] + 24, 0.045 * human);

            if (level >= 1) {
                if (pos === 0) bass(t, chord.root, STEP * 5);
                if (pos === 6) bass(t, chord.root + 12, STEP * 1.6, 0.2);
                if (pos === 10) bass(t, chord.root, STEP * 4);
                if (pos === 14 && bar % 2 === 1) bass(t, chord.root + 7, STEP * 1.8, 0.22);
                if (pos % 2 === 0) hat(t, (pos % 4 === 2 ? 0.1 : 0.05) * human, pos === 14 ? 0.16 : 0.045);
                else if (level >= 2 && (pos === 7 || pos === 15)) hat(t, 0.035);
            }
            if (level >= 2) {
                const kicks = level >= 3 ? [0, 4, 8, 12] : bar % 2 ? [0, 7, 10] : [0, 10];
                if (kicks.includes(pos)) kick(t, pos === 0 ? 0.8 : 0.65);
                if (pos === 4 || pos === 12) snare(t);
            }
            step++;
        }

        return {
            out,
            /** Schedules every note that starts before `until` (context time). */
            schedule(until) {
                if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.06; // late (throttled timer): skip, don't bunch up
                while (nextTime < until) {
                    playStep(nextTime);
                    nextTime += STEP;
                }
            },
            restart(at) {
                step = 0;
                nextTime = at;
            },
            setScene(next) {
                scene = { ...scene, ...next };
            },
        };
    }

    let ctx = null;
    let engine = null;
    let timer = 0;
    let stopTimer = 0;
    let playing = false;

    const enabled = () => localStorage.getItem('music') !== '0';

    function fade(to, seconds) {
        const g = engine.out.gain;
        g.cancelScheduledValues(ctx.currentTime);
        g.setValueAtTime(g.value, ctx.currentTime);
        g.linearRampToValueAtTime(to, ctx.currentTime + seconds);
    }

    function start() {
        clearTimeout(stopTimer);
        if (!enabled()) return;
        if (playing) return fade(VOLUME, 0.4);
        try {
            if (!ctx) {
                ctx = new AudioContext({ latencyHint: 'playback' });
                engine = createEngine(ctx);
            }
        } catch {
            return; // no audio device: the recap simply stays silent
        }
        playing = true;
        if (!document.hidden) ctx.resume().catch(() => {});
        engine.restart(ctx.currentTime + 0.12);
        fade(VOLUME, 1.6);
        clearInterval(timer);
        timer = setInterval(() => engine.schedule(ctx.currentTime + 0.3), 60);
    }

    function stop() {
        if (!playing) return;
        fade(0, 0.5);
        clearTimeout(stopTimer);
        stopTimer = setTimeout(() => {
            playing = false;
            clearInterval(timer);
            ctx.suspend().catch(() => {});
        }, 700);
    }

    function setEnabled(on) {
        localStorage.setItem('music', on ? '1' : '0');
        if (on) start();
        else stop();
    }

    document.addEventListener('visibilitychange', () => {
        if (!ctx || !playing) return;
        if (document.hidden) ctx.suspend().catch(() => {});
        else ctx.resume().catch(() => {});
    });

    window.Music = {
        start,
        stop,
        enabled,
        setEnabled,
        toggle: () => (setEnabled(!enabled()), enabled()),
        scene: (next) => engine && engine.setScene(next),
        isPlaying: () => playing,
        createEngine,
    };
})();
