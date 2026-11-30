import { RIVERS, SOUND_SPEECH } from '../data/rivers.js';
import { VOWELS, makeWords, consonantStars } from '../data/nonsense.js';
import { BELTS, RUN_LENGTH, loadProgress, totalStars, beltIndex, stripes } from '../progress.js';
import { FONT, ART, makeNinja } from '../art.js';
import SoundSlashScene from './SoundSlashScene.js';

// Star Wall: hear a made-up word, then throw letter stars at the castle wall to spell
// it, one star per sound. Only the right star sticks; a wrong one clinks off. When the
// word is spelled the ninja climbs the stars, saying one sound per star. Shares the
// tracker, results card and helpers with the river scene.
const HINT_AFTER_MISSES = 2;        // misses on one letter before its star glows
const SPEAK_DELAY_MS = 600;
const THROW_MS = 320;
const CLIMB_MS = 420;

const COLORS = {
    skyTop: 0xbfe6ff,
    skyBottom: 0xeaf7ff,
    hills: 0x9fd77c,
    grass: 0x6fbf4f,
    dirt: 0x8a5a3b,
    stone: 0xb9b2a6,
    stoneDark: 0x968e82,
    plaster: 0xf5f1e6,
    roof: 0x3b4a5c,
    spot: 0xffffff,
    steel: 0x9aa4ad,
    steelDark: 0x6f7a85,
    mat: 0x7a4a24,
    matTop: 0xa86d3c,
    hint: 0xffe066,
    wrong: '#e5484d',
};

export default class StarWallScene extends SoundSlashScene {
    constructor() {
        super({ key: 'SoundSlashWallScene' });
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

        this.groundY = H * 0.66;
        this.wall = { left: W * 0.56, right: W * 0.84, top: H * 0.26 };
        this.starR = Math.min(34 * SU, ((W * 0.94) / 10) * 0.46);

        this.words = makeWords(this.river.level, RUN_LENGTH);
        this.wordIndex = 0;
        this.firstTry = 0;
        this.roundObjects = [];
        this.hasSpeech = 'speechSynthesis' in window;

        this.drawScene(W, H);
        this.createHud(W, H);
        const stars = totalStars(loadProgress());
        this.ninjaHome = { x: W * 0.22, y: this.groundY };
        this.ninja = makeNinja(this, this.ninjaHome.x, this.ninjaHome.y, SU, BELTS[beltIndex(stars)].color, stripes(stars))
            .setDepth(30);
        this.createTracker(W, BELTS[beltIndex(stars)].color, stripes(stars));

        this.input.keyboard.on('keydown-ESC', () => this.exitToMenu());
        this.input.keyboard.on('keydown-SPACE', () => this.speakWord());
        // Typing a letter throws its star
        this.input.keyboard.on('keydown', (event) => {
            const star = (this.pouch || []).find((s) => s.letter === event.key.toLowerCase());
            if (star) this.throwStar(star);
        });
        this.events.once('shutdown', () => this.hasSpeech && window.speechSynthesis.cancel());

        this.startRound();
    }

