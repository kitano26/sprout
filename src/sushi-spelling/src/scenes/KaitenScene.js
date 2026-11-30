import PlayScene from './PlayScene.js';
import { COURSES } from '../data/words.js';
import { INGREDIENTS } from '../ingredients.js';
import { loadKaitenBest, saveKaitenBest } from '../progress.js';
import { drawSushiShop, makeButton, SUSHI_COLORS, FONT } from '../sushiBackground.js';

// Kaiten: like a real kaiten-zushi counter, the belt runs in an oval loop around
// the chef. Letter ingredients ride the loop on little plates; catch the right
// ones as they pass before the customer's patience runs out.
const STARTING_LIVES = 3;
const ORDER_SECONDS_START = 25;     // customer patience for the first order
const ORDER_SECONDS_MIN = 10;
const ORDER_TIME_FACTOR = 0.95;     // each order served trims the next one's patience
const LAP_SECONDS_START = 35;       // seconds for a piece to go once around the loop
const LAP_SECONDS_MIN = 17;
const BELT_SPEEDUP = 1.05;          // belt speed multiplier per order served
const MIN_BELT_PIECES = 10;
const SPEAK_DELAY_MS = 300;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

// Plate prices, like a real kaiten-zushi shop: perfect words go out on the premium gold plate
const PLATE_PRICE = 100;
const GOLD_PLATE_PRICE = 300;

const WOOD = 0xe2b77f;
const WOOD_EDGE = 0xc4945a;
const BELT = 0x7c858f;
const BELT_RAIL = 0xb8c0c8;

// Kaiten-zushi plate rim colors
const PLATE_RIMS = [0x3d6fb5, 0xd9443a, 0x2f8f5b, 0xe0a42b, 0x8a5ac2];

const yen = (amount) => `¥${amount.toLocaleString('en-US')}`;

export default class KaitenScene extends PlayScene {
    constructor() {
        super('SushiKaitenScene');
    }

    create() {
        if (this.courseIndex < 0) {
            this.scene.start('SushiStartScene');
            return;
        }
        this.course = COURSES[this.courseIndex];

        const W = this.scale.width;
        const H = this.scale.height;
        this.SU = Math.min(W / 800, H / 600);
        this.pieceR = Math.min(34 * this.SU, W / (7 * 2.8));
        this.plateW = 150 * this.SU;
        this.plateH = 56 * this.SU;

        this.score = 0;             // plates served
        this.goldPlates = 0;
        this.sales = 0;             // yen earned today
        this.lives = STARTING_LIVES;
        this.mistakes = 0;
        this.correctTaps = 0;
        this.ended = false;
        this.word = null;
        this.plate = null;
        this.roundObjects = [];
        this.pieces = [];
        this.bag = [];
        this.platesSpawned = 0;
        this.orderSeconds = ORDER_SECONDS_START;
        this.timeLeft = ORDER_SECONDS_START;
        this.beltOffset = 0;        // how far the belt has moved along the loop

        drawSushiShop(this, W, H, this.SU, 0.36);
        this.drawBoard(W, H);
        this.beltSpeed = this.loopLength / LAP_SECONDS_START;
        this.maxBeltSpeed = this.loopLength / LAP_SECONDS_MIN;
        this.createHud(W, H);

        this.input.keyboard.on('keydown-ESC', () => this.exitTo('SushiStartScene'));
        this.input.keyboard.on('keydown-SPACE', () => this.speakWord());
        this.events.once('shutdown', () => this.hasSpeech && window.speechSynthesis.cancel());

        this.nextOrder();
    }

