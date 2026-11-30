import { COURSES } from '../data/words.js';
import { loadStars, saveStars, STARS_TO_UNLOCK } from '../progress.js';
import { INGREDIENTS } from '../ingredients.js';
import {
    drawSushiShop, drawStarRow, fillStar, makeButton, SUSHI_COLORS, FONT,
} from '../sushiBackground.js';

const COURSE_LENGTH = 10;           // words per omakase run
const MAX_TRAY_SIZE = 7;            // widest tray any course uses; sets piece size so it stays the same across courses
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

// Letters young readers mix up; easy courses keep these off the tray as distractors
const LOOKALIKES = ['bdpq', 'mnu', 'ilj', 'gq', 'vw'];
const SPEAK_DELAY_MS = 500;         // pause before the word is read at round start
const NEXT_ROUND_MS = 2000;         // how long the finished roll shows before the next word
const WRONG_TAP_COOLDOWN_MS = 600;  // tray rests briefly after a wrong tap so guessing can't be rapid-fire
const REPLAY_DELAY_MS = 250;        // pause after a wrong tap before the word is read again, slowly
const SPEECH_RATE = 0.8;
const SLOW_SPEECH_RATE = 0.55;

// Max mistakes over the whole run for each star rating (anything more is 1 star)
const THREE_STAR_MISTAKES = 2;
const TWO_STAR_MISTAKES = 5;

const COLORS = {
    board: 0xe2b77f,
    boardEdge: 0xc4945a,
    mat: 0xd8c48a,
    matLine: 0xb9a466,
};

export default class PlayScene extends Phaser.Scene {
    // Kaiten mode extends this scene and passes its own key
    constructor(key = 'SushiPlayScene') {
        super({ key });
    }

    init(data) {
        this.courseIndex = COURSES.findIndex((c) => c.id === (data && data.courseId));
    }

    create() {
        // Entered directly (e.g. from the top-level menu) — go pick a course first
        if (this.courseIndex < 0) {
            this.scene.start('SushiStartScene');
            return;
        }
        this.course = COURSES[this.courseIndex];

        const W = this.scale.width;
        const H = this.scale.height;
        this.SU = Math.min(W / 800, H / 600);
        this.pieceR = Math.min(34 * this.SU, W / (MAX_TRAY_SIZE * 2.8));
        this.traySize = Math.min(this.course.traySize, MAX_TRAY_SIZE);

        this.words = Phaser.Utils.Array.Shuffle([...this.course.words]).slice(0, COURSE_LENGTH);
        this.wordIndex = 0;
        this.mistakes = 0;
        this.correctTaps = 0;
        this.word = null;
        this.roundObjects = [];

        drawSushiShop(this, W, H, this.SU, 0.36);
        this.drawBoard(W, H);
        this.createHud(W, H);

        this.input.keyboard.on('keydown-ESC', () => this.exitTo('SushiStartScene'));
        this.input.keyboard.on('keydown-SPACE', () => this.speakWord());
        this.events.once('shutdown', () => this.hasSpeech && window.speechSynthesis.cancel());

        this.startRound();
    }

    /** Serving board the letter pieces sit on. */
    drawBoard(W, H) {
        const SU = this.SU;
        const boardW = Math.min(W * 0.94, this.pieceR * 2.6 * this.traySize + 40 * SU);
        const boardH = this.pieceR * 3.4;
        this.trayY = H * 0.8;

        const g = this.add.graphics();
        g.fillStyle(COLORS.boardEdge, 1);
        g.fillRoundedRect(W / 2 - boardW / 2, this.trayY - boardH / 2 + 8 * SU, boardW, boardH, 14 * SU);
        g.fillStyle(COLORS.board, 1);
        g.fillRoundedRect(W / 2 - boardW / 2, this.trayY - boardH / 2, boardW, boardH, 14 * SU);

        // Board-colored shade over the pieces while the tray rests after a wrong tap
        this.trayShade = this.add.graphics().setDepth(11).setAlpha(0);
        this.trayShade.fillStyle(COLORS.board, 0.6);
        this.trayShade.fillRoundedRect(W / 2 - boardW / 2, this.trayY - boardH / 2, boardW, boardH, 14 * SU);
    }

