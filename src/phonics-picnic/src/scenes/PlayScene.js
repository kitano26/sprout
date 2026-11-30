import { getLevelLetters } from '../data/worldContent.js';
import { getLetterAudioFile } from '../data/letterAudio.js';

const ANT_SCALE = 0.25;
const ANT_SPEED = 120;
const TURN_INTERVAL_MIN = 800;
const TURN_INTERVAL_MAX = 2400;
const ANT_COUNT = 5;

export default class PlayScene extends Phaser.Scene {
    constructor() {
        super({ key: 'PicnicPlayScene' });
    }

    init(data) {
        this.world = data && data.world ? data.world : 1;
        this.level = data && data.level ? data.level : 1;
        this.letters = getLevelLetters(this.world, this.level);
    }

    preload() {
        this.load.image('blueGinghamTile', './src/phonics-picnic/assets/images/blueGinghamTile.png');
        this.load.image('redAnt', './src/phonics-picnic/assets/images/redAnt.png');
        this.load.image('hand', './src/phonics-picnic/assets/images/hand.png');

        this.letters.forEach((letter) => {
            const file = getLetterAudioFile(letter);
            if (file) {
                this.load.audio(`snd_${letter}`, `./src/phonics-picnic/assets/audio/${file}.mp3`);
            }
        });
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;

        this.textures.get('blueGinghamTile').setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.add.tileSprite(0, 0, W, H, 'blueGinghamTile').setOrigin(0, 0);

        this.ants = [];

        // Audio prompt + replay button (audio is the prompt, not text)
        this.add.text(W / 2, 16, 'Listen and swat the matching ant!', {
            fontFamily: 'Comic Sans MS',
            fontSize: '20px',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 4,
        }).setOrigin(0.5, 0).setDepth(50);

        const replayBtn = this.add.text(W / 2, 48, '🔊 Replay Sound', {
            fontFamily: 'Comic Sans MS',
            fontSize: '20px',
            color: '#ffffff',
            backgroundColor: '#2a5d34',
            padding: { x: 12, y: 6 },
        }).setOrigin(0.5, 0).setDepth(50).setInteractive({ useHandCursor: true });
        replayBtn.on('pointerdown', () => this.playTargetSound());

        this.pickNewTarget();

        // Create ants
        for (let i = 0; i < ANT_COUNT; i++) {
            const x = Phaser.Math.Between(100, W - 100);
            const y = Phaser.Math.Between(100, H - 100);
            const letter = Phaser.Utils.Array.GetRandom(this.letters);

            const sprite = this.physics.add.sprite(x, y, 'redAnt').setScale(ANT_SCALE);
            const label = this.add.text(x, y - 20, letter, {
                fontFamily: 'Comic Sans MS',
                fontSize: '50px',
                color: '#ffffff',
                stroke: '#000000',
                strokeThickness: 4,
            }).setOrigin(0.5);

            const ant = { sprite, label, letter, dirTimer: null, hit: false };
            this.ants.push(ant);
            this.pickNewDirection(ant);
        }
        this.ensureTargetPresent();

        // Cursor
        this.sys.game.canvas.style.cursor = 'none';
        this.cursor = this.add.image(0, 0, 'hand')
            .setScale(0.2)
            .setOrigin(0, 0)
            .setDepth(100);

        // Score
        this.score = 0;
        this.scoreText = this.add.text(16, 16, 'Score: 0', {
            fontFamily: 'Comic Sans MS',
            fontSize: '32px',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 4,
        }).setDepth(50);

        this.add.text(W - 16, 16, `World ${this.world} - Level ${this.level}`, {
            fontFamily: 'Comic Sans MS',
            fontSize: '20px',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 3,
        }).setOrigin(1, 0).setDepth(50);

        const backBtn = this.add.text(16, H - 16, '← Levels', {
            fontFamily: 'Comic Sans MS',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: '#2a5d34',
            padding: { x: 10, y: 5 },
        }).setOrigin(0, 1).setDepth(50).setInteractive({ useHandCursor: true });
        backBtn.on('pointerdown', () => {
            this.sys.game.canvas.style.cursor = 'default';
            this.scene.start('PicnicLevelSelectScene', { world: this.world });
        });

        this.input.on('pointerdown', (ptr) => {
            if (!ptr.leftButtonDown()) return;

            // Swat animation on every click
            this.tweens.killTweensOf(this.cursor);
            this.cursor.setScale(0.12);
            this.tweens.add({
                targets: this.cursor,
                scaleX: 0.2,
                scaleY: 0.2,
                duration: 180,
                ease: 'Back.Out',
            });

            const ring = this.add.circle(ptr.x, ptr.y, 8, 0xffff00, 0.8).setDepth(90);
            this.tweens.add({
                targets: ring,
                radius: 36,
                alpha: 0,
                duration: 250,
                ease: 'Sine.Out',
                onComplete: () => ring.destroy(),
            });

            const cursorBounds = this.cursor.getBounds();
            for (const ant of this.ants) {
                if (ant.hit) continue;
                if (!Phaser.Geom.Intersects.RectangleToRectangle(cursorBounds, ant.sprite.getBounds())) continue;

                ant.hit = true;
                const correct = ant.letter === this.target;
                if (correct) {
                    this.score++;
                    this.scoreText.setText(`Score: ${this.score}`);
                    this.showSwatFeedback(ant.sprite.x, ant.sprite.y);
                    this.pickNewTarget();
                } else {
                    this.showMissFeedback(ant.sprite.x, ant.sprite.y);
                }

                ant.sprite.setVisible(false);
                ant.sprite.body.setVelocity(0, 0);
                ant.label.setVisible(false);
                if (ant.dirTimer) ant.dirTimer.remove(false);

                this.time.delayedCall(800, () => {
                    const x = Phaser.Math.Between(100, this.scale.width - 100);
                    const y = Phaser.Math.Between(100, this.scale.height - 100);
                    ant.letter = Phaser.Utils.Array.GetRandom(this.letters);
                    ant.label.setText(ant.letter);
                    ant.sprite.setPosition(x, y);
                    ant.sprite.setVisible(true);
                    ant.label.setVisible(true);
                    ant.hit = false;
                    this.pickNewDirection(ant);
                    this.ensureTargetPresent();
                });

                break; // only swat one ant per click
            }
        });
    }

