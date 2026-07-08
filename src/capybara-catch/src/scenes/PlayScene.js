import { WORD_LISTS } from '../data/words.js';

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
const STARTING_LIVES = 3;
const HALLOWEEN_UNLOCK_SCORE = 15;  // score needed to unlock the secret Halloween stage

const WALK_STEP = 5;                // stage px of movement per walk-cycle frame

const MODES = {
    normal: {
        bg: 'bg_game',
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
        bg: 'bg_halloween',
        bgGameOver: 'bg_halloween_gameover',
        bgHighScore: 'bg_halloween_highscore',
        item: 'jackolantern',
        frames: Array.from({ length: 10 }, (_, i) => `witch_capy${i + 1}`),
        artBox: null,
        highScoreKey: 'capybaraCatch.highScore.halloween',
    },
    christmas: {
        bg: 'bg_christmas',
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

        this.add.image(W / 2, H / 2, this.mode.bg).setDisplaySize(W, H);

        // Capybara: bottom-anchored so its feet sit on the ground line
        this.walkFrame = 0;
        this.walkDistance = 0;
        this.capy = this.add.sprite(this.sx(4), this.sy(GROUND_Y), this.mode.frames[0])
            .setOrigin(0.5, 1)
            .setScale(0.4 * this.SU)   // Scratch size 80% of double-resolution art
            .setDepth(20);

        // HUD
        const hudStyle = {
            fontFamily: FONT,
            fontSize: `${Math.round(18 * this.SU)}px`,
            color: '#ffffff',
            backgroundColor: '#e67e22',
            padding: { x: 8 * this.SU, y: 3 * this.SU },
        };
        this.scoreText = this.add.text(12 * this.SU, 12 * this.SU, '', hudStyle).setDepth(40);
        this.livesText = this.add.text(12 * this.SU, 44 * this.SU, '', hudStyle).setDepth(40);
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
        this.livesText.setText(`Lives: ${'❤'.repeat(Math.max(0, this.lives))}`);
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

        for (const item of this.items) {
            item.sprite.setVisible(false);
            item.label.setVisible(false);
        }
        this.targetBoxGfx.setVisible(false);
        this.targetText.setVisible(false);

        this.sound.play('dundundunnn');
        const overlay = this.add.image(W / 2, H / 2, this.mode.bgGameOver)
            .setDisplaySize(W, H)
            .setDepth(100);

        const highScore = this.loadHighScore();
        const style = {
            fontFamily: FONT,
            fontSize: `${Math.round(28 * this.SU)}px`,
            color: '#5533cc',
            stroke: '#ffffff',
            strokeThickness: 5 * this.SU,
        };
        this.add.text(W / 2, this.sy(30), `Score: ${this.score}`, style)
            .setOrigin(0.5).setDepth(101);
        this.add.text(W / 2, this.sy(-10), `High Score: ${Math.max(highScore, this.score)}`, style)
            .setOrigin(0.5).setDepth(101);

        this.time.delayedCall(2200, () => {
            let extraDelay = 0;
            if (this.score > highScore) {
                this.saveHighScore(this.score);
                overlay.setTexture(this.mode.bgHighScore).setDisplaySize(W, H);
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
        const buttonStyle = {
            fontFamily: FONT,
            fontSize: `${Math.round(20 * this.SU)}px`,
            color: '#ffffff',
            backgroundColor: '#444444',
            padding: { x: 20 * this.SU, y: 10 * this.SU },
        };

        const again = this.add.text(W / 2 - 90 * this.SU, this.sy(-110), 'Play Again', buttonStyle)
            .setOrigin(0.5).setDepth(101).setInteractive({ useHandCursor: true });
        again.on('pointerdown', () => {
            this.sound.play('pop');
            this.scene.restart({ theme: this.theme });
        });

        const menu = this.add.text(W / 2 + 90 * this.SU, this.sy(-110), 'Menu', buttonStyle)
            .setOrigin(0.5).setDepth(101).setInteractive({ useHandCursor: true });
        menu.on('pointerdown', () => {
            this.sound.play('pop');
            this.scene.start('CapybaraStartScene');
        });
    }
}