    createHud(W, H) {
        const SU = this.SU;
        const hudStyle = {
            fontFamily: FONT,
            fontSize: `${Math.round(24 * SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
        };

        const back = this.add.text(16 * SU, 12 * SU, '← Courses', hudStyle)
            .setInteractive({ useHandCursor: true })
            .setDepth(40);
        back.on('pointerdown', () => this.exitTo('SushiStartScene'));

        this.progressText = this.add.text(W - 16 * SU, 12 * SU, '', hudStyle)
            .setOrigin(1, 0)
            .setDepth(40);

        // Listen button: red plate with a speaker glyph
        const r = 38 * SU;
        const pos = this.listenButtonPosition(W, H);
        this.listenButton = this.add.container(pos.x, pos.y).setDepth(30);
        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.15).fillCircle(0, 4 * SU, r);
        g.fillStyle(SUSHI_COLORS.red, 1).fillCircle(0, 0, r);
        g.fillStyle(0xffffff, 1);
        g.fillRect(-r * 0.45, -r * 0.18, r * 0.25, r * 0.36);
        g.fillTriangle(-r * 0.22, -r * 0.18, -r * 0.22, r * 0.18, 0.05 * r, 0);
        g.fillTriangle(-r * 0.22, -r * 0.18, 0.05 * r, -r * 0.45, 0.05 * r, r * 0.45);
        g.fillTriangle(-r * 0.22, r * 0.18, 0.05 * r, -r * 0.45, 0.05 * r, r * 0.45);
        g.lineStyle(Math.max(2, 4 * SU), 0xffffff, 1);
        g.beginPath();
        g.arc(0.05 * r, 0, r * 0.3, -0.8, 0.8);
        g.strokePath();
        g.beginPath();
        g.arc(0.05 * r, 0, r * 0.52, -0.8, 0.8);
        g.strokePath();
        this.listenButton.add(g);
        this.listenButton.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
        this.listenButton.on('pointerdown', () => this.speakWord());

        // Without speech support the word is shown instead of read aloud
        this.hasSpeech = 'speechSynthesis' in window;
        this.wordHint = this.add.text(pos.x + r * 1.5, pos.y, '', {
            fontFamily: FONT,
            fontSize: `${Math.round(30 * SU)}px`,
            fontStyle: 'bold',
            color: '#7a3b1f',
        }).setOrigin(0, 0.5).setDepth(30);
    }

    listenButtonPosition(W, H) {
        return { x: W / 2, y: H * 0.2 };
    }

    startRound() {
        this.roundObjects.forEach((o) => o.destroy());
        this.roundObjects = [];

        this.word = this.words[this.wordIndex];
        this.progress = 0;
        this.wordMistakes = 0;
        this.clearTrayRest();
        this.busy = false;
        this.placed = [];

        this.progressText.setText(`${this.wordIndex + 1} / ${this.words.length}`);
        this.wordHint.setText(this.hasSpeech ? '' : this.word);

        this.buildMat();
        this.buildTray();

        this.speakTimer = this.time.delayedCall(SPEAK_DELAY_MS, () => this.speakWord());
    }

    matCenterY(H) {
        return H * 0.52;
    }

    /** Bamboo mat with a rice-covered nori sheet and one slot per letter. */
    buildMat() {
        const W = this.scale.width;
        const H = this.scale.height;
        const r = this.pieceR;
        const n = this.word.length;
        const slotGap = r * 2;
        const sheetW = n * slotGap + r * 0.8;
        const sheetH = r * 2.4;
        const matW = sheetW + r * 1.2;
        const matH = sheetH + r * 1.0;

        this.matY = this.matCenterY(H);
        this.sheetW = sheetW;
        this.sheetH = sheetH;
        this.mat = this.add.container(W / 2, this.matY).setDepth(5).setAlpha(0).setScale(0.92);
        this.roundObjects.push(this.mat);
        this.tweens.add({ targets: this.mat, alpha: 1, scale: 1, duration: 250, ease: 'Quad.Out' });

        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.15).fillRect(-matW / 2 + 4, -matH / 2 + 6, matW, matH);
        g.fillStyle(COLORS.mat, 1).fillRect(-matW / 2, -matH / 2, matW, matH);
        g.lineStyle(Math.max(1, 2 * this.SU), COLORS.matLine, 1);
        for (let x = -matW / 2 + 8 * this.SU; x < matW / 2; x += 8 * this.SU) {
            g.lineBetween(x, -matH / 2, x, matH / 2);
        }
        this.mat.add(g);

        this.sheet = this.add.container(0, 0);
        const s = this.add.graphics();
        s.fillStyle(SUSHI_COLORS.nori, 1).fillRect(-sheetW / 2, -sheetH / 2, sheetW, sheetH);
        s.fillStyle(SUSHI_COLORS.rice, 1).fillRect(-sheetW / 2, -sheetH / 2 + sheetH * 0.12, sheetW, sheetH * 0.76);
        s.fillStyle(SUSHI_COLORS.riceGrain, 1);
        for (let i = 0; i < n * 10; i++) {
            s.fillEllipse(
                Phaser.Math.FloatBetween(-sheetW / 2 + 4, sheetW / 2 - 4),
                Phaser.Math.FloatBetween(-sheetH * 0.36, sheetH * 0.36),
                r * 0.16, r * 0.08
            );
        }

        // Dashed slot outlines show how many letters the word has
        this.slots = [];
        s.lineStyle(Math.max(2, 3 * this.SU), 0xc9c1ad, 1);
        for (let i = 0; i < n; i++) {
            const x = (i - (n - 1) / 2) * slotGap;
            this.slots.push({ x: W / 2 + x, y: this.matY });
            const dashes = 12;
            for (let d = 0; d < dashes; d += 2) {
                s.beginPath();
                s.arc(x, 0, r * 0.8, (d / dashes) * Math.PI * 2, ((d + 1) / dashes) * Math.PI * 2);
                s.strokePath();
            }
        }
        this.sheet.add(s);
        this.mat.add(this.sheet);
    }

    /** Word letters plus distractors, each served as a different sushi ingredient. */
    buildTray() {
        const W = this.scale.width;
        const r = this.pieceR;

        const letters = [...this.word];
        const traySize = Math.max(this.traySize, letters.length);
        const pool = Phaser.Utils.Array.Shuffle([...ALPHABET].filter((c) => this.isFairDistractor(c)));
        while (letters.length < traySize) letters.push(pool.pop());
        Phaser.Utils.Array.Shuffle(letters);

        const spacing = r * 2.6;
        const startX = W / 2 - ((traySize - 1) / 2) * spacing;
        const ingredients = Phaser.Utils.Array.Shuffle([...INGREDIENTS]);

        this.pieces = letters.map((letter, i) => {
            const piece = this.makePiece(startX + i * spacing, this.trayY, letter, ingredients[i % ingredients.length]);
            // Pieces hop up onto the board one after another
            piece.container.setY(this.trayY + r * 3).setAlpha(0);
            this.tweens.add({
                targets: piece.container,
                y: this.trayY,
                alpha: 1,
                delay: i * 60,
                duration: 350,
                ease: 'Back.Out',
            });
            return piece;
        });
    }

    /** A distractor can't be in the word, and on easy courses can't look like a letter that is. */
    isFairDistractor(c) {
        if (this.word.includes(c)) return false;
        if (!this.course.easyDistractors) return true;
        return !LOOKALIKES.some((group) => group.includes(c) && [...this.word].some((w) => group.includes(w)));
    }

    makePiece(x, y, letter, ingredient) {
        const r = this.pieceR;
        const c = this.add.container(x, y).setDepth(10);
        const g = this.add.graphics();
        ingredient.draw(g, r * 1.15);

        // White badge keeps the letter readable over the ingredient's pattern
        g.fillStyle(0xffffff, 1).fillCircle(0, 0, r * 0.52);
        g.lineStyle(Math.max(2, r * 0.07), 0x3a2a1a, 0.85).strokeCircle(0, 0, r * 0.52);

        const text = this.add.text(0, 0, letter, {
            fontFamily: FONT,
            fontSize: `${Math.round(r * 0.8)}px`,
            fontStyle: 'bold',
            color: '#3a2a1a',
        }).setOrigin(0.5);

        c.add([g, text]);
        c.setSize(r * 2.4, r * 2).setInteractive({ useHandCursor: true });

        const piece = { container: c, letter, color: ingredient.color, homeX: x, homeY: y, used: false };
        c.on('pointerover', () => { if (!piece.used) c.setScale(1.08); });
        c.on('pointerout', () => { if (!piece.used) c.setScale(1); });
        c.on('pointerdown', () => this.pickPiece(piece));

        this.roundObjects.push(c);
        return piece;
    }

    pickPiece(piece) {
        if (this.busy || piece.used || this.trayResting) return;
        const c = piece.container;

        if (piece.letter !== this.word[this.progress]) {
            this.showWrong(piece);
            return;
        }

        piece.used = true;
        this.correctTaps++;
        c.disableInteractive();
        this.tweens.killTweensOf(c);
        c.setDepth(12).setAlpha(1);
        const slot = this.slots[this.progress];
        this.progress++;
        this.placed.push(piece);

        // Hop in an arc with a flip, then squash onto the rice
        const fromX = c.x;
        const fromY = c.y;
        const fromScale = c.scale;
        const arc = this.pieceR * 2.2;
        piece.hop = this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 380,
            ease: 'Sine.InOut',
            onUpdate: (tween) => {
                const t = tween.getValue();
                c.setPosition(
                    Phaser.Math.Linear(fromX, slot.x, t),
                    Phaser.Math.Linear(fromY, slot.y, t) - arc * 4 * t * (1 - t)
                );
                c.setScale(Phaser.Math.Linear(fromScale, 0.8, t));
                c.setAngle(360 * t);
            },
            onComplete: () => {
                c.setAngle(0);
                this.tweens.add({ targets: c, scaleX: 0.95, scaleY: 0.6, duration: 80, yoyo: true, ease: 'Quad.Out' });
                this.burst(slot.x, slot.y + this.pieceR * 0.4, {
                    count: 6,
                    distance: this.pieceR * 0.9,
                    size: this.pieceR * 0.1,
                    colors: [SUSHI_COLORS.rice, SUSHI_COLORS.riceGrain],
                });
            },
        });

        if (this.progress === this.word.length) {
            this.busy = true;
            this.time.delayedCall(650, () => this.rollMaki());
        }
    }

    /** Where a tray piece rests on screen. Pieces riding the Kaiten wheel override this. */
    pieceScreenPosition(piece) {
        return { x: piece.homeX, y: piece.homeY };
    }

    showWrong(piece) {
        this.mistakes++;
        this.wordMistakes++;

        const c = piece.container;
        this.tweens.killTweensOf(c);
        c.setPosition(piece.homeX, piece.homeY).setScale(1).setAlpha(1);
        this.tweens.add({
            targets: c,
            x: piece.homeX + 8 * this.SU,
            duration: 50,
            yoyo: true,
            repeat: 3,
            onComplete: () => c.setX(piece.homeX),
        });

        const at = this.pieceScreenPosition(piece);
        const cross = this.add.text(at.x, at.y - this.pieceR * 1.4, '✗', {
            fontFamily: FONT,
            fontSize: `${Math.round(this.pieceR)}px`,
            fontStyle: 'bold',
            color: '#e5484d',
            stroke: '#ffffff',
            strokeThickness: 4,
        }).setOrigin(0.5).setDepth(50);
        this.tweens.add({
            targets: cross,
            y: cross.y - 20 * this.SU,
            alpha: 0,
            duration: 600,
            onComplete: () => cross.destroy(),
        });

        // The slow replay replaces the first reading if that hasn't happened yet
        if (this.speakTimer) this.speakTimer.remove(false);
        this.restTray();
        this.replayTimer = this.time.delayedCall(REPLAY_DELAY_MS, () => this.speakWord(SLOW_SPEECH_RATE));
    }

    /** Dim the tray and ignore taps for a moment, so mashing letters is slow and thinking isn't. */
    restTray() {
        this.trayResting = true;
        this.tweens.killTweensOf(this.trayShade);
        this.tweens.add({ targets: this.trayShade, alpha: 1, duration: 120 });
        this.cooldownTimer = this.time.delayedCall(WRONG_TAP_COOLDOWN_MS, () => {
            this.trayResting = false;
            this.tweens.add({ targets: this.trayShade, alpha: 0, duration: 150 });
        });
    }

    /** Cancel any wrong-tap rest or slow replay left over from the previous word. */
    clearTrayRest() {
        if (this.cooldownTimer) this.cooldownTimer.remove(false);
        if (this.replayTimer) this.replayTimer.remove(false);
        this.trayResting = false;
        this.tweens.killTweensOf(this.trayShade);
        this.trayShade.setAlpha(0);
    }

    /** Roll the sheet up from the bottom edge into a log, then slice it. */
    rollMaki() {
        const r = this.pieceR;
        const sheetW = this.sheetW;
        const sheetH = this.sheetH;
        const pieces = this.placed.map((p) => p.container);

        // Leftover distractors sink off the board
        const leftovers = this.pieces.filter((p) => !p.used).map((p) => p.container);
        leftovers.forEach((c) => c.disableInteractive());
        this.tweens.add({ targets: leftovers, y: this.trayY + r, alpha: 0, duration: 300, ease: 'Quad.In' });

        const logH = r * 1.4;
        const log = this.add.graphics();
        log.fillStyle(SUSHI_COLORS.nori, 1).fillRoundedRect(-sheetW / 2, -logH / 2, sheetW, logH, logH / 2);
        log.fillStyle(0x3a4d40, 1).fillRoundedRect(
            -sheetW / 2 + logH * 0.3, -logH * 0.32, sheetW - logH * 0.6, logH * 0.14, logH * 0.07
        );
        this.mat.add(log);

        this.tweens.addCounter({
            from: 1,
            to: 0,
            duration: 700,
            ease: 'Sine.InOut',
            onUpdate: (tween) => {
                const s = tween.getValue();
                const edge = -sheetH / 2 + sheetH * s;    // sheet's bottom edge, rising as it rolls
                this.sheet.setScale(1, Math.max(s, 0.001));
                this.sheet.y = -sheetH / 2 + (sheetH * s) / 2;
                log.y = edge;
                log.scaleY = Phaser.Math.Linear(0.4, 1, 1 - s);
                // Ingredients disappear into the roll as the edge passes them
                const covered = Phaser.Math.Clamp((edge + r * 0.8) / (r * 1.6), 0, 1);
                pieces.forEach((c) => c.setAlpha(covered).setScale(0.8, 0.8 * covered));
            },
            onComplete: () => {
                this.tweens.add({
                    targets: log,
                    y: 0,
                    duration: 260,
                    ease: 'Back.Out',
                    onComplete: () => this.sliceLog(log, logH),
                });
            },
        });
    }

    /** A knife chops the log once between each pair of slices. */
    sliceLog(log, logH) {
        const r = this.pieceR;
        const n = this.placed.length;
        const sheetW = this.sheetW;

        const knife = this.add.graphics();
        knife.fillStyle(0x6b4423, 1).fillRoundedRect(-r * 0.16, -r * 3.2, r * 0.32, r * 1.1, r * 0.1);
        knife.fillStyle(0xdfe6ea, 1).fillTriangle(-r * 0.13, -r * 2.1, r * 0.2, -r * 2.1, r * 0.2, 0);
        knife.fillRect(-r * 0.13, -r * 2.1, r * 0.33, r * 1.6);
        knife.fillStyle(0xffffff, 0.7).fillRect(r * 0.12, -r * 2.0, r * 0.05, r * 1.6);
        knife.setAlpha(0);
        this.mat.add(knife);

        const cut = (i) => {
            if (i >= n) {
                this.tweens.add({ targets: knife, alpha: 0, duration: 120 });
                this.time.delayedCall(150, () => this.servePlate(log));
                return;
            }
            const x = -sheetW / 2 + (sheetW * i) / n;
            knife.setPosition(x, -logH * 0.6).setAlpha(1);
            this.tweens.add({
                targets: knife,
                y: logH * 0.6,
                duration: 90,
                ease: 'Quad.In',
                yoyo: true,
                onYoyo: () => {
                    // Rice-colored gap shows where the cut went through
                    log.fillStyle(SUSHI_COLORS.rice, 1).fillRect(x - 2 * this.SU, -logH / 2, 4 * this.SU, logH);
                },
                onComplete: () => cut(i + 1),
            });
        };
        cut(1);
    }

    servePlate(log) {
        const W = this.scale.width;
        const r = this.pieceR;
        this.sheet.setVisible(false);
        this.tweens.add({ targets: log, alpha: 0, duration: 150 });

        const plate = this.add.container(W / 2, this.matY).setDepth(20).setScale(0);
        const g = this.add.graphics();
        const slices = Math.max(3, this.placed.length);
        const plateW = slices * r * 1.9 + r * 1.2;
        // Words spelled with no mistakes are served on a wider gold-rimmed plate
        const perfect = this.wordMistakes === 0;
        const rimW = (perfect ? 16 : 8) * this.SU;
        g.fillStyle(0x000000, 0.18).fillEllipse(0, r * 0.9, plateW, r * 1.2);
        g.fillStyle(perfect ? SUSHI_COLORS.goldRim : SUSHI_COLORS.plateRim, 1)
            .fillEllipse(0, r * 0.2, plateW + rimW, r * 2.2 + rimW);
        if (perfect) {
            g.fillStyle(SUSHI_COLORS.goldShine, 1)
                .fillEllipse(0, r * 0.2 - r * 1.1 - rimW * 0.25, plateW * 0.5, rimW * 0.35);
        }
        g.fillStyle(SUSHI_COLORS.plate, 1).fillEllipse(0, r * 0.2, plateW, r * 2.2);
        plate.add(g);

        // One slice per letter, using each picked piece's filling; they fan out from the middle
        this.placed.forEach((p, i) => {
            const slice = this.makeSlice(p.color).setScale(0.5);
            plate.add(slice);
            this.tweens.add({
                targets: slice,
                x: (i - (this.placed.length - 1) / 2) * r * 1.9,
                scale: 1,
                delay: 150 + i * 70,
                duration: 300,
                ease: 'Back.Out',
            });
        });

        const label = this.add.text(0, -r * 1.7, this.word, {
            fontFamily: FONT,
            fontSize: `${Math.round(r * 1.3)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#7a3b1f',
            strokeThickness: Math.max(4, Math.round(r * 0.16)),
        }).setOrigin(0.5);
        plate.add(label);
        this.roundObjects.push(plate);

        this.tweens.add({ targets: plate, scale: 1, duration: 400, ease: 'Back.Out' });
        this.speakWord();
        if (this.wordMistakes === 0) this.showPerfect(W / 2, this.matY);

        this.wordIndex++;
        this.time.delayedCall(NEXT_ROUND_MS, () => {
            if (this.wordIndex < this.words.length) this.startRound();
            else this.showResults();
        });
    }

