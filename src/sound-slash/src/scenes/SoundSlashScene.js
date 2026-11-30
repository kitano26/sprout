import { RIVERS, SOUND_SPEECH, sceneFor } from '../data/rivers.js';
import {
    BELTS, RUN_LENGTH, PASS_STARS, loadProgress, totalStars, beltIndex, stripes, starsForRun, recordRun,
} from '../progress.js';
import { FONT, makeNinja, drawStarRow, fillStar, makeButton, ART } from '../art.js';

// Sound Slash: a word is carved into a floating log. Slash between its sounds,
// the ninja cuts the log, the pieces become stepping stones, and the ninja hops
// across saying one sound per stone. One run is a handful of words from one river.
const HINT_AFTER_TRIES = 2;         // missed tries before the correct gaps are marked
const SPEAK_DELAY_MS = 500;
const SLASH_GAP_MS = 120;           // between the ninja's individual sword strokes
const SPLIT_PAUSE_MS = 500;         // the beat of silence before the log falls apart
const HOP_MS = 650;                 // per stone on the crossing

const COLORS = {
    skyTop: 0xbfe6ff,
    skyBottom: 0xeaf7ff,
    hills: 0x9fd77c,
    grass: 0x6fbf4f,
    dirt: 0x8a5a3b,
    water: 0x4aa3df,
    waterDeep: 0x2f7fbf,
    ripple: 0xbfe3fa,
    log: 0xa86d3c,
    logDark: 0x7a4a24,
    logEnd: 0xd9a066,
    carve: 0x4a2a12,
    cut: 0xffe066,
    wrong: 0xe5484d,
    hint: 0xffffff,
    stone: 0x9aa4ad,
    stoneTop: 0xc3cad1,
    go: 0xd9443a,
};

export default class SoundSlashScene extends Phaser.Scene {
    constructor(config = { key: 'SoundSlashScene' }) {
        super(config);
    }

    /** data: { riverIndex, practice } — practice runs show the cut markers from the start. */
    init(data) {
        this.riverIndex = data && data.riverIndex;
        this.practice = !!(data && data.practice);
    }

    create() {
        this.river = RIVERS[this.riverIndex];
        if (!this.river) {
            this.scene.start('SoundSlashMapScene');
            return;
        }
        const W = this.scale.width;
        const H = this.scale.height;
        this.SU = Math.min(W / 800, H / 600);
        const SU = this.SU;

        this.waterY = H * 0.62;
        this.groundY = this.waterY - 30 * SU;
        this.bankL = W * 0.17;
        this.bankR = W * 0.83;

        this.words = Phaser.Utils.Array.Shuffle([...this.river.words]).slice(0, RUN_LENGTH);
        this.wordIndex = 0;
        this.firstTry = 0;
        this.roundObjects = [];
        this.hasSpeech = 'speechSynthesis' in window;

        this.drawScene(W, H);
        this.createHud(W, H);
        this.createGoButton(W, H);
        const stars = totalStars(loadProgress());
        this.ninja = makeNinja(this, W * 0.09, this.groundY, SU, BELTS[beltIndex(stars)].color, stripes(stars))
            .setDepth(30);
        this.ninjaHome = { x: W * 0.09, y: this.groundY };
        this.createTracker(W, BELTS[beltIndex(stars)].color, stripes(stars));

        // Slash input: drag a line through the log
        this.trail = this.add.graphics().setDepth(50);
        this.input.on('pointerdown', (p) => this.startSwipe(p));
        this.input.on('pointermove', (p) => this.moveSwipe(p));
        this.input.on('pointerup', (p) => this.endSwipe(p));

        this.input.keyboard.on('keydown-ESC', () => this.exitToMenu());
        this.input.keyboard.on('keydown-SPACE', () => this.speakWord());
        this.input.keyboard.on('keydown-ENTER', () => this.go());
        this.events.once('shutdown', () => this.hasSpeech && window.speechSynthesis.cancel());

        this.startRound();
    }

