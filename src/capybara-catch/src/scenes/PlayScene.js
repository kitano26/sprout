import { WORD_LISTS } from '../data/words.js';
import { drawOrchardScene } from '../orchardBackground.js';

// All tuning values are in Scratch stage units (480x360 stage, 30 fps),
// matching the original project, and get scaled to the real canvas at runtime.
const CAPY_SPEED = 5 * 30;          // 5 px per Scratch frame
const CAPY_MIN_X = -240;
const CAPY_MAX_X = 245;
const GROUND_Y = -160;              // where the capybaras' feet sit
const ITEM_SPAWN_Y = 180;
const ITEM_DESPAWN_Y = -160;
const ITEM_LANES = [[-238, -79], [-78, 79], [80, 238]];
const FALL_SPEED_START = 1;         // px per Scratch frame
const FALL_SPEED_MAX = 8;
const FALL_SPEED_STEP = 0.1;        // added whenever an item reaches the bottom
const TARGET_WORD_CHANCE = 45;      // % chance a spawned item carries the target word
const START_DELAY_MS = 1500;
const FEEDBACK_MS = 700;            // how long the check/cross mark shows after a catch
const STARTING_LIVES = 1;
const HALLOWEEN_UNLOCK_SCORE = 15;  // score needed to unlock the secret Halloween stage

const WALK_STEP = 5;                // stage px of movement per walk-cycle frame

const MODES = {
    normal: {
        bgGameOver: 'bg_gameover',
        bgHighScore: 'bg_newhighscore',
        item: 'orange',
        // Same frame order as the original capybara costume list
        frames: ['capybara_a', 'capybara_b', 'capybara_b', 'capybara_c', 'capybara_a',
                 'capybara_b', 'capybara_b', 'capybara_b', 'capybara_a', 'capybara_c'],
        // The capybara art only fills part of its 620x620 texture
        artBox: { left: 167, top: 431, right: 422, bottom: 614 },
        highScoreKey: 'capybaraCatch.highScore.normal',
    },
    halloween: {
        bgGameOver: 'bg_halloween_gameover',
        bgHighScore: 'bg_halloween_highscore',
        item: 'jackolantern',
        frames: Array.from({ length: 10 }, (_, i) => `witch_capy${i + 1}`),
        artBox: null,
        highScoreKey: 'capybaraCatch.highScore.halloween',
    },
    christmas: {
        bgGameOver: 'bg_christmas_gameover',
        bgHighScore: 'bg_christmas_highscore',
        item: 'present',
        frames: Array.from({ length: 10 }, (_, i) => `santa_capy${i + 1}`),
        artBox: null,
        highScoreKey: 'capybaraCatch.highScore.christmas',
    },
};

const FONT = '"Comic Sans MS", "Hiragino Kaku Gothic ProN", sans-serif';

export default class PlayScene extends Phaser.Scene {
    constructor() {
        super({ key: 'CapybaraPlayScene' });
    }

    init(data) {
        this.theme = data && data.theme;
    }

