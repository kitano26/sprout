import { getLetterAudioFile } from '../data/letterAudio.js';
import { getAllTemplates } from '../data/letterTemplates.js';
import { buildTemplateSet, recognize, smoothPoints, isRealAttempt } from '../pointCloudRecognizer.js';

const LETTERS = ['a', 'e', 'i', 'o', 'u'];
const RECOGNITION_THRESHOLD = 0.85; // see letterTemplates.js for the cross-score baseline behind this number
const GRACE_WINDOW_MS = 600; // lets a pen-lift (two-stroke 'a', dotted 'i') merge into one attempt
const GHOST_REVEAL_MS = 1800;
const INK_COLOR = 0x1a1a2e;
const INK_WIDTH = 12;

export default class HandwritingPlayScene extends Phaser.Scene {
    constructor() {
        super({ key: 'HandwritingPlayScene' });
    }

    preload() {
        LETTERS.forEach((letter) => {
            const file = getLetterAudioFile(letter);
            if (file) {
                this.load.audio(`snd_${letter}`, `./src/handwriting-game/assets/audio/${file}.mp3`);
            }
        });
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;

        this.debug = new URLSearchParams(window.location.search).get('debug') === '1';
        this.templates = buildTemplateSet(getAllTemplates());
        this.score = 0;
        this.strokePoints = [];
        this.graceTimer = null;
        this.isDrawing = false;

        this.add.rectangle(W / 2, H / 2, W, H, 0xfdf6e8);

        this.add.text(W / 2, 16, 'Listen, then write the letter!', {
            fontFamily: 'Comic Sans MS',
            fontSize: '22px',
            color: '#333333',
        }).setOrigin(0.5, 0);

        this.scoreText = this.add.text(16, 16, 'Score: 0', {
            fontFamily: 'Comic Sans MS',
            fontSize: '24px',
            color: '#333333',
        });

        const replayBtn = this.add.text(W - 16, 16, '🔊 Replay Sound', {
            fontFamily: 'Comic Sans MS',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: '#4a7a5e',
            padding: { x: 10, y: 6 },
        }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
        replayBtn.on('pointerdown', () => this.playTargetSound());

        this.drawRuledPaper(W, H);

        this.ink = this.add.graphics().setDepth(10);
        this.ink.lineStyle(INK_WIDTH, INK_COLOR, 1);

        this.ghostText = this.add.text(this.paperBounds.centerX, this.paperMidY, '', {
            fontFamily: 'Comic Sans MS',
            fontSize: `${Math.round(this.xHeightBand * 0.9)}px`,
            color: '#cc4444',
        }).setOrigin(0.5).setAlpha(0).setDepth(5);

        if (this.debug) {
            this.debugText = this.add.text(16, H - 16, '', {
                fontFamily: 'monospace',
                fontSize: '16px',
                color: '#333333',
            }).setOrigin(0, 1);
        }

        this.input.on('pointerdown', (ptr) => this.onPointerDown(ptr));
        this.input.on('pointermove', (ptr) => this.onPointerMove(ptr));
        this.input.on('pointerup', () => this.onPointerUp());

        this.pickNewTarget();
    }

    drawRuledPaper(W, H) {
        const marginX = W * 0.4;
        const bandHeight = Math.min(H * 0.14, 90);
        const headlineY = H * 0.42;
        const midlineY = headlineY + bandHeight;
        const baselineY = midlineY + bandHeight;
        const descenderY = baselineY + bandHeight;

        this.paperBounds = new Phaser.Geom.Rectangle(marginX, headlineY, W - marginX * 2, baselineY - headlineY);
        // Centered on the x-height band (midline-to-baseline), not the full paper —
        // a/e/i/o/u sit there, not in the ascender space above the midline.
        this.paperMidY = (midlineY + baselineY) / 2;
        this.xHeightBand = bandHeight;

        const g = this.add.graphics();
        g.lineStyle(3, 0x2a5d8f, 1);
        g.lineBetween(marginX, headlineY, W - marginX, headlineY);
        g.lineStyle(4, 0x2a5d8f, 1);
        g.lineBetween(marginX, baselineY, W - marginX, baselineY);
        g.lineStyle(2, 0x2a5d8f, 0.6);
        g.lineBetween(marginX, descenderY, W - marginX, descenderY);

        this.drawDashedLine(g, marginX, W - marginX, midlineY);
    }

    drawDashedLine(g, x1, x2, y, dashLen = 10, gapLen = 8) {
        g.lineStyle(2, 0x2a5d8f, 0.7);
        let x = x1;
        while (x < x2) {
            const end = Math.min(x + dashLen, x2);
            g.lineBetween(x, y, end, y);
            x = end + gapLen;
        }
    }

    onPointerDown(ptr) {
        if (!Phaser.Geom.Rectangle.Contains(this.paperBounds, ptr.x, ptr.y)) return;

        if (this.graceTimer) {
            // Continuing a multi-stroke attempt (e.g. dotting an 'i') — keep prior points/ink.
            this.graceTimer.remove(false);
            this.graceTimer = null;
        } else {
            this.strokePoints = [];
            this.ink.clear();
            this.ink.lineStyle(INK_WIDTH, INK_COLOR, 1);
        }

        this.isDrawing = true;
        this.lastPoint = { x: ptr.x, y: ptr.y };
        this.strokePoints.push(this.lastPoint);
    }

    onPointerMove(ptr) {
        if (!this.isDrawing) return;
        const p = { x: ptr.x, y: ptr.y };
        this.strokePoints.push(p);
        this.ink.beginPath();
        this.ink.moveTo(this.lastPoint.x, this.lastPoint.y);
        this.ink.lineTo(p.x, p.y);
        this.ink.strokePath();
        this.lastPoint = p;
    }

    onPointerUp() {
        if (!this.isDrawing) return;
        this.isDrawing = false;
        this.graceTimer = this.time.delayedCall(GRACE_WINDOW_MS, () => {
            this.graceTimer = null;
            this.gradeAttempt();
        });
    }

    gradeAttempt() {
        const points = this.strokePoints;
        this.strokePoints = [];

        if (!isRealAttempt(points)) {
            this.ink.clear();
            return;
        }

        const smoothed = smoothPoints(points);
        const targetTemplate = { [this.target]: this.templates[this.target] };
        const result = recognize(smoothed, targetTemplate);

        if (this.debug) {
            this.debugText.setText(`target=${this.target}  score=${result.score.toFixed(3)}  threshold=${RECOGNITION_THRESHOLD}`);
            console.log('handwriting debug', this.target, result.score);
        }

        if (result.score >= RECOGNITION_THRESHOLD) {
            this.onCorrect();
        } else {
            this.onIncorrect();
        }
    }

    onCorrect() {
        this.score++;
        this.scoreText.setText(`Score: ${this.score}`);
        this.showCelebration();
        this.ink.clear();
        this.time.delayedCall(900, () => this.pickNewTarget());
    }

    onIncorrect() {
        this.ghostText.setText(this.target);
        this.ghostText.setAlpha(0.35);
        this.time.delayedCall(GHOST_REVEAL_MS, () => {
            this.tweens.add({
                targets: this.ghostText,
                alpha: 0,
                duration: 400,
                onComplete: () => {
                    this.ink.clear();
                    this.playTargetSound();
                },
            });
        });
    }

    showCelebration() {
        const pop = this.add.text(this.paperBounds.centerX, this.paperMidY, '🎉 Great!', {
            fontFamily: 'Comic Sans MS',
            fontSize: '36px',
            color: '#2e8b57',
        }).setOrigin(0.5).setDepth(60);

        this.tweens.add({
            targets: pop,
            y: this.paperMidY - 60,
            alpha: 0,
            duration: 700,
            ease: 'Sine.Out',
            onComplete: () => pop.destroy(),
        });
    }

    pickNewTarget() {
        const choices = LETTERS.length > 1 ? LETTERS.filter((l) => l !== this.target) : LETTERS;
        this.target = Phaser.Utils.Array.GetRandom(choices);
        this.playTargetSound();
    }

    playTargetSound() {
        const key = `snd_${this.target}`;
        if (this.cache.audio.exists(key)) {
            this.sound.play(key);
        }
    }
}