    drawScene(W, H) {
        const SU = this.SU;
        const g = this.add.graphics();

        // Sky (solid first: the canvas renderer ignores gradients)
        g.fillStyle(COLORS.skyTop, 1).fillRect(0, 0, W, this.waterY);
        g.fillGradientStyle(COLORS.skyTop, COLORS.skyTop, COLORS.skyBottom, COLORS.skyBottom, 1);
        g.fillRect(0, 0, W, this.waterY);

        // Far hills
        g.fillStyle(COLORS.hills, 1);
        g.fillEllipse(W * 0.3, this.waterY, W * 0.8, H * 0.25);
        g.fillEllipse(W * 0.8, this.waterY, W * 0.7, H * 0.2);

        // River
        g.fillStyle(COLORS.water, 1).fillRect(0, this.waterY, W, H - this.waterY);
        g.fillStyle(COLORS.waterDeep, 1).fillRect(0, this.waterY + (H - this.waterY) * 0.55, W, H);
        g.lineStyle(Math.max(2, 3 * SU), COLORS.ripple, 0.7);
        for (let i = 0; i < 9; i++) {
            const x = this.bankL + ((i * 0.37) % 1) * (this.bankR - this.bankL);
            const y = this.waterY + 30 * SU + (i % 4) * 32 * SU;
            g.lineBetween(x, y, x + 40 * SU, y);
        }

        // Banks: grass on top of dirt, sloping out into the water
        const lean = 18 * SU;
        g.fillStyle(COLORS.dirt, 1);
        g.fillPoints([
            { x: 0, y: this.groundY }, { x: this.bankL, y: this.groundY },
            { x: this.bankL + lean, y: H }, { x: 0, y: H },
        ], true);
        g.fillPoints([
            { x: this.bankR, y: this.groundY }, { x: W, y: this.groundY },
            { x: W, y: H }, { x: this.bankR - lean, y: H },
        ], true);
        g.fillStyle(COLORS.grass, 1);
        g.fillRect(0, this.groundY - 8 * SU, this.bankL, 14 * SU);
        g.fillRect(this.bankR, this.groundY - 8 * SU, W - this.bankR, 14 * SU);
    }

