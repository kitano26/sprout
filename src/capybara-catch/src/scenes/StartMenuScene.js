const ASSETS = './src/capybara-catch/assets';

// Theme buttons laid out like the original Scratch stage (480x360, origin at center).
const THEME_BUTTONS = [
    { theme: 'fruits_veggies', key: 'btn_fruits',    x: -157, y: 88 },
    { theme: 'countries',      key: 'btn_countries', x: 0,    y: 88 },
    { theme: 'sports',         key: 'btn_sports',    x: 157,  y: 88 },
    { theme: 'animals',        key: 'btn_animals',   x: -157, y: 0 },
    { theme: 'colors',         key: 'btn_colors',    x: 0,    y: 0 },
    { theme: 'numbers',        key: 'btn_numbers',   x: 157,  y: 0 },
    { theme: 'christmas',      key: 'btn_christmas', x: -210, y: -115 },
];

export default class StartMenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'CapybaraStartScene' });
    }

    preload() {
        const svg = (key, file) => this.load.svg(key, `${ASSETS}/images/${file}`, { scale: 2 });
        const img = (key, file) => this.load.image(key, `${ASSETS}/images/${file}`);
        const snd = (key, file) => this.load.audio(key, `${ASSETS}/sounds/${file}`);

        // Backdrops
        svg('bg_menu', 'bg_menu.svg');
        svg('bg_game', 'bg_game.svg');
        svg('bg_gameover', 'bg_gameover.svg');
        svg('bg_newhighscore', 'bg_newhighscore.svg');
        svg('bg_halloween', 'bg_halloween.svg');
        svg('bg_halloween_gameover', 'bg_halloween_gameover.svg');
        svg('bg_halloween_highscore', 'bg_halloween_highscore.svg');
        img('bg_christmas', 'bg_christmas.png');
        svg('bg_christmas_gameover', 'bg_christmas_gameover.svg');
        svg('bg_christmas_highscore', 'bg_christmas_highscore.svg');

        // Menu
        svg('instructions', 'instructions.svg');
        for (const btn of THEME_BUTTONS) {
            svg(btn.key, `${btn.key}.svg`);
            svg(`${btn.key}_sel`, `${btn.key}_sel.svg`);
        }
        svg('pow1', 'pow1.svg');
        svg('pow2', 'pow2.svg');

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
        svg('orange', 'orange.svg');
        svg('jackolantern', 'jackolantern.svg');
        svg('present', 'present.svg');
        svg('correct', 'correct.svg');
        svg('wrong', 'wrong.svg');

        // Sounds
        snd('pop', 'pop.wav');
        snd('sfx_correct', 'correct.wav');
        snd('sfx_error', 'error.wav');
        snd('dundundunnn', 'dundundunnn.wav');
        snd('victory', 'victory.wav');
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;
        // Stage-unit scale: the original game was designed on Scratch's 480x360 stage
        const SU = Math.min(W / 480, H / 360);
        const sx = (x) => (x + 240) / 480 * W;
        const sy = (y) => (180 - y) / 360 * H;

        this.add.image(W / 2, H / 2, 'bg_menu').setDisplaySize(W, H);

        this.add.text(W / 2, sy(150), 'Capybara Catch!', {
            fontFamily: '"Comic Sans MS", "Hiragino Kaku Gothic ProN", sans-serif',
            fontSize: `${Math.round(40 * SU)}px`,
            color: '#7040c0',
            stroke: '#ffffff',
            strokeThickness: 6 * SU,
        }).setOrigin(0.5);

        // "Please choose a theme" text with picture-dictionary page references
        this.add.image(sx(0), sy(0), 'instructions').setScale(SU / 2);

        for (const btn of THEME_BUTTONS) {
            const image = this.add.image(sx(btn.x), sy(btn.y), btn.key)
                .setScale(SU / 2)
                .setInteractive({ useHandCursor: true });
            image.on('pointerover', () => image.setTexture(`${btn.key}_sel`));
            image.on('pointerout', () => image.setTexture(btn.key));
            image.on('pointerdown', () => {
                this.sound.play('pop');
                this.scene.start('CapybaraPlayScene', { theme: btn.theme });
            });
        }

        this.add.text(W / 2, sy(-160), '上の日本語に合う英語の言葉をキャッチしよう！ ← → キーで動くよ', {
            fontFamily: '"Comic Sans MS", "Hiragino Kaku Gothic ProN", sans-serif',
            fontSize: `${Math.round(14 * SU)}px`,
            color: '#333333',
        }).setOrigin(0.5);
    }
}
