export default class MainMenuScene extends Phaser.Scene {
    constructor() {
        super('MainMenuScene');
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;
        const cx = W / 2;

        this.add.text(cx, H * 0.12, 'Choose a Game', {
            fontSize: '32px'
        }).setOrigin(0.5);

        const games = [
            { label: 'Typing Game', scene: 'HanabiStartMenuScene' },
            { label: 'Picnic Game', scene: 'PicnicWorldSelectScene' },
            { label: 'Capybara Game', scene: 'CapybaraStartScene' },
            { label: 'Handwriting Game', scene: 'HandwritingPlayScene' },
            { label: 'Sound Slash', scene: 'SoundSlashMapScene' },
            { label: 'Sushi Spelling', scene: 'SushiStartScene' }
        ];

        // Spread the buttons (plus the dev recorder) over the space below the title.
        const top = H * 0.24;
        const step = Math.min(65, (H * 0.94 - top) / games.length);

        games.forEach(({ label, scene }, i) => {
            this.makeButton(cx, top + i * step, label, scene);
        });

        this.makeButton(cx, top + games.length * step, '🖊 Template Recorder (dev)', 'TemplateRecorderScene', {
            fontSize: '18px',
            backgroundColor: '#666',
            padding: { x: 16, y: 8 }
        });
    }

    makeButton(x, y, label, sceneKey, style = {}) {
        const button = this.add.text(x, y, label, {
            fontSize: '24px',
            backgroundColor: '#444',
            padding: { x: 20, y: 10 },
            ...style
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

        button.on('pointerdown', () => {
            this.scene.start(sceneKey);
        });

        return button;
    }
}