    createHud(W, H) {
        const SU = this.SU;
        const hudStyle = {
            fontFamily: FONT,
            fontSize: `${Math.round(24 * SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#2f5f8a',
            strokeThickness: Math.max(3, Math.round(4 * SU)),
        };
        const back = this.add.text(16 * SU, 12 * SU, '← Rivers', hudStyle).setDepth(40)
            .setInteractive({ useHandCursor: true });
        back.on('pointerdown', () => this.exitToMenu());


        this.prompt = this.add.text(W / 2, H * 0.12, '', {
            fontFamily: FONT,
            fontSize: `${Math.round(26 * SU)}px`,
            fontStyle: 'bold',
            color: '#2f5f8a',
        }).setOrigin(0.5).setDepth(40);

        // Listen button
        const r = 30 * SU;
        this.listenButton = this.add.container(W * 0.09, H * 0.22).setDepth(40);
        const lg = this.add.graphics();
        lg.fillStyle(0x000000, 0.15).fillCircle(0, 3 * SU, r);
        lg.fillStyle(COLORS.go, 1).fillCircle(0, 0, r);
        lg.fillStyle(0xffffff, 1);
        lg.fillRect(-r * 0.45, -r * 0.18, r * 0.25, r * 0.36);
        lg.fillTriangle(-r * 0.22, -r * 0.18, -r * 0.22, r * 0.18, 0.05 * r, 0);
        lg.fillTriangle(-r * 0.22, -r * 0.18, 0.05 * r, -r * 0.45, 0.05 * r, r * 0.45);
        lg.fillTriangle(-r * 0.22, r * 0.18, 0.05 * r, -r * 0.45, 0.05 * r, r * 0.45);
        lg.lineStyle(Math.max(2, 3 * SU), 0xffffff, 1);
        lg.beginPath();
        lg.arc(0.05 * r, 0, r * 0.3, -0.8, 0.8);
        lg.strokePath();
        lg.beginPath();
        lg.arc(0.05 * r, 0, r * 0.52, -0.8, 0.8);
        lg.strokePath();
        this.listenButton.add(lg);
        this.listenButton.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
        this.listenButton.on('pointerdown', () => this.speakWord());
    }

    createGoButton(W, H) {
        const SU = this.SU;
        // Go button, bottom center over the water
        const label = this.add.text(0, 0, 'Go!', {
            fontFamily: FONT,
            fontSize: `${Math.round(30 * SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
        }).setOrigin(0.5);
        const bw = label.width + 60 * SU;
        const bh = label.height + 20 * SU;
        const bg = this.add.graphics();
        bg.fillStyle(0x9e2c24, 1).fillRoundedRect(-bw / 2, -bh / 2 + 5 * SU, bw, bh, bh / 2);
        bg.fillStyle(COLORS.go, 1).fillRoundedRect(-bw / 2, -bh / 2, bw, bh, bh / 2);
        this.goButton = this.add.container(W / 2, H * 0.9, [bg, label]).setDepth(40);
        this.goButton.setSize(bw, bh).setInteractive({ useHandCursor: true });
        this.goButton.on('pointerdown', (p, x, y, e) => {
            e.stopPropagation();
            this.go();
        });
    }

    /** Top-right progress: a little ninja runs along a path to the castle, one step per word. */
    createTracker(W, beltColor, stripeCount) {
        const SU = this.SU;
        const y = 46 * SU;
        const castleX = W - 36 * SU;
        const left = W - 220 * SU;
        const right = castleX - 18 * SU;
        this.trackStart = left + 8 * SU;
        this.trackEnd = castleX - 20 * SU;
        this.trackY = y + 3 * SU;

        const g = this.add.graphics().setDepth(40);
        g.fillStyle(0x000000, 0.15).fillRoundedRect(left, y - 3 * SU, right - left, 10 * SU, 5 * SU);
        g.fillStyle(0xe8d3a8, 1).fillRoundedRect(left, y - 5 * SU, right - left, 10 * SU, 5 * SU);
        const n = this.words.length;
        g.fillStyle(0xc4a676, 1);
        for (let i = 1; i < n; i++) {
            g.fillCircle(this.trackStart + ((this.trackEnd - this.trackStart) * i) / n, y, 2.5 * SU);
        }
        this.drawCastle(g, castleX, y + 5 * SU, 0.48 * SU);

        this.add.text(left - 10 * SU, y, this.river.sound, {
            fontFamily: FONT,
            fontSize: `${Math.round(24 * SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: ART.ink,
            strokeThickness: Math.max(3, Math.round(4 * SU)),
        }).setOrigin(1, 0.5).setDepth(40);

        this.trackNinja = makeNinja(this, this.trackStart, this.trackY, 0.3 * SU, beltColor, stripeCount).setDepth(41);
    }

    /** Japanese castle drawn with its origin at the bottom center of the stone base, ~100 units tall. */
    drawCastle(g, x, y, s) {
        const trap = (bottomY, topY, bottomW, topW) => g.fillPoints([
            { x: x - (bottomW / 2) * s, y: y + bottomY * s }, { x: x + (bottomW / 2) * s, y: y + bottomY * s },
            { x: x + (topW / 2) * s, y: y + topY * s }, { x: x - (topW / 2) * s, y: y + topY * s },
        ], true);
        const wall = 0xf5f1e6;
        const roof = 0x3b4a5c;
        const gold = 0xffc83d;

        // Sloped stone base
        g.fillStyle(0x8d949b, 1);
        trap(0, -22, 80, 62);
        g.lineStyle(Math.max(1, 2 * s), 0x6f767d, 1);
        g.lineBetween(x - 36 * s, y - 8 * s, x + 36 * s, y - 8 * s);
        g.lineBetween(x - 33 * s, y - 15 * s, x + 33 * s, y - 15 * s);

        // Three tiers of white walls under flared dark roofs
        const tiers = [
            { wall: [-22, -36, 52], roof: [-36, -46, 74, 40] },
            { wall: [-46, -58, 36], roof: [-58, -67, 56, 26] },
            { wall: [-67, -78, 22] },
        ];
        tiers.forEach((t) => {
            const [bottom, top, w] = t.wall;
            g.fillStyle(wall, 1).fillRect(x - (w / 2) * s, y + top * s, w * s, (bottom - top) * s);
            g.fillStyle(roof, 1);
            for (let i = -1; i <= 1; i += 2) g.fillRect(x + (i * w * 0.25 - 2.5) * s, y + (top + 4) * s, 5 * s, 5 * s);
            if (t.roof) {
                const [rb, rt, bw, tw] = t.roof;
                g.fillStyle(roof, 1);
                trap(rb, rt, bw, tw);
                // Upturned eave tips
                g.fillTriangle(x - (bw / 2) * s, y + rb * s, x - (bw / 2 + 5) * s, y + (rb - 5) * s, x - (bw / 2 - 6) * s, y + (rb - 3) * s);
                g.fillTriangle(x + (bw / 2) * s, y + rb * s, x + (bw / 2 + 5) * s, y + (rb - 5) * s, x + (bw / 2 - 6) * s, y + (rb - 3) * s);
            }
        });

        // Top roof with gold ornaments on its ridge
        g.fillStyle(roof, 1);
        g.fillTriangle(x - 22 * s, y - 78 * s, x + 22 * s, y - 78 * s, x, y - 94 * s);
        g.fillTriangle(x - 22 * s, y - 78 * s, x - 27 * s, y - 83 * s, x - 16 * s, y - 81 * s);
        g.fillTriangle(x + 22 * s, y - 78 * s, x + 27 * s, y - 83 * s, x + 16 * s, y - 81 * s);
        g.fillStyle(gold, 1).fillCircle(x - 6 * s, y - 92 * s, 3 * s).fillCircle(x + 6 * s, y - 92 * s, 3 * s);

        // Gate
        g.fillStyle(0x4a2a12, 1).fillRoundedRect(x - 7 * s, y - 14 * s, 14 * s, 14 * s, { tl: 6 * s, tr: 6 * s, bl: 0, br: 0 });
    }

    /** Run the tracker ninja forward to match the words finished so far. */
    advanceTracker(onComplete) {
        const SU = this.SU;
        const x = this.trackStart + ((this.trackEnd - this.trackStart) * this.wordIndex) / this.words.length;
        this.tweens.add({ targets: this.trackNinja, x, duration: 500, ease: 'Sine.InOut', onComplete });
        this.tweens.add({ targets: this.trackNinja, y: this.trackY - 6 * SU, duration: 125, yoyo: true, repeat: 1 });
    }

    startRound() {
        this.roundObjects.forEach((o) => o.destroy());
        this.roundObjects = [];

        this.sounds = this.words[this.wordIndex];
        this.word = this.sounds.join('');
        this.cuts = new Set();
        this.cutLines = new Map();
        this.tries = 0;
        this.busy = false;

        // Gaps that separate sounds: after each sound except the last
        this.correctGaps = new Set();
        let letters = 0;
        this.sounds.slice(0, -1).forEach((sound) => {
            letters += sound.length;
            this.correctGaps.add(letters - 1);
        });

        this.prompt.setText(this.practice ? 'Practice: slash at the arrows!' : 'Slash between the sounds!');
        this.goButton.setAlpha(1);
        this.ninja.setPosition(this.ninjaHome.x, this.ninjaHome.y).setAlpha(1);
        this.buildLog();
        this.time.delayedCall(SPEAK_DELAY_MS, () => this.speakWord());
    }

    /** The log, with the word carved into it. One cell per letter; cuts go on cell edges. */
    buildLog() {
        const W = this.scale.width;
        const SU = this.SU;
        const n = this.word.length;
        this.cellW = Math.min(90 * SU, ((this.bankR - this.bankL) * 0.7) / n);
        this.logH = 70 * SU;
        this.logW = this.cellW * n;
        this.logX = W / 2 - this.logW / 2;
        this.logY = this.waterY - this.logH * 0.3;

        this.log = this.makeLogPiece(0, n, this.logX);
        this.roundObjects.push(this.log);
        this.log.setY(this.logY - 40 * SU).setAlpha(0);
        this.tweens.add({ targets: this.log, y: this.logY, alpha: 1, duration: 500, ease: 'Bounce.Out' });
        this.tweens.add({ targets: this.log, angle: { from: -1, to: 1 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

        // Hint markers, shown after a couple of missed tries
        this.hintMarks = [...this.correctGaps].map((gap) => {
            const t = this.add.text(this.gapX(gap), this.logY - this.logH * 0.85, '▼', {
                fontFamily: FONT,
                fontSize: `${Math.round(22 * SU)}px`,
                color: '#ffffff',
                stroke: '#2f5f8a',
                strokeThickness: 4,
            }).setOrigin(0.5, 1).setDepth(13).setVisible(this.practice);
            this.roundObjects.push(t);
            return t;
        });
    }

    /** Log section holding letters [from, to), drawn as a container centered on its middle. */
    makeLogPiece(from, to, left) {
        const SU = this.SU;
        const w = (to - from) * this.cellW;
        const h = this.logH;
        const c = this.add.container(left + w / 2, this.logY).setDepth(10);
        const g = this.add.graphics();
        g.fillStyle(COLORS.logDark, 1).fillRoundedRect(-w / 2, -h / 2 + 4 * SU, w, h, h * 0.3);
        g.fillStyle(COLORS.log, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h * 0.3);
        g.lineStyle(Math.max(1, 2 * SU), COLORS.logDark, 0.6);
        g.lineBetween(-w / 2 + h * 0.3, -h * 0.25, w / 2 - h * 0.3, -h * 0.25);
        g.lineBetween(-w / 2 + h * 0.3, h * 0.28, w / 2 - h * 0.3, h * 0.28);
        // Cut ends on the outer ends of the whole log show tree rings
        if (from === 0) this.drawRings(g, -w / 2 + h * 0.15, h);
        if (to === this.word.length) this.drawRings(g, w / 2 - h * 0.15, h);
        c.add(g);

        for (let i = from; i < to; i++) {
            const x = -w / 2 + (i - from + 0.5) * this.cellW;
            const size = Math.round(Math.min(46 * SU, this.cellW * 0.7));
            // Carved look: a light lip under dark letters
            c.add(this.add.text(x, 2 * SU, this.word[i], {
                fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: '#d9a066',
            }).setOrigin(0.5));
            c.add(this.add.text(x, 0, this.word[i], {
                fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: '#4a2a12',
            }).setOrigin(0.5));
        }
        return c;
    }

    drawRings(g, x, h) {
        g.fillStyle(COLORS.logEnd, 1).fillEllipse(x, 0, h * 0.3, h * 0.9);
        g.lineStyle(Math.max(1, h * 0.03), COLORS.logDark, 0.7).strokeEllipse(x, 0, h * 0.18, h * 0.55);
    }

    /** Screen x of the gap after letter i. */
    gapX(i) {
        return this.logX + (i + 1) * this.cellW;
    }

    // --- Slashing ---------------------------------------------------------

    startSwipe(p) {
        if (this.busy) return;
        this.swipe = { x: p.x, y: p.y };
    }

    moveSwipe(p) {
        if (!this.swipe) return;
        this.trail.clear();
        this.trail.lineStyle(Math.max(3, 6 * this.SU), 0xffffff, 0.8);
        this.trail.lineBetween(this.swipe.x, this.swipe.y, p.x, p.y);
    }

    endSwipe(p) {
        if (!this.swipe) return;
        const start = this.swipe;
        this.swipe = null;
        this.tweens.add({ targets: this.trail, alpha: 0, duration: 150, onComplete: () => this.trail.clear().setAlpha(1) });
        if (this.busy) return;

        // The stroke has to pass through the log from above to below (or below to above)
        const top = this.logY - this.logH / 2;
        const bottom = this.logY + this.logH / 2;
        if (Math.min(start.y, p.y) > top || Math.max(start.y, p.y) < bottom) return;

        // Where the stroke crosses the log's middle line
        const t = (this.logY - start.y) / (p.y - start.y);
        const x = start.x + (p.x - start.x) * t;
        const gap = Math.round((x - this.logX) / this.cellW) - 1;
        if (gap < 0 || gap > this.word.length - 2) return;
        if (Math.abs(x - this.gapX(gap)) > this.cellW * 0.45) return;

        this.toggleCut(gap);
    }

    toggleCut(gap) {
        if (this.cuts.has(gap)) {
            this.cuts.delete(gap);
            this.cutLines.get(gap).destroy();
            this.cutLines.delete(gap);
            return;
        }
        this.cuts.add(gap);
        const SU = this.SU;
        const x = this.gapX(gap);
        const h = this.logH * 1.3;
        const line = this.add.graphics().setDepth(12);
        line.lineStyle(10 * SU, COLORS.cut, 0.35).lineBetween(x, this.logY - h / 2, x, this.logY + h / 2);
        line.lineStyle(4 * SU, COLORS.cut, 1).lineBetween(x, this.logY - h / 2, x, this.logY + h / 2);
        this.cutLines.set(gap, line);
        this.roundObjects.push(line);
        this.tweens.add({ targets: line, alpha: { from: 0.6, to: 1 }, duration: 500, yoyo: true, repeat: -1 });
    }

    // --- The cut ----------------------------------------------------------

    go() {
        if (this.busy || this.cuts.size === 0) {
            if (!this.busy) this.flashPrompt('Slash the log first!');
            return;
        }
        this.busy = true;
        this.goButton.setAlpha(0.4);
        const SU = this.SU;
        const cuts = [...this.cuts].sort((a, b) => a - b);
        const peak = { x: this.scale.width / 2, y: this.logY - this.logH - 70 * SU };

        // Leap up over the log, spin through the strokes
        this.leap(this.ninja, peak.x, peak.y, 380, 60 * SU, () => {
            cuts.forEach((gap, i) => this.time.delayedCall(i * SLASH_GAP_MS, () => this.swordFlash(gap)));
            const slashMs = cuts.length * SLASH_GAP_MS + 150;
            this.tweens.add({ targets: this.ninja, angle: 360, duration: slashMs, onComplete: () => this.ninja.setAngle(0) });
            this.time.delayedCall(slashMs, () => {
                this.leap(this.ninja, this.ninjaHome.x, this.ninjaHome.y, 420, 40 * SU);
                this.time.delayedCall(SPLIT_PAUSE_MS, () => this.resolveCut(cuts));
            });
        });
    }

    swordFlash(gap) {
        const SU = this.SU;
        const x = this.gapX(gap);
        const g = this.add.graphics().setDepth(45);
        g.lineStyle(14 * SU, 0xffffff, 0.35).lineBetween(x + 40 * SU, this.logY - this.logH, x - 40 * SU, this.logY + this.logH);
        g.lineStyle(5 * SU, 0xffffff, 1).lineBetween(x + 40 * SU, this.logY - this.logH, x - 40 * SU, this.logY + this.logH);
        this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
    }

    resolveCut(cuts) {
        const wrong = cuts.filter((gap) => !this.correctGaps.has(gap));
        const missing = [...this.correctGaps].filter((gap) => !this.cuts.has(gap));
        if (wrong.length === 0 && missing.length === 0) {
            if (this.tries === 0) this.firstTry++;
            this.splitLog();
            return;
        }
        this.tries++;

        // Sword bounces off cuts that split a sound; those lines go red and vanish
        wrong.forEach((gap) => {
            this.cuts.delete(gap);
            const line = this.cutLines.get(gap);
            this.cutLines.delete(gap);
            this.tweens.killTweensOf(line);
            line.clear();
            line.lineStyle(5 * this.SU, COLORS.wrong, 1).lineBetween(
                this.gapX(gap), this.logY - this.logH * 0.65, this.gapX(gap), this.logY + this.logH * 0.65
            );
            this.popText(this.gapX(gap), this.logY - this.logH * 0.9, 'clink!', '#e5484d');
            this.tweens.add({ targets: line, alpha: 0, delay: 500, duration: 400, onComplete: () => line.destroy() });
        });

        // Gentle shake of the log, then try again
        this.tweens.add({ targets: this.log, x: this.log.x + 6 * this.SU, duration: 50, yoyo: true, repeat: 3 });
        const message = wrong.length ? 'That cut split a sound!' : 'Some sounds are still stuck together!';
        this.flashPrompt(message);
        this.time.delayedCall(400, () => this.speakWord(0.55));
        if (this.tries >= HINT_AFTER_TRIES) this.hintMarks.forEach((m) => m.setVisible(true));
        this.time.delayedCall(900, () => {
            this.busy = false;
            this.goButton.setAlpha(1);
        });
    }

    /** The log falls apart along the cuts; each piece drops into the river as a stone. */
    splitLog() {
        const SU = this.SU;
        const W = this.scale.width;
        this.tweens.killTweensOf(this.log);
        this.log.destroy();
        this.cutLines.forEach((line) => line.destroy());
        this.hintMarks.forEach((m) => m.setVisible(false));

        // Pieces in the same place as the log, one per sound
        const k = this.sounds.length;
        let letter = 0;
        this.stones = [];
        this.sounds.forEach((sound, i) => {
            const piece = this.makeLogPiece(letter, letter + sound.length, this.logX + letter * this.cellW);
            this.roundObjects.push(piece);
            letter += sound.length;

            const stoneX = this.bankL + ((i + 1) * (this.bankR - this.bankL)) / (k + 1);
            const stone = this.makeStone(stoneX, sound);
            this.stones.push(stone);

            // Nudge apart, then fall to the stone's spot
            const spread = (i - (k - 1) / 2) * 14 * SU;
            this.tweens.add({ targets: piece, x: piece.x + spread, duration: 180, ease: 'Quad.Out' });
            this.tweens.add({
                targets: piece,
                x: stoneX,
                y: this.waterY + 20 * SU,
                angle: Phaser.Math.Between(-20, 20),
                alpha: 0.2,
                delay: 250 + i * 160,
                duration: 420,
                ease: 'Quad.In',
                onComplete: () => {
                    piece.setVisible(false);
                    this.splash(stoneX, this.waterY);
                    this.tweens.add({ targets: stone, scale: 1, duration: 300, ease: 'Back.Out' });
                },
            });
        });

        this.prompt.setText('');
        const landed = 250 + (k - 1) * 160 + 420 + 400;
        this.time.delayedCall(landed, () => this.crossRiver(0));
    }

    makeStone(x, sound) {
        const SU = this.SU;
        const w = Math.max(70 * SU, this.cellW * sound.length * 0.9);
        const c = this.add.container(x, this.waterY + 4 * SU).setDepth(8).setScale(0);
        const glow = this.add.graphics();
        glow.fillStyle(COLORS.cut, 0.6).fillEllipse(0, 0, w * 1.25, 46 * SU);
        glow.setVisible(false);
        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.15).fillEllipse(0, 8 * SU, w, 30 * SU);
        g.fillStyle(COLORS.stone, 1).fillEllipse(0, 2 * SU, w, 34 * SU);
        g.fillStyle(COLORS.stoneTop, 1).fillEllipse(0, -3 * SU, w * 0.86, 24 * SU);
        const label = this.add.text(0, -4 * SU, sound, {
            fontFamily: FONT,
            fontSize: `${Math.round(26 * SU)}px`,
            fontStyle: 'bold',
            color: '#3a4450',
        }).setOrigin(0.5);
        c.add([glow, g, label]);
        c.glow = glow;
        c.label = label;
        c.sound = sound;
        this.roundObjects.push(c);
        return c;
    }

    splash(x, y) {
        const SU = this.SU;
        const ring = this.add.graphics({ x, y }).setDepth(20);
        ring.lineStyle(3 * SU, 0xffffff, 0.9).strokeEllipse(0, 0, 40 * SU, 12 * SU);
        this.tweens.add({ targets: ring, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
        for (let i = 0; i < 6; i++) {
            const drop = this.add.graphics({ x, y }).setDepth(20);
            drop.fillStyle(0xffffff, 1).fillCircle(0, 0, 4 * SU);
            const dx = Phaser.Math.Between(-30, 30) * SU;
            this.tweens.add({ targets: drop, x: x + dx, y: y - Phaser.Math.Between(25, 50) * SU, duration: 220, ease: 'Quad.Out', yoyo: true, onComplete: () => drop.destroy() });
        }
    }

    // --- The cross --------------------------------------------------------

    /** Hop stone to stone, one sound per hop, then up onto the far bank. */
    crossRiver(i) {
        const SU = this.SU;
        if (i === this.stones.length) {
            const W = this.scale.width;
            this.leap(this.ninja, W * 0.92, this.groundY, 450, 70 * SU, () => {
                this.speak(this.word, 0.8);
                this.popText(W * 0.92, this.groundY - 120 * SU, this.word, '#2f5f8a', 40);
                this.time.delayedCall(1400, () => this.nextWord());
            });
            return;
        }

        const stone = this.stones[i];
        this.leap(this.ninja, stone.x, this.waterY - 6 * SU, 380, 70 * SU, () => {
            stone.glow.setVisible(true);
            this.tweens.add({ targets: stone, y: stone.y + 6 * SU, duration: 90, yoyo: true });
            this.tweens.add({ targets: stone.label, scale: 1.4, duration: 150, yoyo: true });
            this.speak(SOUND_SPEECH[stone.sound] || stone.sound, 0.9);
            this.popText(stone.x, this.waterY - 130 * SU, `${stone.sound}!`, '#d9443a', 34);
            this.time.delayedCall(HOP_MS - 380, () => this.crossRiver(i + 1));
        });
    }

    nextWord() {
        this.wordIndex++;
        if (this.wordIndex >= this.words.length) {
            this.advanceTracker(() => this.time.delayedCall(300, () => this.showResults()));
            return;
        }
        this.advanceTracker();
        // Puff back to the start bank
        this.tweens.add({
            targets: this.ninja,
            alpha: 0,
            duration: 200,
            onComplete: () => this.startRound(),
        });
    }

    showResults() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = this.SU;
        this.busy = true;
        if (this.goButton) this.goButton.setVisible(false);

        const n = this.words.length;
        const stars = this.practice ? 0 : starsForRun(this.firstTry, n);
        const result = recordRun(this.river.id, stars, this.practice);
        const next = RIVERS[this.riverIndex + 1];
        const promoted = result.beltAfter > result.beltBefore;

        this.add.rectangle(0, 0, W, H, 0x000000, 0.4).setOrigin(0, 0).setDepth(60).setInteractive();
        const cardW = Math.min(460 * SU, W * 0.92);
        const cardH = (promoted ? 400 : 350) * SU;
        const cx = W / 2;
        const top = H / 2 - cardH / 2;
        const card = this.add.graphics().setDepth(61);
        card.fillStyle(0xffffff, 1).fillRoundedRect(cx - cardW / 2, top, cardW, cardH, 24 * SU);
        card.lineStyle(5 * SU, 0x2f5f8a, 1).strokeRoundedRect(cx - cardW / 2, top, cardW, cardH, 24 * SU);

        const text = (y, value, size, color, style = 'bold') => this.add.text(cx, y, value, {
            fontFamily: FONT, fontSize: `${Math.round(size * SU)}px`, fontStyle: style, color, align: 'center',
        }).setOrigin(0.5).setDepth(62);

        let y = top + 42 * SU;
        text(y, this.practice ? 'Practice complete!' : this.doneTitle(), 32, ART.ink);
        y += 34 * SU;
        text(y, `${this.river.name} · ${this.river.sound}`, 18, '#6a7a8a', 'normal');
        y += 50 * SU;

        if (!this.practice) {
            // Stars pop in one at a time over an empty row
            const starR = 26 * SU;
            const empty = this.add.graphics().setDepth(62);
            drawStarRow(empty, cx, y, starR, 0);
            for (let i = 0; i < stars; i++) {
                const star = this.add.graphics({ x: cx + (i - 1) * starR * 2.3, y }).setDepth(63).setScale(0);
                fillStar(star, 0, 0, starR, ART.star);
                this.tweens.add({ targets: star, scale: 1, delay: 300 + i * 300, duration: 300, ease: 'Back.Out' });
            }
            y += 48 * SU;
            text(y, `First try: ${this.firstTry} / ${n}`, 20, '#3a4450');
            y += 32 * SU;
        }

        // What this run means for moving on
        let status = '';
        let statusColor = '#2f7a3a';
        if (result.newlyCleared && next) status = `Next river open: ${next.sound}!`;
        else if (result.newlyCleared) status = 'Every river crossed!';
        else if (!result.cleared && result.offerPractice) status = 'Try a practice crossing to move on';
        else if (!result.cleared) {
            status = `Get ${PASS_STARS}★ to open the next river`;
            statusColor = '#d9443a';
        }
        if (status) {
            text(y, status, 19, statusColor);
            y += 34 * SU;
        }

        if (promoted) {
            const belt = BELTS[result.beltAfter];
            const g = this.add.graphics().setDepth(62);
            g.fillStyle(belt.color, 1).fillRoundedRect(cx - 70 * SU, y - 8 * SU, 140 * SU, 16 * SU, 4 * SU);
            g.lineStyle(2 * SU, 0x000000, 0.25).strokeRoundedRect(cx - 70 * SU, y - 8 * SU, 140 * SU, 16 * SU, 4 * SU);
            const banner = text(y + 30 * SU, `${belt.name} belt!`, 26, ART.ink).setScale(0);
            this.tweens.add({ targets: banner, scale: 1, delay: 1100, duration: 400, ease: 'Back.Out' });
            y += 60 * SU;
        }

        // Buttons: replay, then the next step, then back to the map
        const buttons = [['Play Again', () => this.scene.restart({ riverIndex: this.riverIndex })]];
        if (result.offerPractice) {
            buttons.push(['Practice', () => this.scene.restart({ riverIndex: this.riverIndex, practice: true })]);
        } else if (result.cleared && next) {
            buttons.push(['Next River', () => this.scene.start(sceneFor(next), { riverIndex: this.riverIndex + 1 })]);
        }
        buttons.push(['Rivers', () => this.exitToMenu()]);
        const buttonY = top + cardH - 42 * SU;
        const spacing = cardW / buttons.length;
        buttons.forEach(([label, onClick], i) => {
            makeButton(this, cx - cardW / 2 + spacing * (i + 0.5), buttonY, label, SU * 0.9, onClick).setDepth(64);
        });
    }

    // --- Helpers ----------------------------------------------------------

    doneTitle() {
        return 'River crossed!';
    }

    /** Jump in an arc to (x, y), peaking `height` above the straight line between the ends. */
    leap(target, x, y, duration, height, onComplete) {
        const fromX = target.x;
        const fromY = target.y;
        this.tweens.addCounter({
            from: 0,
            to: 1,
            duration,
            ease: 'Sine.InOut',
            onUpdate: (tw) => {
                const t = tw.getValue();
                const lift = height * 4 * t * (1 - t);
                target.setPosition(Phaser.Math.Linear(fromX, x, t), Phaser.Math.Linear(fromY, y, t) - lift);
            },
            onComplete,
        });
    }

    popText(x, y, value, color, size = 26) {
        const t = this.add.text(x, y, value, {
            fontFamily: FONT,
            fontSize: `${Math.round(size * this.SU)}px`,
            fontStyle: 'bold',
            color,
            stroke: '#ffffff',
            strokeThickness: Math.max(3, Math.round(5 * this.SU)),
        }).setOrigin(0.5).setDepth(55).setScale(0.5);
        this.tweens.add({ targets: t, scale: 1, duration: 200, ease: 'Back.Out' });
        this.tweens.add({ targets: t, y: y - 30 * this.SU, alpha: 0, delay: 600, duration: 400, onComplete: () => t.destroy() });
    }

    flashPrompt(message) {
        this.prompt.setText(message);
        this.tweens.add({ targets: this.prompt, scale: { from: 1.15, to: 1 }, duration: 250, ease: 'Back.Out' });
    }

    speakWord(rate = 0.8) {
        if (!this.word) return;
        this.tweens.add({ targets: this.listenButton, scale: { from: 1.12, to: 1 }, duration: 250 });
        this.speak(this.word, rate);
    }

    speak(text, rate) {
        if (!this.hasSpeech) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = rate;
        window.speechSynthesis.speak(utterance);
    }

    exitToMenu() {
        this.scene.start('SoundSlashMapScene');
    }
}
