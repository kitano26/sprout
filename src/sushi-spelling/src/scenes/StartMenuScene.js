import { COURSES } from '../data/words.js';
import {
    loadStars, loadKaitenBest, loadMode, saveMode, isUnlocked, STARS_TO_UNLOCK,
} from '../progress.js';

const MODES = {
    omakase: { label: 'Omakase', scene: 'SushiPlayScene' },
    kaiten: { label: 'Kaiten', scene: 'SushiKaitenScene' },
};
import { drawSushiShop, drawStarRow, SUSHI_COLORS, FILLINGS, FONT } from '../sushiBackground.js';

export default class StartMenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'SushiStartScene' });
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = Math.min(W / 800, H / 600);
        this.SU = SU;

        drawSushiShop(this, W, H, SU, 0.36);

        const menu = this.add.text(16 * SU, 12 * SU, '← Menu', {
            fontFamily: FONT,
            fontSize: `${Math.round(24 * SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
        }).setInteractive({ useHandCursor: true });
        menu.on('pointerdown', () => this.scene.start('MainMenuScene'));
        this.input.keyboard.on('keydown-ESC', () => this.scene.start('MainMenuScene'));

        const title = this.add.text(W / 2, H * 0.17, 'Sushi Spelling', {
            fontFamily: FONT,
            fontSize: `${Math.round(52 * SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#7a3b1f',
            strokeThickness: Math.max(5, Math.round(8 * SU)),
        }).setOrigin(0.5);
        title.setShadow(0, 4 * SU, 'rgba(0, 0, 0, 0.2)', 6 * SU, true, true);

        this.mode = loadMode();
        this.cards = [];
        this.tabs = Object.keys(MODES).map((mode, i) => this.makeModeTab(W / 2 + (i - 0.5) * 150 * SU, H * 0.285, mode));
        this.buildCards();
    }

    /** Pill toggle between Omakase and Kaiten. */
    makeModeTab(x, y, mode) {
        const SU = this.SU;
        const w = 136 * SU;
        const h = 40 * SU;
        const g = this.add.graphics();
        const label = this.add.text(0, 0, MODES[mode].label, {
            fontFamily: FONT,
            fontSize: `${Math.round(22 * SU)}px`,
            fontStyle: 'bold',
        }).setOrigin(0.5);
        const tab = this.add.container(x, y, [g, label]);
        tab.setSize(w, h).setInteractive({ useHandCursor: true });
        tab.on('pointerdown', () => {
            if (this.mode === mode) return;
            this.mode = mode;
            saveMode(mode);
            this.tabs.forEach((t) => t.redraw());
            this.buildCards();
        });
        tab.redraw = () => {
            const selected = this.mode === mode;
            g.clear();
            g.fillStyle(selected ? SUSHI_COLORS.red : 0xfff6e6, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
            g.lineStyle(Math.max(2, 3 * SU), SUSHI_COLORS.red, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
            label.setColor(selected ? '#ffffff' : '#d9443a');
        };
        tab.redraw();
        return tab;
    }

    buildCards() {
        const W = this.scale.width;
        const H = this.scale.height;
        const SU = this.SU;
        this.cards.forEach((c) => c.destroy());

        const cardW = Math.min(170 * SU, (W * 0.92) / COURSES.length - 14 * SU);
        const cardH = cardW * 1.4;
        const gap = 18 * SU;
        const rowW = COURSES.length * cardW + (COURSES.length - 1) * gap;
        const startX = W / 2 - rowW / 2 + cardW / 2;
        const cardY = H * 0.36 + (H * 0.64) / 2;

        this.cards = COURSES.map((course, i) => (
            this.makeCourseCard(startX + i * (cardW + gap), cardY, cardW, cardH, course, i)
        ));
    }

    makeCourseCard(x, y, w, h, course, index) {
        const SU = this.SU;
        const unlocked = isUnlocked(index);
        const card = this.add.container(x, y);

        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.18).fillRoundedRect(-w / 2 + 4 * SU, -h / 2 + 6 * SU, w, h, 16 * SU);
        g.fillStyle(0xfff6e6, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 16 * SU);
        g.lineStyle(Math.max(2, 3 * SU), 0xc4945a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 16 * SU);

        // Plate with three maki slices in the course's filling color
        const plateY = -h * 0.08;
        const plateW = w * 0.82;
        g.fillStyle(SUSHI_COLORS.plateRim, 1).fillEllipse(0, plateY, plateW + 6 * SU, w * 0.42 + 6 * SU);
        g.fillStyle(SUSHI_COLORS.plate, 1).fillEllipse(0, plateY, plateW, w * 0.42);
        const sr = w * 0.12;
        for (let s = -1; s <= 1; s++) {
            const sx = s * sr * 2.2;
            g.fillStyle(SUSHI_COLORS.nori, 1).fillCircle(sx, plateY - sr * 0.3, sr);
            g.fillStyle(SUSHI_COLORS.rice, 1).fillCircle(sx, plateY - sr * 0.3, sr * 0.8);
            g.fillStyle(FILLINGS[index % FILLINGS.length], 1).fillCircle(sx, plateY - sr * 0.3, sr * 0.45);
        }

        card.add(g);
        if (this.mode === 'omakase') {
            drawStarRow(g, 0, h * 0.36, w * 0.09, loadStars(course.id));
        } else if (unlocked) {
            card.add(this.add.text(0, h * 0.36, `Best: ¥${loadKaitenBest(course.id).toLocaleString('en-US')}`, {
                fontFamily: FONT,
                fontSize: `${Math.round(Math.min(18 * SU, w * 0.11))}px`,
                fontStyle: 'bold',
                color: '#d9443a',
            }).setOrigin(0.5));
        }

        const nameText = this.add.text(0, -h * 0.38, course.name, {
            fontFamily: FONT,
            fontSize: `${Math.round(Math.min(22 * SU, w * 0.14))}px`,
            fontStyle: 'bold',
            color: '#7a3b1f',
        }).setOrigin(0.5);
        card.add(nameText);
        if (unlocked) {
            card.add(this.add.text(0, h * 0.17, course.words.slice(0, 3).join(' · '), {
                fontFamily: FONT,
                fontSize: `${Math.round(Math.min(16 * SU, w * 0.1))}px`,
                color: '#a0704a',
            }).setOrigin(0.5));
        }

        if (!unlocked) {
            const lock = this.add.graphics();
            lock.fillStyle(0x3a2a1a, 0.55).fillRoundedRect(-w / 2, -h / 2, w, h, 16 * SU);
            const lr = w * 0.13;
            lock.lineStyle(Math.max(3, lr * 0.3), 0xffffff, 1);
            lock.beginPath();
            lock.arc(0, -h * 0.1 - lr * 0.4, lr * 0.7, Math.PI, 0);
            lock.strokePath();
            lock.fillStyle(0xffffff, 1).fillRoundedRect(-lr, -h * 0.1 - lr * 0.4, lr * 2, lr * 1.5, lr * 0.25);
            card.add(lock);

            const prev = COURSES[index - 1].name;
            const where = this.mode === 'kaiten' ? '\n(Omakase)' : '';
            const hint = this.add.text(0, h * 0.22, `Get ${STARS_TO_UNLOCK}★ on\n${prev}${where}`, {
                fontFamily: FONT,
                fontSize: `${Math.round(Math.min(16 * SU, w * 0.1))}px`,
                fontStyle: 'bold',
                color: '#ffffff',
                align: 'center',
            }).setOrigin(0.5);
            card.add(hint);
            return card;
        }

        card.setSize(w, h).setInteractive({ useHandCursor: true });
        card.on('pointerover', () => card.setScale(1.05));
        card.on('pointerout', () => card.setScale(1));
        card.on('pointerdown', () => this.scene.start(MODES[this.mode].scene, { courseId: course.id }));
        return card;
    }
}