    /** One maki slice: nori ring, rice, and the ingredient's filling. */
    makeSlice(color) {
        const r = this.pieceR;
        const slice = this.add.graphics();
        slice.fillStyle(SUSHI_COLORS.nori, 1).fillCircle(0, 0, r * 0.85);
        slice.fillStyle(SUSHI_COLORS.rice, 1).fillCircle(0, 0, r * 0.7);
        slice.fillStyle(color, 1).fillCircle(0, 0, r * 0.4);
        return slice;
    }

    /** "Perfect!" pop and star sparkles for a word spelled with no mistakes. */
    showPerfect(x, y) {
        const r = this.pieceR;
        this.time.delayedCall(250, () => {
            this.burst(x, y, {
                count: 12,
                distance: r * 4,
                size: r * 0.28,
                colors: [SUSHI_COLORS.star, 0xffffff, 0xff8a5c],
                shape: 'star',
            });
        });

        const text = this.add.text(x, y - r * 3.1, 'Perfect!', {
            fontFamily: FONT,
            fontSize: `${Math.round(r * 1.1)}px`,
            fontStyle: 'bold',
            color: '#ffc83d',
            stroke: '#7a3b1f',
            strokeThickness: Math.max(4, Math.round(r * 0.16)),
        }).setOrigin(0.5).setDepth(56).setScale(0).setAngle(-8);
        this.tweens.add({ targets: text, scale: 1, angle: 0, delay: 200, duration: 350, ease: 'Back.Out' });
        this.tweens.add({
            targets: text,
            y: text.y - r * 0.6,
            alpha: 0,
            delay: 1300,
            duration: 400,
            onComplete: () => text.destroy(),
        });
    }

