export default class MainMenuScene extends Phaser.Scene {
    constructor() {
        super('MainMenuScene');
    }

    create() {
        this.add.text(400, 90, 'Choose a Game', {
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

        games.forEach(({ label, scene }, i) => {
            this.makeButton(400, 170 + i * 65, label, scene);
        });

        this.makeButton(400, 170 + games.length * 65, '🖊 Template Recorder (dev)', 'TemplateRecorderScene', {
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