    drawScene(W, H) {
        const SU = this.SU;
        const { left, right, top } = this.wall;
        const g = this.add.graphics();

        // Sky (solid first: the canvas renderer ignores gradients)
        g.fillStyle(COLORS.skyTop, 1).fillRect(0, 0, W, this.groundY);
        g.fillGradientStyle(COLORS.skyTop, COLORS.skyTop, COLORS.skyBottom, COLORS.skyBottom, 1);
        g.fillRect(0, 0, W, this.groundY);
        g.fillStyle(COLORS.hills, 1);
        g.fillEllipse(W * 0.25, this.groundY, W * 0.8, H * 0.25);
        g.fillEllipse(W * 0.85, this.groundY, W * 0.6, H * 0.2);

        // Castle wall: stone blocks under a white plaster band and a tiled roof cap
        g.fillStyle(COLORS.stone, 1).fillRect(left, top, right - left, this.groundY - top);
        const rowH = 28 * SU;
        const blockW = 56 * SU;
        g.lineStyle(Math.max(1, 2 * SU), COLORS.stoneDark, 1);
        for (let y = this.groundY, row = 0; y > top + 30 * SU; y -= rowH, row++) {
            g.lineBetween(left, y, right, y);
            for (let x = left + (row % 2 ? blockW / 2 : blockW); x < right; x += blockW) {
                g.lineBetween(x, y, x, Math.max(y - rowH, top + 30 * SU));
            }
        }
        g.fillStyle(COLORS.plaster, 1).fillRect(left, top, right - left, 30 * SU);
        g.fillStyle(COLORS.roof, 1);
        g.fillPoints([
            { x: left - 14 * SU, y: top + 4 * SU }, { x: right + 14 * SU, y: top + 4 * SU },
            { x: right + 4 * SU, y: top - 10 * SU }, { x: left - 4 * SU, y: top - 10 * SU },
        ], true);
        g.fillTriangle(left - 14 * SU, top + 4 * SU, left - 20 * SU, top - 4 * SU, left - 6 * SU, top);
        g.fillTriangle(right + 14 * SU, top + 4 * SU, right + 20 * SU, top - 4 * SU, right + 6 * SU, top);

        // Ground, then the wooden mat the stars rest on
        g.fillStyle(COLORS.dirt, 1).fillRect(0, this.groundY, W, H - this.groundY);
        g.fillStyle(COLORS.grass, 1).fillRect(0, this.groundY - 8 * SU, W, 14 * SU);
        const matTop = H * 0.71;
        g.fillStyle(COLORS.mat, 1).fillRoundedRect(W * 0.02, matTop + 4 * SU, W * 0.96, H - matTop - 6 * SU, 16 * SU);
        g.fillStyle(COLORS.matTop, 1).fillRoundedRect(W * 0.02, matTop, W * 0.96, H - matTop - 10 * SU, 16 * SU);
        g.setDepth(0);
    }

    startRound() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = this.SU;
        this.roundObjects.forEach((o) => o.destroy());
        this.roundObjects = [];
        this.hintGlow = null;

        this.letters = this.words[this.wordIndex];
        this.word = this.letters.join('');
        this.slot = 0;
        this.misses = 0;
        this.slotMisses = 0;
        this.busy = false;

        // Foothold spots rising up the wall, one per sound
        const { left, right, top } = this.wall;
        const n = this.letters.length;
        this.spots = this.letters.map((_, i) => {
            const x = left + ((i + 1) / (n + 1)) * (right - left);
            const y = this.groundY - ((i + 1) / (n + 1)) * (this.groundY - top - 30 * SU);
            const ring = this.add.graphics({ x, y }).setDepth(5);
            ring.lineStyle(Math.max(2, 3 * SU), COLORS.spot, 0.8).strokeCircle(0, 0, this.starR);
            ring.setAlpha(0.35);
            this.roundObjects.push(ring);
            return { x, y, ring };
        });

        // The pouch: all 15 stars look alike and are jumbled, vowels and consonants mixed
        const letters = Phaser.Utils.Array.Shuffle([...VOWELS, ...consonantStars(this.letters)]);
        const spacing = Math.min(76 * SU, (W * 0.94) / 10);
        const row = (rowLetters, y) => rowLetters.map((letter, i) => {
            const x = W / 2 + (i - (rowLetters.length - 1) / 2) * spacing;
            const star = this.makeLetterStar(x, y, letter).setDepth(39);
            this.makePouchStar(star);
            return star;
        });
        this.pouch = [...row(letters.slice(0, 8), H * 0.785), ...row(letters.slice(8), H * 0.91)];
        this.pouch.forEach((star, i) => {
            star.setScale(0);
            this.tweens.add({ targets: star, scale: 1, delay: i * 25, duration: 250, ease: 'Back.Out' });
            this.tweens.add({ targets: star.blade, angle: { from: -180, to: 0 }, delay: i * 25, duration: 400 });
        });