    create() {
        // Entered directly (e.g. from the top-level menu) — go pick a theme first
        if (!this.theme || !WORD_LISTS[this.theme]) {
            this.scene.start('CapybaraStartScene');
            return;
        }

        const W = this.scale.width;
        const H = this.scale.height;
        this.SU = Math.min(W / 480, H / 360);   // sprite scale, stage px -> screen px
        this.SH = W / 480;                      // horizontal position scale
        this.SV = H / 360;                      // vertical position scale
        this.sx = (x) => (x + 240) / 480 * W;
        this.sy = (y) => (180 - y) / 360 * H;

        this.mode = MODES[this.theme] || MODES.normal;
        this.words = WORD_LISTS[this.theme];

        this.state = 'intro';
        this.score = 0;
        this.lives = STARTING_LIVES;
        this.fallSpeed = FALL_SPEED_START;

        drawOrchardScene(this, W, H, this.SU, { trees: false });

        // Capybara: bottom-anchored so its feet sit on the ground line
        this.walkFrame = 0;
        this.walkDistance = 0;
        this.capy = this.add.sprite(this.sx(4), this.sy(GROUND_Y), this.mode.frames[0])
            .setOrigin(0.5, 1)
            .setScale(0.4 * this.SU)   // Scratch size 80% of double-resolution art
            .setDepth(20);

        // HUD — clean outlined score, no background block
        const hudStyle = {
            fontFamily: FONT,
            fontSize: `${Math.round(22 * this.SU)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#8a4b1f',
            strokeThickness: Math.max(3, Math.round(4 * this.SU)),
        };
        this.scoreText = this.add.text(14 * this.SU, 12 * this.SU, '', hudStyle).setDepth(40);
        this.scoreText.setShadow(0, 2 * this.SU, 'rgba(0, 0, 0, 0.25)', 4 * this.SU, false, true);

        const heartSize = 30 * this.SU;
        const heartGap = heartSize;
        const heartsY = 44 * this.SU + this.scoreText.height * 0.5;
        this.livesIcons = Array.from({ length: STARTING_LIVES }, (_, i) => {
            const x = 12 * this.SU + heartSize / 2 + i * heartGap;
            return this.add.image(x, heartsY, 'capy_heart')
                .setDisplaySize(heartSize, heartSize)
                .setDepth(40);
        });
        this.updateHud();

        // Target word box (top center)
        this.targetBoxGfx = this.add.graphics().setDepth(30).setVisible(false);
        this.targetText = this.add.text(W / 2, this.sy(155), '', {
            fontFamily: FONT,
            fontSize: `${Math.round(26 * this.SU)}px`,
            color: '#333333',
        }).setOrigin(0.5).setDepth(31).setVisible(false);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.input.keyboard.on('keydown-ESC', () => {
            if (this.state !== 'gameover') this.scene.start('CapybaraStartScene');
        });

        this.items = [];
        // Like the original: a beat to get ready before words start falling
        this.time.delayedCall(START_DELAY_MS, () => {
            if (this.state !== 'intro') return;
            this.pickNewTarget();
            for (const lane of ITEM_LANES) this.spawnItem(lane);
            this.state = 'play';
        });
    }

    updateHud() {
        this.scoreText.setText(`Score: ${this.score}`);
        this.livesIcons.forEach((icon, i) => icon.setAlpha(i < this.lives ? 1 : 0.2));
    }

    pickNewTarget() {
        this.targetIndex = Phaser.Math.Between(0, this.words.jp.length - 1);
        this.targetText.setText(this.words.jp[this.targetIndex]).setVisible(true);

        const padX = 24 * this.SU;
        const padY = 10 * this.SU;
        const w = this.targetText.width + padX * 2;
        const h = this.targetText.height + padY * 2;
        this.targetBoxGfx.clear()
            .fillStyle(0xffffff, 0.95)
            .lineStyle(4 * this.SU, 0xe67e22, 1)
            .fillRoundedRect(this.targetText.x - w / 2, this.targetText.y - h / 2, w, h, 12 * this.SU)
            .strokeRoundedRect(this.targetText.x - w / 2, this.targetText.y - h / 2, w, h, 12 * this.SU)
            .setVisible(true);
    }

    /** 45% of the time an item carries the target word, otherwise a random one. */
    rollWordIndex() {
        if (Phaser.Math.Between(1, 100) < TARGET_WORD_CHANCE) return this.targetIndex;
        return Phaser.Math.Between(0, this.words.en.length - 1);
    }

    spawnItem(lane) {
        const sprite = this.add.image(0, 0, this.mode.item)
            .setScale(0.25 * this.SU)   // Scratch size 50% of double-resolution art
            .setDepth(10);
        const label = this.add.text(0, 0, '', {
            fontFamily: FONT,
            fontSize: `${Math.round(16 * this.SU)}px`,
            color: '#333333',
            backgroundColor: '#ffffff',
            padding: { x: 8 * this.SU, y: 3 * this.SU },
        }).setOrigin(0.5).setDepth(11);

        const item = { sprite, label, lane, wordIndex: 0, frozen: false };
        this.items.push(item);
        this.resetItem(item);
    }

    resetItem(item) {
        item.frozen = false;
        item.wordIndex = this.rollWordIndex();
        item.sprite.setTexture(this.mode.item);
        item.sprite.setPosition(
            this.sx(Phaser.Math.Between(item.lane[0], item.lane[1])),
            this.sy(ITEM_SPAWN_Y)
        );
        item.label.setText(this.words.en[item.wordIndex]);
        this.positionLabel(item);
    }

    positionLabel(item) {
        item.label.setPosition(
            item.sprite.x,
            item.sprite.y - item.sprite.displayHeight / 2 - item.label.height / 2 - 2 * this.SU
        );
    }

    capyArtRect() {
        const s = this.capy;
        const box = this.mode.artBox || { left: 0, top: 0, right: s.frame.width, bottom: s.frame.height };
        const scale = s.scaleX;
        const left = s.x - s.displayWidth / 2 + box.left * scale;
        const top = s.y - s.displayHeight + box.top * scale;
        return new Phaser.Geom.Rectangle(left, top, (box.right - box.left) * scale, (box.bottom - box.top) * scale);
    }

    itemRect(item) {
        const s = item.sprite;
        const w = s.displayWidth * 0.8;
        const h = s.displayHeight * 0.8;
        return new Phaser.Geom.Rectangle(s.x - w / 2, s.y - h / 2, w, h);
    }

    update(time, delta) {
        if (this.state !== 'play' && this.state !== 'intro') return;
        const dt = delta / 1000;

        // Capybara movement
        let dx = 0;
        if (this.cursors.right.isDown) dx += CAPY_SPEED * dt;
        if (this.cursors.left.isDown) dx -= CAPY_SPEED * dt;
        if (dx !== 0) {
            this.capy.x = Phaser.Math.Clamp(
                this.capy.x + dx * this.SH,
                this.sx(CAPY_MIN_X),
                this.sx(CAPY_MAX_X)
            );
            this.walkDistance += Math.abs(dx);
            while (this.walkDistance >= WALK_STEP) {
                this.walkDistance -= WALK_STEP;
                this.walkFrame = (this.walkFrame + 1) % this.mode.frames.length;
                this.capy.setTexture(this.mode.frames[this.walkFrame]);
            }
        }

        if (this.state !== 'play') return;
        const capyRect = this.capyArtRect();

        for (const item of this.items) {
            if (item.frozen) continue;

            item.sprite.y += this.fallSpeed * 30 * this.SV * dt;
            this.positionLabel(item);

            if (item.sprite.y > this.sy(ITEM_DESPAWN_Y)) {
                if (this.fallSpeed < FALL_SPEED_MAX) {
                    this.fallSpeed = Math.min(FALL_SPEED_MAX, this.fallSpeed + FALL_SPEED_STEP);
                }
                this.resetItem(item);
                continue;
            }

            if (Phaser.Geom.Intersects.RectangleToRectangle(capyRect, this.itemRect(item))) {
                this.onCatch(item);
            }
        }
    }

    onCatch(item) {
        item.frozen = true;
        const correct = item.wordIndex === this.targetIndex;

        if (correct) {
            this.score += 1;
            this.sound.play('sfx_correct');
            item.sprite.setTexture('correct');
            this.pickNewTarget();
        } else {
            this.lives -= 1;
            this.sound.play('sfx_error');
            item.sprite.setTexture('wrong');
        }
        this.updateHud();

        if (this.lives <= 0) {
            this.state = 'gameover';
            this.time.delayedCall(FEEDBACK_MS, () => this.gameOver());
            return;
        }

        this.time.delayedCall(FEEDBACK_MS, () => {
            if (this.state === 'play') this.resetItem(item);
        });
    }

    loadHighScore() {
        try {
            return parseInt(localStorage.getItem(this.mode.highScoreKey), 10) || 0;
        } catch (e) {
            return 0;
        }
    }

    saveHighScore(value) {
        try {
            localStorage.setItem(this.mode.highScoreKey, String(value));
        } catch (e) { /* private browsing etc. — high score just won't persist */ }
    }

    gameOver() {
        const W = this.scale.width;
        const H = this.scale.height;
        const cx = W / 2;
        const cy = H / 2;
        // Scale factor relative to the game's original 480x360 design resolution.
        const SU = Math.min(W / 480, H / 360);

        // ── Background: orange orchard ──────────────────────────────
        drawOrchardScene(this, W, H, SU);

        // hide gameplay elements
        for (const item of this.items) {
            item.sprite.setVisible(false);
            item.label.setVisible(false);
        }
        this.capy.setVisible(false);
        this.targetBoxGfx.setVisible(false);
        this.targetText.setVisible(false);
        this.scoreText.setVisible(false);
        this.livesIcons.forEach(icon => icon.setVisible(false));

        this.sound.play('dundundunnn');

        // ── "GAME OVER" banner up top, themed to the orchard ───────
        const gameOverBanner = this.add.text(cx, this.sy(150), 'GAME OVER', {
            fontFamily: FONT,
            fontSize: `${Math.round(44 * SU)}px`,
            fontStyle: 'bold',
            color: '#fff3e0',
            stroke: '#c0531b',
            strokeThickness: Math.max(4, Math.round(6 * SU)),
        }).setOrigin(0.5).setDepth(101);
        gameOverBanner.setShadow(0, 3 * SU, 'rgba(192, 83, 27, 0.55)', 8 * SU, false, true);
        gameOverBanner.setScale(1.25).setAlpha(0);
        this.tweens.add({ targets: gameOverBanner, scale: 1, alpha: 1, duration: 320, ease: 'Back.Out' });

        const highScore = this.loadHighScore();
        const isNewBest = this.score > highScore;
        const bestValue = Math.max(highScore, this.score);

        // ── Kata-style score card, themed to the orange orchard ─────
        const U = this.SU;
        const panelW = 320 * U;
        const panelH = 176 * U;
        const panelX = cx - panelW / 2;
        const panelY = cy - panelH / 2 - 12 * U;
        const r = 18 * U;

        const panel = this.add.graphics().setDepth(100);
        panel.fillStyle(0xfff7ec, 0.96);
        panel.fillRoundedRect(panelX, panelY, panelW, panelH, r);
        panel.lineStyle(3 * U, 0xe67e22, 0.95);
        panel.strokeRoundedRect(panelX, panelY, panelW, panelH, r);
        panel.lineStyle(1 * U, 0xe67e22, 0.3);
        panel.strokeRoundedRect(panelX + 6 * U, panelY + 6 * U, panelW - 12 * U, panelH - 12 * U, r - 4 * U);

        const glow = (t) => t.setShadow(0, 2 * U, 'rgba(255, 200, 120, 0.9)', 6 * U, false, true);
        const label = (y, s, fs) => this.add.text(cx, panelY + y * U, s, {
            fontFamily: FONT,
            fontSize: `${Math.round(fs * U)}px`,
            fontStyle: 'bold',
            color: '#c67a2e',
        }).setOrigin(0.5).setDepth(101).setAlpha(0.8);

        label(26, 'SCORE', 13);
        glow(this.add.text(cx, panelY + 58 * U, `${this.score}`, {
            fontFamily: FONT,
            fontSize: `${Math.round(46 * U)}px`,
            fontStyle: 'bold',
            color: '#7a4a1f',
        }).setOrigin(0.5).setDepth(101));

        this.add.graphics().setDepth(101)
            .lineStyle(1 * U, 0xe67e22, 0.35)
            .lineBetween(cx - 110 * U, panelY + 92 * U, cx + 110 * U, panelY + 92 * U);

        label(112, 'BEST', 12);
        this.add.text(cx, panelY + 138 * U, `${bestValue}`, {
            fontFamily: FONT,
            fontSize: `${Math.round(26 * U)}px`,
            fontStyle: 'bold',
            color: '#a56a30',
        }).setOrigin(0.5).setDepth(101);

        // "NEW BEST!" badge — hidden until the win stinger fires
        this.newBestBadge = this.add.text(cx, panelY - 4 * U, '🌟 NEW BEST! 🌟', {
            fontFamily: FONT,
            fontSize: `${Math.round(18 * U)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            backgroundColor: '#f4a53b',
            padding: { x: 12 * U, y: 4 * U },
        }).setOrigin(0.5).setDepth(102).setVisible(false);

        this.time.delayedCall(2200, () => {
            let extraDelay = 0;
            if (isNewBest) {
                this.saveHighScore(this.score);
                this.newBestBadge.setVisible(true).setAlpha(0);
                this.tweens.add({ targets: this.newBestBadge, alpha: 1, duration: 300, ease: 'Sine.Out' });
                this.sound.play('victory');
                extraDelay = 2000;
            }
            this.time.delayedCall(extraDelay, () => this.afterGameOver());
        });
    }