    /** Small shapes flying outward from (x, y) and fading — rice puffs and sparkles. */
    burst(x, y, { count, distance, size, colors, shape = 'dot', depth = 55 }) {
        for (let i = 0; i < count; i++) {
            const color = colors[i % colors.length];
            const g = this.add.graphics({ x, y }).setDepth(depth);
            if (shape === 'star') fillStar(g, 0, 0, size, color);
            else g.fillStyle(color, 1).fillCircle(0, 0, size);

            const a = (i / count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.3, 0.3);
            const d = distance * Phaser.Math.FloatBetween(0.7, 1.1);
            this.tweens.add({
                targets: g,
                x: x + Math.cos(a) * d,
                y: y + Math.sin(a) * d,
                angle: shape === 'star' ? 180 : 0,
                scale: 0.3,
                alpha: 0,
                duration: 550,
                ease: 'Quad.Out',
                onComplete: () => g.destroy(),
            });
        }
    }

    starsForRun() {
        if (this.mistakes <= THREE_STAR_MISTAKES) return 3;
        if (this.mistakes <= TWO_STAR_MISTAKES) return 2;
        return 1;
    }

    showResults() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = this.SU;

        this.roundObjects.forEach((o) => o.destroy());
        this.roundObjects = [];
        this.word = null;
        this.listenButton.disableInteractive();

