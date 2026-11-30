import { RIVERS, STAGES, sceneFor } from '../data/rivers.js';
import {
    BELTS, loadProgress, riverStars, isCleared, isUnlocked, totalStars, beltIndex, stripes,
} from '../progress.js';
import { FONT, ART, makeNinja, drawStarRow } from '../art.js';

const COLORS = {
    sky: 0xd6efff,
    grass: 0x9fd77c,
    card: 0x4aa3df,
    cardEdge: 0x2f7fbf,
    locked: 0xb8c4cf,
    lockedEdge: 0x97a5b2,
    current: 0xffe066,
};

/** Pick a river: rivers grouped by stage, each with its best stars; the ninja shows the current belt. */
export default class RiverMapScene extends Phaser.Scene {
    constructor() {
        super({ key: 'SoundSlashMapScene' });
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = Math.min(W / 800, H / 600);
        this.SU = SU;
        const progress = loadProgress();

        const bg = this.add.graphics();
        bg.fillStyle(COLORS.sky, 1).fillRect(0, 0, W, H);
        bg.fillStyle(COLORS.grass, 1).fillEllipse(W / 2, H * 1.05, W * 1.4, H * 0.25);

        const back = this.add.text(16 * SU, 12 * SU, '← Menu', {
            fontFamily: FONT, fontSize: `${Math.round(22 * SU)}px`, fontStyle: 'bold', color: ART.ink,
        }).setInteractive({ useHandCursor: true });
        back.on('pointerdown', () => this.scene.start('MainMenuScene'));
        this.input.keyboard.on('keydown-ESC', () => this.scene.start('MainMenuScene'));

        this.add.text(W / 2, H * 0.07, 'Sound Slash', {
            fontFamily: FONT, fontSize: `${Math.round(40 * SU)}px`, fontStyle: 'bold', color: '#ffffff',
            stroke: ART.ink, strokeThickness: Math.max(5, Math.round(7 * SU)),
        }).setOrigin(0.5);

        this.drawBelt(W, H, progress);

        // Rivers, one row per stage
        const firstOpen = RIVERS.findIndex((r, i) => isUnlocked(progress, i) && !isCleared(progress, r.id));
        const cols = Math.max(...STAGES.map((_, s) => RIVERS.filter((r) => r.stage === s).length));
        const gap = 10 * SU;
        const cardW = Math.min(118 * SU, (W * 0.94 - (cols - 1) * gap) / cols);
        let y = H * 0.27;
        // Rows share the space below the belt; each also needs room for its label and gap
        const cardH = Math.min(84 * SU, (H * 0.98 - y) / STAGES.length - 38 * SU);
        STAGES.forEach((stage, s) => {
            const rivers = RIVERS.map((river, index) => ({ river, index })).filter(({ river }) => river.stage === s);
            const rowW = rivers.length * cardW + (rivers.length - 1) * gap;
            const left = W / 2 - rowW / 2;
            this.add.text(left, y, stage, {
                fontFamily: FONT, fontSize: `${Math.round(18 * SU)}px`, fontStyle: 'bold', color: ART.ink,
            });
            y += 24 * SU;
            rivers.forEach(({ river, index }, i) => {
                this.makeRiverCard(left + i * (cardW + gap) + cardW / 2, y + cardH / 2, cardW, cardH,
                    river, index, progress, index === firstOpen);
            });
            y += cardH + 14 * SU;
        });
    }

    /** Ninja in the current belt, with stars toward the next belt. */
    drawBelt(W, H, progress) {
        const SU = this.SU;
        const stars = totalStars(progress);
        const i = beltIndex(stars);
        const belt = BELTS[i];
        const next = BELTS[i + 1];

        makeNinja(this, W * 0.1, H * 0.23, SU * 0.8, belt.color, stripes(stars));
        this.add.text(W * 0.16, H * 0.13, `${belt.name} belt`, {
            fontFamily: FONT, fontSize: `${Math.round(24 * SU)}px`, fontStyle: 'bold', color: ART.ink,
        }).setOrigin(0, 0.5);
        const detail = next
            ? `${stars}★ · ${next.stars - stars} more for ${next.name}`
            : `${stars}★ · Master of every river!`;
        this.add.text(W * 0.16, H * 0.19, detail, {
            fontFamily: FONT, fontSize: `${Math.round(17 * SU)}px`, color: ART.ink,
        }).setOrigin(0, 0.5);
    }

    makeRiverCard(x, y, w, h, river, index, progress, isCurrent) {
        const SU = this.SU;
        const unlocked = isUnlocked(progress, index);
        const card = this.add.container(x, y);
        const g = this.add.graphics();
        const r = 12 * SU;
        if (isCurrent) g.fillStyle(COLORS.current, 1).fillRoundedRect(-w / 2 - 4 * SU, -h / 2 - 4 * SU, w + 8 * SU, h + 8 * SU, r + 3 * SU);
        g.fillStyle(unlocked ? COLORS.cardEdge : COLORS.lockedEdge, 1).fillRoundedRect(-w / 2, -h / 2 + 4 * SU, w, h, r);
        g.fillStyle(unlocked ? COLORS.card : COLORS.locked, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
        card.add(g);

        const label = this.add.text(0, -h * 0.22, river.sound, {
            fontFamily: FONT, fontSize: `${Math.round(Math.min(22 * SU, w * 0.19))}px`, fontStyle: 'bold', color: '#ffffff',
        }).setOrigin(0.5);
        if (label.width > w * 0.9) label.setScale((w * 0.9) / label.width);
        card.add(label);
        card.add(this.add.text(0, h * 0.06, river.name, {
            fontFamily: FONT, fontSize: `${Math.round(Math.min(13 * SU, w * 0.11))}px`, color: '#ffffff',
        }).setOrigin(0.5));

        if (!unlocked) {
            const lock = this.add.graphics();
            const lr = 7 * SU;
            lock.lineStyle(Math.max(2, 2.5 * SU), 0xffffff, 1);
            lock.beginPath();
            lock.arc(0, h * 0.3 - lr * 0.3, lr * 0.7, Math.PI, 0);
            lock.strokePath();
            lock.fillStyle(0xffffff, 1).fillRoundedRect(-lr, h * 0.3 - lr * 0.3, lr * 2, lr * 1.5, 2 * SU);
            card.add(lock);
            return card;
        }

        const stars = this.add.graphics();
        drawStarRow(stars, 0, h * 0.32, 8 * SU, riverStars(progress, river.id));
        card.add(stars);

        card.setSize(w, h).setInteractive({ useHandCursor: true });
        card.on('pointerover', () => card.setScale(1.05));
        card.on('pointerout', () => card.setScale(1));
        card.on('pointerdown', () => this.scene.start(sceneFor(river), { riverIndex: index }));
        if (isCurrent) this.tweens.add({ targets: card, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        return card;
    }
}