    afterGameOver() {
        const unlocked = this.registry.get('capyHalloweenUnlocked');
        if (this.mode === MODES.normal && this.score > HALLOWEEN_UNLOCK_SCORE && !unlocked) {
            this.registry.set('capyHalloweenUnlocked', true);
            this.showHalloweenUnlock();
            return;
        }
        this.showEndButtons();
    }

    /** Secret stage reveal: flash the 隠しステージ burst, then jump into Halloween mode. */
    showHalloweenUnlock() {
        const W = this.scale.width;
        const H = this.scale.height;
        const pow = this.add.image(W / 2, H / 2, 'pow1')
            .setScale(0.25 * this.SU)
            .setDepth(110);

        let flashes = 0;
        this.time.addEvent({
            delay: 300,
            repeat: 5,
            callback: () => {
                flashes += 1;
                pow.setTexture(flashes % 2 === 0 ? 'pow1' : 'pow2');
                this.sound.play('pop');
                if (flashes === 6) {
                    this.scene.restart({ theme: 'halloween' });
                }
            },
        });
    }

    showEndButtons() {
        const W = this.scale.width;
        const U = this.SU;
        const cy = this.scale.height / 2;
        const y = cy + 132 * U;   // clear of the score card (bottom sits at ~cy + 76U)
        const d = 56 * U;

        this.makeOrangeButton(W / 2 - 66 * U, y, d, U, 'Play\nAgain',
            () => this.scene.restart({ theme: this.theme }));
        this.makeOrangeButton(W / 2 + 66 * U, y, d, U, 'Menu',
            () => this.scene.start('CapybaraStartScene'));
    }

