import { smoothPoints } from '../pointCloudRecognizer.js';

const LETTERS = ['a', 'e', 'i', 'o', 'u'];
const GRACE_WINDOW_MS = 600;
const INK_COLOR = 0x1a1a2e;
const INK_WIDTH = 6;

/**
 * Dev tool: draw a letter on the same ruled paper the real game uses, and collect
 * batches of real captures per letter for the whole session. Export the batch as a
 * JSON file — feed it to tools/evaluateTemplates.js to check accuracy, or paste
 * sample arrays straight into letterTemplates.js's LETTER_TEMPLATES.
 */
export default class TemplateRecorderScene extends Phaser.Scene {
    constructor() {
        super({ key: 'TemplateRecorderScene' });
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;

        this.currentLetter = LETTERS[0];
        this.strokePoints = [];
        this.graceTimer = null;
        this.isDrawing = false;
        this.collected = Object.fromEntries(LETTERS.map((l) => [l, []]));
        this.letterButtons = {};

        this.add.rectangle(W / 2, H / 2, W, H, 0xfdf6e8);

        this.add.text(W / 2, 16, 'Template Recorder', {
            fontFamily: 'Comic Sans MS',
            fontSize: '24px',
            color: '#333333',
        }).setOrigin(0.5, 0);

        this.letterText = this.add.text(W / 2, 52, '', {
            fontFamily: 'Comic Sans MS',
            fontSize: '18px',
            color: '#555555',
        }).setOrigin(0.5, 0);

        const backBtn = this.add.text(16, 16, '← Menu', {
            fontFamily: 'Comic Sans MS',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: '#444444',
            padding: { x: 10, y: 6 },
        }).setInteractive({ useHandCursor: true });
        backBtn.on('pointerdown', () => this.scene.start('MainMenuScene'));

        LETTERS.forEach((letter, i) => {
            const x = W / 2 - ((LETTERS.length - 1) * 70) / 2 + i * 70;
            const btn = this.add.text(x, H - 150, '', {
                fontFamily: 'Comic Sans MS',
                fontSize: '22px',
                fontStyle: 'bold',
                color: '#ffffff',
                backgroundColor: '#4a7a5e',
                padding: { x: 12, y: 8 },
                align: 'center',
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });
            btn.on('pointerdown', () => this.selectLetter(letter));
            this.letterButtons[letter] = btn;
            this.updateLetterButtonLabel(letter);
        });

        this.drawRuledPaper(W, H);

        this.ink = this.add.graphics().setDepth(10);
        this.ink.lineStyle(INK_WIDTH, INK_COLOR, 1);

        this.statusText = this.add.text(W / 2, H - 100, '', {
            fontFamily: 'monospace',
            fontSize: '14px',
            color: '#2e8b57',
            align: 'center',
            wordWrap: { width: W * 0.8 },
        }).setOrigin(0.5);

        const undoBtn = this.add.text(W / 2 - 90, H - 40, '↩ Undo Last', {
            fontFamily: 'Comic Sans MS',
            fontSize: '16px',
            color: '#ffffff',
            backgroundColor: '#8a5a3b',
            padding: { x: 10, y: 6 },
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        undoBtn.on('pointerdown', () => this.undoLast());

        const exportBtn = this.add.text(W / 2 + 90, H - 40, '⬇ Export All Samples', {
            fontFamily: 'Comic Sans MS',
            fontSize: '16px',
            color: '#ffffff',
            backgroundColor: '#2a5d8f',
            padding: { x: 10, y: 6 },
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        exportBtn.on('pointerdown', () => this.exportAll());

        this.input.on('pointerdown', (ptr) => this.onPointerDown(ptr));
        this.input.on('pointermove', (ptr) => this.onPointerMove(ptr));
        this.input.on('pointerup', () => this.onPointerUp());

        this.selectLetter(LETTERS[0]);
    }

    drawRuledPaper(W, H) {
        const marginX = W * 0.1;
        const bandHeight = Math.min(H * 0.14, 90);
        const headlineY = H * 0.38;
        const midlineY = headlineY + bandHeight;
        const baselineY = midlineY + bandHeight;
        const descenderY = baselineY + bandHeight;

        this.paperBounds = new Phaser.Geom.Rectangle(marginX, headlineY, W - marginX * 2, baselineY - headlineY);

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

    updateLetterButtonLabel(letter) {
        const count = this.collected[letter].length;
        this.letterButtons[letter].setText(`${letter}\n(${count})`);
    }

    selectLetter(letter) {
        this.currentLetter = letter;
        this.letterText.setText(`Recording "${letter}" — draw it below, lift the pen when done. Draw the same letter several times.`);
        this.strokePoints = [];
        this.ink.clear();
        this.ink.lineStyle(INK_WIDTH, INK_COLOR, 1);
        this.statusText.setText('');
    }

    onPointerDown(ptr) {
        if (!Phaser.Geom.Rectangle.Contains(this.paperBounds, ptr.x, ptr.y)) return;

        if (this.graceTimer) {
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
            this.finalizeCapture();
        });
    }

    finalizeCapture() {
        if (this.strokePoints.length < 5) return; // accidental tap, not a real attempt

        const smoothed = smoothPoints(this.strokePoints);
        const bb = this.paperBounds;
        const toDesignSpace = (p) => ({
            x: Math.round(((p.x - bb.x) / bb.width) * 1000) / 10,
            y: Math.round(((p.y - bb.y) / bb.height) * 1000) / 10,
        });
        const designPoints = smoothed.map(toDesignSpace);

        this.collected[this.currentLetter].push(designPoints);
        this.updateLetterButtonLabel(this.currentLetter);

        const count = this.collected[this.currentLetter].length;
        this.statusText.setText(`"${this.currentLetter}" now has ${count} sample${count === 1 ? '' : 's'}. Draw again, switch letters, or Export when done.`);
        console.log(`Captured "${this.currentLetter}" sample #${count}`, designPoints);

        this.ink.clear();
        this.ink.lineStyle(INK_WIDTH, INK_COLOR, 1);
        this.strokePoints = [];
    }

    undoLast() {
        const samples = this.collected[this.currentLetter];
        if (samples.length === 0) return;
        samples.pop();
        this.updateLetterButtonLabel(this.currentLetter);
        this.statusText.setText(`Removed last "${this.currentLetter}" sample (${samples.length} remaining).`);
    }

    exportAll() {
        const total = Object.values(this.collected).reduce((sum, arr) => sum + arr.length, 0);
        if (total === 0) {
            this.statusText.setText('No samples collected yet — draw a few letters first.');
            return;
        }

        const blob = new Blob([JSON.stringify(this.collected, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'handwriting-samples.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.statusText.setText(`Exported ${total} samples as handwriting-samples.json. Run tools/evaluateTemplates.js on it, or paste into letterTemplates.js.`);
    }
}
