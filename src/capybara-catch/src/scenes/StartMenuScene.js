import { drawOrchardScene } from '../orchardBackground.js';

const ASSETS = './src/capybara-catch/assets';
const FONT = '"Comic Sans MS", "Hiragino Kaku Gothic ProN", sans-serif';

const THEME_GRID = [
    [
        { theme: 'fruits_veggies', label: 'Fruits and\nVegetables', page: 14, colors: { normal: 0x8fe3b0, hover: 0x5fd18f, stroke: 0x3aa66a } },
        { theme: 'countries', label: 'Countries', page: 2, colors: { normal: 0x8fd0f5, hover: 0x5cb8ee, stroke: 0x2f8ecf } },
        { theme: 'sports', label: 'Sports', page: 11, colors: { normal: 0xffc79a, hover: 0xffa565, stroke: 0xe8823a } },
    ],
    [
        { theme: 'animals', label: 'Animals', page: 16, colors: { normal: 0xffe38f, hover: 0xffd24d, stroke: 0xe0ab1f } },
        { theme: 'colors', label: 'Colors', page: 10, colors: { normal: 0xffb3d9, hover: 0xff85bb, stroke: 0xe0568f } },
        { theme: 'numbers', label: 'Numbers', page: 9, colors: { normal: 0xcdb3f7, hover: 0xa981f0, stroke: 0x7a52cc } },
    ],
];

// const CHRISTMAS_COLORS = { normal: 0xff9eb0, hover: 0xff6f8f, stroke: 0xd94066 };