    /** A round orange button matching the start menu, with a centered label. */
    makeOrangeButton(cx, cy, diameter, U, label, onClick) {
        const radius = diameter / 2;
        const colors = { normal: 0xffc79a, hover: 0xffa565, stroke: 0xe8823a };
        const g = this.add.graphics().setPosition(cx, cy).setDepth(101);

        const draw = (hover) => {
            g.clear();
            // Soft drop shadow
            g.fillStyle(0x000000, 0.08);
            g.fillEllipse(0, radius * 0.85, radius * 1.3, radius * 0.32);
            // Stem + leaf
            g.fillStyle(0x6b4423, 1);
            g.fillRoundedRect(-2 * U, -radius - 7 * U, 4 * U, 9 * U, 2 * U);
            g.fillStyle(0x4a9147, 1);
            g.beginPath();
            g.moveTo(2 * U, -radius - 3 * U);
            g.lineTo(18 * U, -radius - 10 * U);
            g.lineTo(6 * U, -radius + 2 * U);
            g.closePath();
            g.fillPath();
            // Rind
            g.fillStyle(hover ? colors.hover : colors.normal, 1);
            g.fillCircle(0, 0, radius);
            g.lineStyle(2.5 * U, colors.stroke, 0.9);
            g.strokeCircle(0, 0, radius);
            // Gloss highlight + navel
            g.fillStyle(0xffffff, 0.35);
            g.fillEllipse(-radius * 0.32, -radius * 0.35, radius * 0.55, radius * 0.35);
            g.fillStyle(colors.stroke, 0.5);
            g.fillCircle(0, radius * 0.72, radius * 0.09);
        };
        draw(false);

        const text = this.add.text(cx, cy, label, {
            fontFamily: FONT,
            fontSize: `${Math.round(11 * U)}px`,
            fontStyle: 'bold',
            color: '#4a3b63',
            align: 'center',
            wordWrap: { width: diameter * 0.9 },
        }).setOrigin(0.5).setDepth(102);

        g.setInteractive({
            hitArea: new Phaser.Geom.Circle(0, 0, radius),
            hitAreaCallback: Phaser.Geom.Circle.Contains,
            useHandCursor: true,
        });
        g.on('pointerover', () => draw(true));
        g.on('pointerout', () => draw(false));
        g.on('pointerdown', () => {
            this.sound.play('pop');
            onClick();
        });

        return [g, text];
    }
}