    pickNewTarget() {
        const choices = this.letters.length > 1
            ? this.letters.filter((l) => l !== this.target)
            : this.letters;
        this.target = Phaser.Utils.Array.GetRandom(choices);
        this.playTargetSound();
        this.ensureTargetPresent();
    }

    playTargetSound() {
        const key = `snd_${this.target}`;
        if (this.cache.audio.exists(key)) {
            this.sound.play(key);
        }
    }

    ensureTargetPresent() {
        const activeAnts = this.ants.filter((a) => !a.hit);
        if (activeAnts.length === 0) return;
        if (activeAnts.some((a) => a.letter === this.target)) return;

        const chosen = Phaser.Utils.Array.GetRandom(activeAnts);
        chosen.letter = this.target;
        chosen.label.setText(this.target);
    }

    showMissFeedback(x, y) {
        const pop = this.add.text(x, y, 'Miss!', {
            fontFamily: 'Comic Sans MS',
            fontSize: '32px',
            color: '#8899aa',
            stroke: '#000000',
            strokeThickness: 4,
        }).setOrigin(0.5).setDepth(60);

        this.tweens.add({
            targets: pop,
            y: y - 60,
            alpha: 0,
            duration: 600,
            ease: 'Sine.Out',
            onComplete: () => pop.destroy(),
        });
    }

    showSwatFeedback(x, y) {
        const pop = this.add.text(x, y, 'SWAT!', {
            fontFamily: 'Comic Sans MS',
            fontSize: '40px',
            color: '#ff2222',
            stroke: '#000000',
            strokeThickness: 4,
        }).setOrigin(0.5).setDepth(60);

        this.tweens.add({
            targets: pop,
            y: y - 80,
            alpha: 0,
            duration: 700,
            ease: 'Sine.Out',
            onComplete: () => pop.destroy(),
        });
    }

    pickNewDirection(ant) {
        if (ant.dirTimer) ant.dirTimer.remove(false);
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        ant.sprite.setVelocity(Math.cos(angle) * ANT_SPEED, Math.sin(angle) * ANT_SPEED);
        ant.dirTimer = this.time.delayedCall(
            Phaser.Math.Between(TURN_INTERVAL_MIN, TURN_INTERVAL_MAX),
            () => this.pickNewDirection(ant)
        );
    }

    update() {
        const W = this.scale.width;
        const H = this.scale.height;

        for (const ant of this.ants) {
            if (ant.hit) continue;

            const s = ant.sprite;
            const hw = (s.width * ANT_SCALE) / 2;
            const hh = (s.height * ANT_SCALE) / 2;

            let vx = s.body.velocity.x;
            let vy = s.body.velocity.y;
            let bounced = false;

            if (s.x <= hw)     { s.x = hw;     vx =  Math.abs(vx); bounced = true; }
            if (s.x >= W - hw) { s.x = W - hw; vx = -Math.abs(vx); bounced = true; }
            if (s.y <= hh)     { s.y = hh;     vy =  Math.abs(vy); bounced = true; }
            if (s.y >= H - hh) { s.y = H - hh; vy = -Math.abs(vy); bounced = true; }

            if (bounced) s.setVelocity(vx, vy);

            ant.label.setPosition(s.x, s.y - 20);
        }

        const ptr = this.input.activePointer;
        this.cursor.setPosition(ptr.x, ptr.y);
    }
}