    /** The belt replaces the tray: an oval loop with the chef's counter (and the mat) inside. */
    drawBoard(W, H) {
        const SU = this.SU;
        this.laneTop = H * 0.43;
        this.laneBottom = H * 0.88;
        this.loopMidY = (this.laneTop + this.laneBottom) / 2;
        this.loopR = (this.laneBottom - this.laneTop) / 2;     // radius of the rounded ends
        this.loopLeft = W * 0.06 + this.loopR;                 // centers of the two rounded ends
        this.loopRight = W * 0.94 - this.loopR;
        this.straight = this.loopRight - this.loopLeft;
        this.loopLength = 2 * this.straight + 2 * Math.PI * this.loopR;

        const beltW = this.pieceR * 2.7;
        const outer = this.loopR + beltW / 2;
        const inner = this.loopR - beltW / 2;
        const rail = 5 * SU;

        // Below the mat (depth 5) so the mat sits on the counter
        const g = this.add.graphics().setDepth(4);
        g.fillStyle(0x000000, 0.18);
        this.fillLoop(g, outer + rail, 6 * SU);
        g.fillStyle(BELT_RAIL, 1);
        this.fillLoop(g, outer + rail);
        g.fillStyle(BELT, 1);
        this.fillLoop(g, outer);
        g.fillStyle(BELT_RAIL, 1);
        this.fillLoop(g, inner);
        g.fillStyle(WOOD_EDGE, 1);
        this.fillLoop(g, inner - rail);
        g.fillStyle(WOOD, 1);
        this.fillLoop(g, inner - rail * 2);

        // Belt-shaped shade for the wrong-tap rest
        this.trayShade = this.add.graphics().setDepth(11).setAlpha(0);
        this.trayShade.lineStyle(beltW, BELT_RAIL, 0.6);
        this.trayShade.strokeRoundedRect(
            this.loopLeft - this.loopR, this.loopMidY - this.loopR,
            this.straight + this.loopR * 2, this.loopR * 2, this.loopR
        );
    }

    /** Stadium shape following the loop, grown or shrunk to the given end radius. */
    fillLoop(g, radius, dy = 0) {
        g.fillRoundedRect(
            this.loopLeft - radius, this.loopMidY - radius + dy,
            this.straight + radius * 2, radius * 2, radius
        );
    }

    /** Point on the loop at distance s, running clockwise from the top-left of the top lane. */
    beltPoint(s) {
        const S = this.straight;
        const R = this.loopR;
        const arc = Math.PI * R;
        let d = ((s % this.loopLength) + this.loopLength) % this.loopLength;

        if (d < S) return { x: this.loopLeft + d, y: this.laneTop };
        d -= S;
        if (d < arc) {
            const a = -Math.PI / 2 + d / R;
            return { x: this.loopRight + Math.cos(a) * R, y: this.loopMidY + Math.sin(a) * R };
        }
        d -= arc;
        if (d < S) return { x: this.loopRight - d, y: this.laneBottom };
        d -= S;
        const a = Math.PI / 2 + d / R;
        return { x: this.loopLeft + Math.cos(a) * R, y: this.loopMidY + Math.sin(a) * R };
    }

    // The mat sits on the counter in the middle of the loop
    matCenterY() {
        return this.loopMidY;
    }

    // Listen button sits beside the order plate, where the order comes from
    listenButtonPosition(W, H) {
        return { x: W / 2 - this.plateW - 70 * this.SU, y: H * 0.2 };
    }

    createHud(W, H) {
        super.createHud(W, H);
        const SU = this.SU;

        this.lifeIcons = Array.from({ length: STARTING_LIVES }, (_, i) => {
            const g = this.add.graphics().setDepth(40);
            g.fillStyle(SUSHI_COLORS.plateRim, 1).fillEllipse(0, 0, 34 * SU, 14 * SU);
            g.fillStyle(SUSHI_COLORS.plate, 1).fillEllipse(0, -1 * SU, 28 * SU, 10 * SU);
            g.setPosition(W - 30 * SU - i * 40 * SU, 62 * SU);
            return g;
        });

        // Patience bar under the order plate
        this.orderX = W / 2;
        this.orderY = H * 0.2;
        this.patienceBar = this.add.graphics().setDepth(16);

        this.updateScore();
    }

    updateScore() {
        this.progressText.setText(`Sales: ${yen(this.sales)}`);
    }

    updateLives() {
        this.lifeIcons.forEach((g, i) => g.setAlpha(i < this.lives ? 1 : 0.2));
    }

