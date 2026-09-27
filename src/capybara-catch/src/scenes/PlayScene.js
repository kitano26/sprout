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
const ITEM_SPEED_VARIANCE = 0.12;   // each item falls up to 12% slower than the base fall speed, never faster
const ITEM_SPAWN_STAGGER = 140;     // max extra stage px above the top an item can start
const ITEM_SCALE_CAP = 1.4;         // max play-piece size relative to the height-based scale
const FALL_SPEED_START = 1;         // px per Scratch frame
const FALL_SPEED_MAX = 8;
const FALL_SPEED_STEP = 0.25;       // added every FALL_SPEED_POINTS points scored
const FALL_SPEED_POINTS = 3;
const TARGET_WORD_CHANCE = 45;      // % chance a spawned item carries the target word
const START_DELAY_MS = 1500;
const FEEDBACK_MS = 700;            // how long the check/cross mark shows after a catch
const STARTING_LIVES = 3;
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
        // Play-piece scale: sits between height- and width-based scaling so
        // wide screens get bigger oranges/capybara instead of empty space,
        // capped so ultra-wide screens don't blow them up.
        this.IU = Math.min(Math.sqrt(this.SH * this.SV), this.SU * ITEM_SCALE_CAP);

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
            .setScale(0.4 * this.IU)   // Scratch size 80% of double-resolution art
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
            fontSize: `${Math.round(20 * this.SU)}px`,
            fontStyle: 'bold',
            color: '#7a4a1f',
        }).setOrigin(0.5).setDepth(31).setVisible(false);
        this.targetText.setShadow(0, 2 * this.SU, 'rgba(255, 200, 120, 0.9)', 6 * this.SU, false, true);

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

    /**
     * Targets come from a shuffled bag so every word gets a turn before any
     * repeats, and the same prompt never shows twice in a row across refills.
     */
    pickNewTarget() {
        if (!this.targetBag || this.targetBag.length === 0) {
            this.targetBag = Phaser.Utils.Array.Shuffle([...this.words.jp.keys()]);
            const last = this.targetBag.length - 1;
            if (last > 0 && this.targetBag[last] === this.targetIndex) {
                [this.targetBag[0], this.targetBag[last]] = [this.targetBag[last], this.targetBag[0]];
            }
        }
        this.targetIndex = this.targetBag.pop();
        this.targetText.setText(this.words.jp[this.targetIndex]).setVisible(true);

        const padX = 16 * this.SU;
        const padY = 6 * this.SU;
        const w = this.targetText.width + padX * 2;
        const h = this.targetText.height + padY * 2;
        const U = this.SU;
        const r = 12 * U;
        const inset = 4 * U;
        // Drawn around (0, 0) and placed at the text so the pop tween scales from the center
        this.targetBoxGfx.clear()
            // cream card with orange border + inner hairline, matching the score card
            .fillStyle(0xfff7ec, 0.97)
            .fillRoundedRect(-w / 2, -h / 2, w, h, r)
            .lineStyle(3 * U, 0xe67e22, 0.95)
            .strokeRoundedRect(-w / 2, -h / 2, w, h, r)
            .lineStyle(1 * U, 0xe67e22, 0.35)
            .strokeRoundedRect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2, r - inset)
            .setPosition(this.targetText.x, this.targetText.y)
            .setVisible(true);

        // Little pop each time a new target appears
        const targets = [this.targetBoxGfx, this.targetText];
        this.tweens.killTweensOf(targets);
        targets.forEach((t) => t.setScale(0.85));
        this.tweens.add({ targets, scale: 1, duration: 260, ease: 'Back.Out' });
    }

    isTargetWord(index) {
        // Compare by text: some lists contain the same English word twice
        return this.words.en[index] === this.words.en[this.targetIndex];
    }

    /**
     * 45% of the time an item carries the target word, otherwise a distractor.
     * Words already showing on other items are skipped so the lanes never
     * display the same word at once.
     */
    rollWordIndex(item) {
        const onScreen = new Set(this.items.filter((other) => other !== item)
            .map((other) => this.words.en[other.wordIndex]));
        const targetWord = this.words.en[this.targetIndex];
        if (!onScreen.has(targetWord) && Phaser.Math.Between(1, 100) <= TARGET_WORD_CHANCE) {
            return this.targetIndex;
        }
        const candidates = [...this.words.en.keys()].filter((i) => !this.isTargetWord(i));
        const fresh = candidates.filter((i) => !onScreen.has(this.words.en[i]));
        return Phaser.Utils.Array.GetRandom(fresh.length ? fresh : candidates);
    }

    spawnItem(lane) {
        const sprite = this.add.image(0, 0, this.mode.item)
            .setScale(0.25 * this.IU)   // Scratch size 50% of double-resolution art
            .setDepth(10);
        const label = this.add.text(0, 0, '', {
            fontFamily: FONT,
            fontSize: `${Math.round(16 * this.IU)}px`,
            color: '#5f4634',
            padding: { x: 8 * this.IU, y: 3 * this.IU },
        }).setOrigin(0.5).setDepth(11);
        // Rounded white pill behind the word, redrawn to fit whenever the word changes
        const labelBg = this.add.graphics().setDepth(10.5);

        const item = { sprite, label, labelBg, lane, wordIndex: 0, frozen: false };
        this.items.push(item);
        this.resetItem(item);
    }

    resetItem(item) {
        item.frozen = false;
        item.wordIndex = this.rollWordIndex(item);
        item.sprite.setTexture(this.mode.item);
        item.label.setText(this.words.en[item.wordIndex]);
        this.drawLabelBg(item);
        // Inset the lane by half the wider of orange/label so the word stays fully
        // on screen and doesn't spill into the next lane
        const half = Math.max(item.sprite.displayWidth, item.label.width) / 2;
        const laneLeft = this.sx(item.lane[0]) + half;
        const laneRight = this.sx(item.lane[1]) - half;
        const x = laneLeft < laneRight
            ? Phaser.Math.Between(laneLeft, laneRight)
            : (this.sx(item.lane[0]) + this.sx(item.lane[1])) / 2;
        // Random start height and speed per drop so the lanes don't fall in lockstep
        const stagger = Phaser.Math.FloatBetween(0, ITEM_SPAWN_STAGGER);
        item.speedFactor = Phaser.Math.FloatBetween(1 - ITEM_SPEED_VARIANCE, 1);
        item.sprite.setPosition(this.clampToScreenX(x, half), this.sy(ITEM_SPAWN_Y + stagger));
        this.positionLabel(item);
    }

    clampToScreenX(x, half) {
        const W = this.scale.width;
        return half * 2 >= W ? W / 2 : Phaser.Math.Clamp(x, half, W - half);
    }

    positionLabel(item) {
        item.label.setPosition(
            this.clampToScreenX(item.sprite.x, item.label.width / 2),
            item.sprite.y - item.sprite.displayHeight / 2 - item.label.height / 2 - 2 * this.IU
        );
        item.labelBg.setPosition(item.label.x, item.label.y);
    }

    drawLabelBg(item) {
        const w = item.label.width;
        const h = item.label.height;
        item.labelBg.clear()
            .fillStyle(0xffffff, 1)
            .fillRoundedRect(-w / 2, -h / 2, w, h, Math.min(10 * this.IU, h / 2));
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

            item.sprite.y += this.fallSpeed * item.speedFactor * 30 * this.SV * dt;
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
        const correct = this.isTargetWord(item.wordIndex);

        if (correct) {
            this.score += 1;
            this.fallSpeed = Math.min(FALL_SPEED_MAX, FALL_SPEED_START + Math.floor(this.score / FALL_SPEED_POINTS) * FALL_SPEED_STEP);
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
            item.labelBg.setVisible(false);
        }
        this.capy.setVisible(false);
        this.targetBoxGfx.setVisible(false);
        this.targetText.setVisible(false);
        this.scoreText.setVisible(false);
        this.livesIcons.forEach(icon => icon.setVisible(false));

        this.sound.play('dundundunnn');

        // ── "GAME OVER" banner up top, matching the start-menu title ──
        const gameOverBanner = this.add.text(cx, this.sy(150), 'GAME OVER', {
            fontFamily: FONT,
            fontSize: `${Math.round(38 * SU)}px`,
            fontStyle: 'bold',
            color: '#b25fd1',
            stroke: '#ffffff',
            strokeThickness: 5 * SU,
        }).setOrigin(0.5).setDepth(101);
        gameOverBanner.setShadow(0, 0, '#ffc2ec', 16 * SU, true, true);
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
        const badgeText = this.add.text(0, 0, '🌟 NEW BEST! 🌟', {
            fontFamily: FONT,
            fontSize: `${Math.round(18 * U)}px`,
            fontStyle: 'bold',
            color: '#735640',
        }).setOrigin(0.5);
        const badgeW = badgeText.width + 24 * U;
        const badgeH = badgeText.height + 8 * U;
        const badgeR = Math.min(12 * U, badgeH / 2);
        const badgeBg = this.add.graphics();
        badgeBg.fillStyle(0x67e175, 1);
        badgeBg.fillRoundedRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, badgeR);
        badgeBg.lineStyle(3 * U, 0x3fae4d, 0.95);
        badgeBg.strokeRoundedRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, badgeR);
        this.newBestBadge = this.add.container(cx, panelY - 4 * U, [badgeBg, badgeText])
            .setDepth(102).setVisible(false);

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

    /*************************
     * Holiday Stages
     *************************/
    
    /***** HALLOWEEN *****/
    // Secret stage reveal: flash the 隠しステージ burst, then jump into Halloween mode.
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
}