export default class StartMenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'CapybaraStartScene' });
    }

    preload() {
        const svg = (key, file, scaleFactor=2) => this.load.svg(key, `${ASSETS}/images/${file}`, { scale: scaleFactor });
        const img = (key, file) => this.load.image(key, `${ASSETS}/images/${file}`);
        const snd = (key, file) => this.load.audio(key, `${ASSETS}/sounds/${file}`);

        // Backdrops used by other scenes (the start menu itself is drawn with Phaser graphics)
        svg('bg_gameover', 'bg_gameover.svg');
        svg('bg_newhighscore', 'bg_newhighscore.svg');
        // svg('bg_halloween', 'bg_halloween.svg');
        // svg('bg_halloween_gameover', 'bg_halloween_gameover.svg');
        // svg('bg_halloween_highscore', 'bg_halloween_highscore.svg');
        // img('bg_christmas', 'bg_christmas.png');
        // svg('bg_christmas_gameover', 'bg_christmas_gameover.svg');
        // svg('bg_christmas_highscore', 'bg_christmas_highscore.svg');

        svg('pow1', 'pow1.svg');
        svg('pow2', 'pow2.svg');

        // Start menu assets
        img('start_left_tree', 'start_left_tree.png');
        img('start_right_tree', 'start_right_tree.png');

        // Characters (walk cycle frames)
        img('capybara_a', 'capybara_a.png');
        img('capybara_b', 'capybara_b.png');
        img('capybara_c', 'capybara_c.png');
        for (let i = 1; i <= 10; i++) {
            img(`witch_capy${i}`, `witch_capy${i}.png`);
        }
        svg('santa_capy1', 'santa_capy1.svg');
        for (let i = 2; i <= 10; i++) {
            img(`santa_capy${i}`, `santa_capy${i}.png`);
        }

        // Falling items and catch feedback
        svg('orange', 'orange.svg', 0.25);
        svg('jackolantern', 'jackolantern.svg');
        svg('present', 'present.svg');
        svg('correct', 'correct.svg');
        svg('wrong', 'wrong.svg');
        img('capy_heart', 'capy_heart.png');

        // Sounds
        snd('pop', 'pop.wav');
        snd('sfx_correct', 'correct.wav');
        snd('sfx_error', 'error.wav');
        snd('dundundunnn', 'dundundunnn.wav');
        snd('victory', 'victory.wav');
    }

    create() {
        const width = this.scale.width;
        const height = this.scale.height;
        const centerX = width / 2;
        const centerY = height / 2;
        const scaleUnit = Math.min(width / 480, height / 360);      // Scale factor relative to the game's original 480x360 design resolution.

        // ── Background: orange orchard ──────────────────────────────
        drawOrchardScene(this, width, height, scaleUnit);

        // ── Title ────────────────────────────────────────────────────
        const title = this.add.text(centerX, height  * 0.1, 'Capybara Catch!', {
            fontFamily: FONT,
            fontSize: `${Math.round(38 * scaleUnit)}px`,
            fontStyle: 'bold',
            color: '#b25fd1',
            stroke: '#ffffff',
            strokeThickness: 5 * scaleUnit,
        }).setOrigin(0.5).setAlpha(0);
        title.setShadow(0, 0, '#ffc2ec', 16 * scaleUnit, true, true);

        const sliceR = 30 * scaleUnit;
        const sliceGap = title.width / 2 + sliceR + 12 * scaleUnit;

        const subtitle = this.add.text(centerX, height * 0.21, 'Pick a theme!', {
            fontFamily: FONT,
            fontSize: `${Math.round(17 * scaleUnit)}px`,
            color: '#8a7a9e',
        }).setOrigin(0.5).setAlpha(0);

        // ── Theme buttons (drawn as oranges) ──────────────────────────
        const cols = [width * 0.3, width * 0.5, width * 0.7];
        const rows = [height * 0.4, height * 0.7];
        const buttonGroups = [];
        THEME_GRID.forEach((row, r) => {
            row.forEach((themeConfig, tc) => {
                buttonGroups.push(this.createThemeButton(cols[tc], rows[r], scaleUnit, themeConfig));
            });
        });

        // const christmasGroup = this.createChristmasButton(centerX, height * 0.81, scaleUnit);

        // ── Footer ───────────────────────────────────────────────────
        const footer1 = this.add.text(centerX, height * 0.9, 'Use your My Picture Dictionary!', {
            fontFamily: FONT,
            fontSize: `${Math.round(13 * scaleUnit)}px`,
            fontStyle: 'italic',
            color: '#9c8ab0',
        }).setOrigin(0.5).setAlpha(0);

        const footer2 = this.add.text(centerX, height * 0.96, '上の日本語に合う英語の言葉をキャッチしよう！ ← → キーで動くよ', {
            fontFamily: FONT,
            fontSize: `${Math.round(14 * scaleUnit)}px`,
            color: '#9c8ab0',
        }).setOrigin(0.5).setAlpha(0);

        // ── Staggered entrance ───────────────────────────────────────
        const fadeIn = (targets, delay, duration = 380) => {
            this.tweens.add({ targets, alpha: 1, delay, duration, ease: 'Sine.Out' });
        };
        fadeIn(title, 100);
        fadeIn(subtitle, 220);
        buttonGroups.forEach((group, i) => fadeIn(group, 340 + i * 60));
        // fadeIn(christmasGroup, 340 + buttonGroups.length * 60 + 60);
        fadeIn([footer1, footer2], 340 + buttonGroups.length * 60 + 160);
    }

    /** A theme button drawn as a whole orange, tinted per-theme; recolored on hover. */
    createThemeButton(centerX, centerY, scaleUnit, themeConfig) {
        const diameter = 80 * scaleUnit;

        // text showing the page number in New Horizon 5/6 My Picture Dictionary (for reference when looking up words)
        // const pageText = this.add.text(centerX, centerY + diameter / 2 + 16 * scaleUnit, `p. ${themeConfig.page}`, {
        //     fontFamily: 'sans-serif',
        //     fontSize: `${Math.round(11 * scaleUnit)}px`,
        //     color: '#8a7a9e',
        // }).setOrigin(0.5).setAlpha(0);

        // text showing the theme label
        const label_text = this.add.text(centerX, centerY, themeConfig.label, {
            fontFamily: 'sans-serif',
            fontSize: `${Math.round(14 * scaleUnit)}px`,
            color: '#333333',
        }).setOrigin(0.5).setAlpha(0);

        const orangeItems = this.createOrangeButton(centerX, centerY, diameter, scaleUnit, themeConfig.label, themeConfig.theme);
        // return [...orangeItems, pageText];
        return orangeItems;
    }

    /** Festive bonus button unlocking the Christmas mode. */
    // createChristmasButton(centerX, centerY, scaleUnit) {
    //     return this.createOrangeButton(centerX, centerY, 100 * scaleUnit, scaleUnit, CHRISTMAS_COLORS, '🎄 Christmas!', 'christmas');
    // }

    /** A round fruit-shaped button (rind, gloss, navel, stem+leaf) recolored per theme on hover. */
    createOrangeButton(centerX, centerY, diameter, scaleUnit, label, theme) {
        // ── Orange Shape ────────────────────────────────────────────────────
        const radius = diameter / 2;
        const colors = { normal: 0xffc79a, hover: 0xffa565, stroke: 0xe8823a };
        const graphics = this.add.graphics().setPosition(centerX, centerY).setAlpha(0);
        const draw = (hover) => {
            const rind = hover ? colors.hover : colors.normal;
            graphics.clear();

            // Soft drop shadow
            graphics.fillStyle(0x000000, 0.08);
            graphics.fillEllipse(0, radius * 0.85, radius * 1.3, radius * 0.32);

            // Stem + leaf
            graphics.fillStyle(0x6b4423, 1);
            graphics.fillRoundedRect(-2 * scaleUnit, -radius - 7 * scaleUnit, 4 * scaleUnit, 9 * scaleUnit, 2 * scaleUnit);
            graphics.fillStyle(0x4a9147, 1);
            graphics.beginPath();
            graphics.moveTo(2 * scaleUnit, -radius - 3 * scaleUnit);
            graphics.lineTo(18 * scaleUnit, -radius - 10 * scaleUnit);
            graphics.lineTo(6 * scaleUnit, -radius + 2 * scaleUnit);
            graphics.closePath();
            graphics.fillPath();

            // Rind
            graphics.fillStyle(rind, 1);
            graphics.fillCircle(0, 0, radius);
            graphics.lineStyle(2.5 * scaleUnit, colors.stroke, 0.9);
            graphics.strokeCircle(0, 0, radius);

            // Gloss highlight + navel
            graphics.fillStyle(0xffffff, 0.35);
            graphics.fillEllipse(-radius * 0.32, -radius * 0.35, radius * 0.55, radius * 0.35);
            graphics.fillStyle(colors.stroke, 0.5);
            graphics.fillCircle(0, radius * 0.72, radius * 0.09);
        };
        draw(false);

        // ── Category Label Text ──────────────────────────────────────────────
        const text = this.add.text(centerX, centerY, label, {
            fontFamily: FONT,
            fontSize: `${Math.round(13 * scaleUnit)}px`,
            fontStyle: 'bold',
            color: '#4a3b63',
            align: 'center',
            wordWrap: { width: diameter * 0.8 },
        }).setOrigin(0.5).setAlpha(0);

        // ── Button Animations ─────────────────────────────────────────────────
        graphics.setInteractive({
            hitArea: new Phaser.Geom.Circle(0, 0, radius),
            hitAreaCallback: Phaser.Geom.Circle.Contains,
            useHandCursor: true,
        });
        graphics.on('pointerover', () => draw(true));
        graphics.on('pointerout', () => draw(false));
        graphics.on('pointerdown', () => {
            this.sound.play('pop');
            this.scene.start('CapybaraPlayScene', { theme });
        });

        return [graphics, text];
    }

    /** A quarter-circle orange slice: pointed tip at center, curved rind arc opposite, radiating pulp lines. */
    createOrangeSlice(x, y, radius, angleDeg) {
        const g = this.add.graphics().setPosition(x, y).setAngle(angleDeg).setAlpha(0);

        const start = Phaser.Math.DegToRad(-150);
        const end = Phaser.Math.DegToRad(-330);
        const steps = 16;

        // Sample the arc manually (not Graphics.slice) so the sweep direction can't
        // silently flip and fill the long 270° way round instead of the 90° wedge.
        const arcPoints = (radius) => {
            const pts = [];
            for (let i = 0; i <= steps; i++) {
                const a = Phaser.Math.Linear(start, end, i / steps);
                pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
            }
            return pts;
        };

        const fillWedge = (radius, color) => {
            const pts = arcPoints(radius);
            g.fillStyle(color, 1);
            g.beginPath();
            g.moveTo(0, 0);
            pts.forEach((p) => g.lineTo(p.x, p.y));
            g.closePath();
            g.fillPath();
        };

        fillWedge(r, 0xffab6b);
        fillWedge(r * 0.88, 0xfff6ec);
        fillWedge(r * 0.78, 0xffcf8a);

        // Radiating pulp lines from the tip to the rind
        const segments = 5;
        g.lineStyle(Math.max(1, r * 0.04), 0xfff6ec, 0.9);
        for (let i = 0; i <= segments; i++) {
            const a = Phaser.Math.Linear(start, end, i / segments);
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
            g.strokePath();
        }

        return g;
    }
}