    drawPatience() {
        const SU = this.SU;
        const w = this.plateW * 1.1;
        const h = 12 * SU;
        const x = this.orderX - w / 2;
        const y = this.orderY + this.plateH * 0.75;
        const frac = Phaser.Math.Clamp(this.timeLeft / this.orderSeconds, 0, 1);
        const color = frac > 0.5 ? 0x5cb85c : frac > 0.25 ? 0xf0ad4e : 0xe5484d;

        const g = this.patienceBar;
        g.clear();
        g.fillStyle(0x3a2a1a, 0.35).fillRoundedRect(x, y, w, h, h / 2);
        if (frac > 0) g.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(h, w * frac), h, h / 2);
    }

    nextWord() {
        if (this.bag.length === 0) this.bag = Phaser.Utils.Array.Shuffle([...this.course.words]);
        return this.bag.pop();
    }

    drawPlate(g, rim, gold = false) {
        const SU = this.SU;
        g.clear();
        g.fillStyle(0x000000, 0.2).fillEllipse(0, 6 * SU, this.plateW, this.plateH);
        g.fillStyle(rim, 1).fillEllipse(0, 0, this.plateW, this.plateH);
        if (gold) {
            g.fillStyle(SUSHI_COLORS.goldShine, 1).fillEllipse(0, -this.plateH * 0.42, this.plateW * 0.55, this.plateH * 0.1);
        }
        g.fillStyle(SUSHI_COLORS.plate, 1).fillEllipse(0, -2 * SU, this.plateW * 0.84, this.plateH * 0.7);
    }

    /** A new empty plate slides onto the counter as the next order. */
    nextOrder() {
        if (this.ended) return;
        const rim = PLATE_RIMS[this.platesSpawned++ % PLATE_RIMS.length];
        const c = this.add.container(-this.plateW, this.orderY).setDepth(15);
        const g = this.add.graphics();
        this.drawPlate(g, rim);
        c.add(g);
        this.plate = { container: c, graphics: g, word: this.nextWord() };
        this.timeLeft = this.orderSeconds;

        this.tweens.add({
            targets: c,
            x: this.orderX,
            duration: 450,
            ease: 'Back.Out',
            onComplete: () => !this.ended && this.startRound(),
        });
    }

    startRound() {
        this.pieces.forEach((p) => p.hop && p.hop.remove());
        this.roundObjects.forEach((o) => {
            this.tweens.killTweensOf(o);
            o.destroy();
        });
        this.roundObjects = [];
        this.pieces = [];
        if (this.speakTimer) this.speakTimer.remove(false);
        this.clearTrayRest();

        this.word = this.plate.word;
        this.progress = 0;
        this.wordMistakes = 0;
        this.busy = false;
        this.placed = [];
        this.timeLeft = this.orderSeconds;
        this.wordHint.setText(this.hasSpeech ? '' : this.word);

        this.buildMat();
        this.buildTray();
        this.speakTimer = this.time.delayedCall(SPEAK_DELAY_MS, () => this.speakWord());
    }

    /**
     * Letter ingredients ride the belt. Half the loop is the word's letters plus a
     * few distractors, and the other half repeats it on the opposite side, so every
     * letter is always coming round somewhere.
     */
    buildTray() {
        const half = [...this.word];
        const halfCount = Math.max(MIN_BELT_PIECES / 2, half.length + 1);
        const pool = Phaser.Utils.Array.Shuffle([...ALPHABET].filter((c) => this.isFairDistractor(c)));
        while (half.length < halfCount) half.push(pool.pop());
        Phaser.Utils.Array.Shuffle(half);
        const letters = [...half, ...half];
        const count = letters.length;

        const ingredients = Phaser.Utils.Array.Shuffle([...INGREDIENTS]);
        this.pieces = letters.map((letter, i) => {
            const beltS = (i / count) * this.loopLength;
            const at = this.beltPoint(beltS + this.beltOffset);
            const piece = this.makePiece(at.x, at.y, letter, ingredients[i % ingredients.length]);
            piece.beltS = beltS;

            piece.container.setScale(0);
            this.tweens.add({ targets: piece.container, scale: 1, delay: i * 30, duration: 250, ease: 'Back.Out' });
            return piece;
        });
    }

    pieceScreenPosition(piece) {
        return { x: piece.container.x, y: piece.container.y };
    }

    pickPiece(piece) {
        if (!this.word) return;
        super.pickPiece(piece);
    }

    /** Pieces keep riding the belt, so a wrong one wobbles instead of shaking in place. */
    showWrong(piece) {
        super.showWrong(piece);
        const c = piece.container;
        this.tweens.add({ targets: c, angle: { from: -12, to: 12 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => c.setAngle(0) });
    }

    /** Quick roll, then the slices fly up onto the waiting plate. */
    rollMaki() {
        const plate = this.plate;
        const W = this.scale.width;
        const r = this.pieceR;

        const leftovers = this.pieces.filter((p) => !p.used).map((p) => p.container);
        leftovers.forEach((c) => c.disableInteractive());
        this.tweens.add({ targets: leftovers, alpha: 0, duration: 250 });
        this.tweens.add({
            targets: this.placed.map((p) => p.container),
            x: W / 2,
            scale: 0.3,
            alpha: 0,
            duration: 220,
            ease: 'Quad.In',
        });
        this.tweens.add({ targets: this.sheet, scaleX: 0.9, scaleY: 0.1, duration: 220, ease: 'Quad.In' });

        this.time.delayedCall(220, () => {
            const n = this.placed.length;
            const spacing = Math.min(r * 0.85, (this.plateW * 0.8) / n);
            this.placed.forEach((p, i) => {
                const slice = this.makeSlice(p.color);
                slice.setPosition(W / 2 - plate.container.x, this.matY - plate.container.y);
                plate.container.add(slice);
                this.tweens.add({
                    targets: slice,
                    x: (i - (n - 1) / 2) * spacing,
                    y: -4 * this.SU,
                    scale: 0.45,
                    delay: i * 60,
                    duration: 420,
                    ease: 'Cubic.Out',
                });
            });

            const perfect = this.wordMistakes === 0;
            const landMs = 420 + (n - 1) * 60;
            this.time.delayedCall(landMs, () => {
                if (perfect) this.goldPlate(plate);
                this.burst(plate.container.x, plate.container.y, {
                    count: perfect ? 12 : 6,
                    distance: r * 2.2,
                    size: r * 0.2,
                    colors: [SUSHI_COLORS.star, 0xffffff],
                    shape: perfect ? 'star' : 'dot',
                    depth: 19,
                });
            });
            if (perfect) this.showPerfect(W / 2, this.matY);
            this.sellPlate(plate, perfect, landMs);

            this.orderSeconds = Math.max(ORDER_SECONDS_MIN, this.orderSeconds * ORDER_TIME_FACTOR);
            this.beltSpeed = Math.min(this.beltSpeed * BELT_SPEEDUP, this.maxBeltSpeed);

            // Customer takes the plate, and the next order slides in
            this.time.delayedCall(landMs + 500, () => {
                if (this.ended) return;
                this.word = null;
                this.tweens.add({
                    targets: plate.container,
                    x: W + this.plateW,
                    duration: 350,
                    ease: 'Quad.In',
                    onComplete: () => plate.container.destroy(),
                });
                this.nextOrder();
            });
        });
    }

    goldPlate(plate) {
        this.drawPlate(plate.graphics, SUSHI_COLORS.goldRim, true);
        this.tweens.add({ targets: plate.container, scaleX: 1.15, scaleY: 1.15, duration: 120, yoyo: true, ease: 'Quad.Out' });
    }

    /** Ring up the plate: ¥100, or ¥300 for a gold plate. */
    sellPlate(plate, perfect, popDelay) {
        const price = perfect ? GOLD_PLATE_PRICE : PLATE_PRICE;
        this.score++;
        if (perfect) this.goldPlates++;
        this.sales += price;

        this.time.delayedCall(popDelay, () => {
            this.updateScore();
            this.progressText.setScale(1.15);
            this.tweens.add({ targets: this.progressText, scale: 1, duration: 250, ease: 'Back.Out' });

            const pop = this.add.text(plate.container.x, plate.container.y - this.plateH * 0.6, `+${yen(price)}`, {
                fontFamily: FONT,
                fontSize: `${Math.round((perfect ? 30 : 24) * this.SU)}px`,
                fontStyle: 'bold',
                color: perfect ? '#ffc83d' : '#ffffff',
                stroke: '#7a3b1f',
                strokeThickness: Math.max(3, Math.round(5 * this.SU)),
            }).setOrigin(0.5).setDepth(19);
            this.tweens.add({
                targets: pop,
                y: pop.y - 36 * this.SU,
                alpha: 0,
                delay: 300,
                duration: 600,
                onComplete: () => pop.destroy(),
            });
        });
    }

    /** Patience ran out: the customer leaves, and the plate goes back unfilled. */
    missOrder() {
        const plate = this.plate;
        this.word = null;
        this.busy = true;
        this.lives--;
        this.updateLives();
        this.cameras.main.shake(150, 0.004);
        if (this.speakTimer) this.speakTimer.remove(false);
        this.clearTrayRest();

        const cross = this.add.text(0, -this.plateH * 0.2, '✗', {
            fontFamily: FONT,
            fontSize: `${Math.round(40 * this.SU)}px`,
            fontStyle: 'bold',
            color: '#e5484d',
            stroke: '#ffffff',
            strokeThickness: 4,
        }).setOrigin(0.5);
        plate.container.add(cross);
        this.tweens.add({
            targets: plate.container,
            y: plate.container.y + 30 * this.SU,
            alpha: 0,
            duration: 450,
            ease: 'Quad.In',
            onComplete: () => plate.container.destroy(),
        });
        this.tweens.add({ targets: this.pieces.filter((p) => !p.used).map((p) => p.container), alpha: 0.3, duration: 300 });

        if (this.lives <= 0) this.endGame();
        else this.time.delayedCall(700, () => this.nextOrder());
    }

    update(_, delta) {
        if (this.ended || !this.loopLength) return;
        const dt = delta / 1000;

        // Run the belt; pieces still on it follow the loop
        this.beltOffset += this.beltSpeed * dt;
        for (const p of this.pieces) {
            if (p.used) continue;
            const at = this.beltPoint(p.beltS + this.beltOffset);
            p.container.setPosition(at.x, at.y);
            p.homeX = at.x;
            p.homeY = at.y;
        }

        if (this.word && !this.busy) {
            this.timeLeft -= dt;
            if (this.timeLeft <= 0) this.missOrder();
        }
        this.drawPatience();
    }

    endGame() {
        this.ended = true;
        this.word = null;
        if (this.speakTimer) this.speakTimer.remove(false);
        this.clearTrayRest();
        this.pieces.forEach((p) => p.container.disableInteractive());
        this.listenButton.disableInteractive();
        this.time.delayedCall(600, () => this.showGameOver());
    }

    showGameOver() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = this.SU;

        const best = loadKaitenBest(this.course.id);
        const newBest = this.sales > best;
        if (newBest) saveKaitenBest(this.course.id, this.sales);

        this.add.rectangle(0, 0, W, H, 0x000000, 0.45).setOrigin(0, 0).setDepth(60).setInteractive();

        const cardW = Math.min(440 * SU, W * 0.9);
        const cardH = 380 * SU;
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

        text(cy - cardH * 0.39, 'Closing time!', 32, '#7a3b1f');
        text(cy - cardH * 0.27, `Kaiten · ${this.course.name}`, 20, '#a0704a', 'normal');

        text(cy - cardH * 0.17, "Today's sales", 22, '#7a3b1f');
        const salesText = text(cy - cardH * 0.04, yen(0), 60, '#d9443a');
        this.tweens.addCounter({
            from: 0,
            to: this.sales / PLATE_PRICE,
            duration: Math.min(1400, 40 * (this.sales / PLATE_PRICE) + 200),
            onUpdate: (tw) => salesText.setText(yen(Math.round(tw.getValue()) * PLATE_PRICE)),
        });

        const plates = this.score === 1 ? '1 plate' : `${this.score} plates`;
        const taps = this.correctTaps + this.mistakes;
        const accuracy = taps ? `${Math.round((this.correctTaps / taps) * 100)}%` : '—';
        text(cy + cardH * 0.1, `${plates} · ${this.goldPlates} gold · accuracy ${accuracy}`, 18, '#a0704a', 'normal');
        text(cy + cardH * 0.2, newBest ? '🌟 NEW BEST! 🌟' : `Best: ${yen(best)}`, 22, newBest ? '#d9443a' : '#a0704a');

        const buttonY = cy + cardH * 0.36;
        makeButton(this, cx - cardW * 0.22, buttonY, 'Play Again', SU,
            () => this.scene.restart({ courseId: this.course.id })).setDepth(64);
        makeButton(this, cx + cardW * 0.22, buttonY, 'Courses', SU,
            () => this.exitTo('SushiStartScene')).setDepth(64);
    }
}