        const stars = this.starsForRun();
        const prevBest = loadStars(this.course.id);
        const newBest = stars > prevBest;
        if (newBest) saveStars(this.course.id, stars);
        const nextCourse = COURSES[this.courseIndex + 1];
        const unlockedNext = nextCourse && prevBest < STARS_TO_UNLOCK && stars >= STARS_TO_UNLOCK;

        this.add.rectangle(0, 0, W, H, 0x000000, 0.45).setOrigin(0, 0).setDepth(60).setInteractive();

        const cardW = Math.min(440 * SU, W * 0.9);
        const cardH = 400 * SU;
        const cx = W / 2;
        const cy = H / 2;
        const card = this.add.graphics().setDepth(61);
        card.fillStyle(0x000000, 0.2).fillRoundedRect(cx - cardW / 2 + 6 * SU, cy - cardH / 2 + 8 * SU, cardW, cardH, 24 * SU);
        card.fillStyle(0xfff6e6, 1).fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 24 * SU);
        card.lineStyle(Math.max(3, 5 * SU), SUSHI_COLORS.noren, 1)
            .strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 24 * SU);

        const text = (y, value, size, color, style = 'bold') => this.add.text(cx, y, value, {
            fontFamily: FONT,
            fontSize: `${Math.round(size * SU)}px`,
            fontStyle: style,
            color,
            align: 'center',
        }).setOrigin(0.5).setDepth(62);

        text(cy - cardH * 0.4, 'Omakase complete!', 32, '#7a3b1f');
        text(cy - cardH * 0.29, this.course.name, 20, '#a0704a', 'normal');

        // Stars pop in one at a time
        const starR = 34 * SU;
        const starY = cy - cardH * 0.12;
        const emptyRow = this.add.graphics().setDepth(62);
        drawStarRow(emptyRow, cx, starY, starR, 0);
        for (let i = 0; i < stars; i++) {
            const sx = cx + (i - 1) * starR * 2.3;
            const star = this.add.graphics({ x: sx, y: starY }).setDepth(63).setScale(0);
            fillStar(star, 0, 0, starR, SUSHI_COLORS.star);
            this.tweens.add({
                targets: star,
                scale: 1,
                delay: 300 + i * 300,
                duration: 300,
                ease: 'Back.Out',
                onStart: () => this.burst(sx, starY, {
                    count: 8,
                    distance: starR * 1.8,
                    size: starR * 0.18,
                    colors: [SUSHI_COLORS.star, 0xffffff],
                    shape: 'star',
                    depth: 64,
                }),
            });
        }

        const mistakeLabel = this.mistakes === 1 ? 'mistake' : 'mistakes';
        text(cy + cardH * 0.04, `${this.mistakes} ${mistakeLabel}`, 22, '#7a3b1f');

        let infoY = cy + cardH * 0.14;
        if (newBest) {
            text(infoY, '🌟 NEW BEST! 🌟', 22, '#d9443a');
            infoY += 30 * SU;
        }
        if (unlockedNext) {
            text(infoY, `New course unlocked: ${nextCourse.name}!`, 18, '#2f7a3a');
        }

        const buttonY = cy + cardH * 0.37;
        makeButton(this, cx - cardW * 0.22, buttonY, 'Play Again', SU,
            () => this.scene.restart({ courseId: this.course.id })).setDepth(64);
        makeButton(this, cx + cardW * 0.22, buttonY, 'Courses', SU,
            () => this.exitTo('SushiStartScene')).setDepth(64);
    }

    speakWord(rate = SPEECH_RATE) {
        if (!this.word) return;

        this.tweens.killTweensOf(this.listenButton);
        this.listenButton.setScale(1);
        this.tweens.add({ targets: this.listenButton, scale: 1.12, duration: 140, yoyo: true });

        if (!this.hasSpeech) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(this.word);
        utterance.lang = 'en-US';
        utterance.rate = rate;
        window.speechSynthesis.speak(utterance);
    }

    exitTo(sceneKey) {
        this.scene.start(sceneKey);
    }
}