        this.prompt.setText(this.practice ? 'Practice: throw the glowing stars!' : 'Listen, then throw stars to spell it!');
        this.ninja.setPosition(this.ninjaHome.x, this.ninjaHome.y).setAlpha(1);
        this.lightSpot();
        this.time.delayedCall(SPEAK_DELAY_MS, () => this.speakWord());
    }

    /** A ninja star with a letter in the middle. The blade can spin while the letter stays upright. */
    makeLetterStar(x, y, letter) {
        const r = this.starR;
        const c = this.add.container(x, y);
        const blade = this.add.graphics();
        const points = (radius, dy = 0) => {
            const pts = [];
            for (let i = 0; i < 8; i++) {
                const len = i % 2 ? radius * 0.42 : radius;
                const a = -Math.PI / 2 + (i * Math.PI) / 4;
                pts.push({ x: Math.cos(a) * len, y: Math.sin(a) * len + dy });
            }
            return pts;
        };
        blade.fillStyle(COLORS.steelDark, 1).fillPoints(points(r, 3 * this.SU), true);
        blade.fillStyle(COLORS.steel, 1).fillPoints(points(r), true);
        const face = this.add.graphics();
        face.fillStyle(0xffffff, 1).fillCircle(0, 0, r * 0.52);
        const label = this.add.text(0, 0, letter, {
            fontFamily: FONT,
            fontSize: `${Math.round(r * 0.85)}px`,
            fontStyle: 'bold',
            color: '#2f3a48',
        }).setOrigin(0.5, 0.55);
        c.add([blade, face, label]);
        c.blade = blade;
        c.letter = letter;
        this.roundObjects.push(c);
        return c;
    }

    /** Press to pick up, release on the same star to throw; slide off to cancel. */
    makePouchStar(star) {
        const r = this.starR;
        star.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
        star.on('pointerdown', () => {
            star.pressed = true;
            star.setScale(0.88);
        });
        star.on('pointerout', () => {
            star.pressed = false;
            star.setScale(1);
        });
        star.on('pointerup', () => {
            if (!star.pressed) return;
            star.pressed = false;
            star.setScale(1);
            this.throwStar(star);
        });
    }

    /** The spot for the next sound glows; the others stay faint. */
    lightSpot() {
        this.spots.forEach((spot, i) => {
            this.tweens.killTweensOf(spot.ring);
            spot.ring.setAlpha(i < this.slot ? 0 : 0.35).setScale(1);
        });
        const spot = this.spots[this.slot];
        if (!spot) return;
        spot.ring.setAlpha(1);
        this.tweens.add({ targets: spot.ring, scale: 1.15, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

        if (this.hintGlow) this.hintGlow.destroy();
        this.hintGlow = null;
        if (this.practice) this.showHint();
    }

    /** Glow behind the star for the current sound. */
    showHint() {
        if (this.hintGlow) return;
        const star = this.pouch.find((s) => s.letter === this.letters[this.slot]);
        if (!star) return;
        const glow = this.add.graphics({ x: star.x, y: star.y }).setDepth(38);
        glow.fillStyle(COLORS.hint, 0.85).fillCircle(0, 0, this.starR * 1.3);
        this.tweens.add({ targets: glow, scale: 1.15, alpha: 0.5, duration: 450, yoyo: true, repeat: -1 });
        this.roundObjects.push(glow);
        this.hintGlow = glow;
    }

    // --- Throwing ---------------------------------------------------------

    throwStar(source) {
        if (this.busy || this.slot >= this.letters.length) return;
        this.busy = true;
        const SU = this.SU;
        const spot = this.spots[this.slot];
        const correct = source.letter === this.letters[this.slot];

        // The pouch keeps its star: a fresh copy leaves the ninja's hand
        this.tweens.add({ targets: this.ninja, angle: 14, duration: 90, yoyo: true });
        const star = this.makeLetterStar(this.ninja.x + 24 * SU, this.ninja.y - 64 * SU, source.letter)
            .setDepth(35).setScale(0.8);
        this.tweens.add({ targets: star.blade, angle: 900, duration: THROW_MS });
        this.tweens.add({
            targets: star,
            x: spot.x,
            y: spot.y,
            scale: 1,
            duration: THROW_MS,
            ease: 'Quad.Out',
            onComplete: () => (correct ? this.stick(star, spot) : this.bounce(star, source)),
        });
    }

    stick(star, spot) {
        const SU = this.SU;
        star.setDepth(10);
        star.blade.setAngle(0);
        this.tweens.add({ targets: star, scale: { from: 1.25, to: 1 }, duration: 160, ease: 'Back.Out' });
        this.tweens.add({ targets: star, x: star.x + 3 * SU, duration: 40, yoyo: true, repeat: 2 });
        this.speak(SOUND_SPEECH[star.letter] || star.letter, 0.9);
        this.popText(spot.x, spot.y - 46 * SU, `${star.letter}!`, '#d9443a', 30);
        this.stuck = this.slot === 0 ? [star] : [...this.stuck, star];

        this.slot++;
        this.slotMisses = 0;
        this.lightSpot();
        if (this.slot < this.letters.length) {
            this.busy = false;
            return;
        }
        if (this.misses === 0) this.firstTry++;
        this.prompt.setText('');
        this.time.delayedCall(500, () => this.climb(0));
    }

    bounce(star, source) {
        const SU = this.SU;
        this.popText(star.x, star.y - 40 * SU, 'clink!', COLORS.wrong);
        this.tweens.add({ targets: star.blade, angle: -540, duration: 600 });
        this.tweens.add({
            targets: star,
            x: star.x - 70 * SU,
            y: this.groundY,
            alpha: 0,
            duration: 600,
            ease: 'Quad.In',
            onComplete: () => star.destroy(),
        });
        this.tweens.add({ targets: source, x: source.x + 5 * SU, duration: 50, yoyo: true, repeat: 3 });

        this.misses++;
        this.slotMisses++;
        if (this.slotMisses >= HINT_AFTER_MISSES) {
            this.showHint();
            this.flashPrompt('Try the glowing star!');
        } else {
            this.flashPrompt('Listen again!');
            this.time.delayedCall(250, () => this.speakWord());
        }
        this.time.delayedCall(250, () => { this.busy = false; });
    }

    // --- The climb --------------------------------------------------------

    /** Star to star, one sound per star, then up onto the top of the wall. */
    climb(i) {
        const SU = this.SU;
        if (i === this.stuck.length) {
            const { left, right, top } = this.wall;
            const x = left + (right - left) * 0.88;
            this.leap(this.ninja, x, top - 8 * SU, 450, 50 * SU, () => {
                this.speak(this.word, 0.8);
                this.popText(x, top - 130 * SU, this.word, ART.ink, 40);
                this.time.delayedCall(1400, () => this.nextWord());
            });
            return;
        }

        const star = this.stuck[i];
        this.leap(this.ninja, star.x, star.y - this.starR * 0.4, CLIMB_MS, 45 * SU, () => {
            this.tweens.add({ targets: star, y: star.y + 4 * SU, duration: 90, yoyo: true });
            this.speak(SOUND_SPEECH[star.letter] || star.letter, 0.9);
            this.popText(star.x - 50 * SU, star.y - 70 * SU, `${star.letter}!`, '#d9443a', 34);
            this.time.delayedCall(260, () => this.climb(i + 1));
        });
    }

    /**
     * Made-up words are said sound by sound, then blended ("zzz… ih… buh… zib"):
     * the browser voice is unreliable on words it doesn't know. Replace with recordings later.
     */
    speakWord() {
        if (!this.word) return;
        this.tweens.add({ targets: this.listenButton, scale: { from: 1.12, to: 1 }, duration: 250 });
        if (!this.hasSpeech) return;
        window.speechSynthesis.cancel();
        [...this.letters.map((l) => SOUND_SPEECH[l] || l), this.word].forEach((text) => {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-US';
            utterance.rate = 0.8;
            window.speechSynthesis.speak(utterance);
        });
    }

    doneTitle() {
        return 'Wall climbed!';
    }
}
