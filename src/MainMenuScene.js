export default class MainMenuScene extends Phaser.Scene {
    constructor() {
        super('MainMenuScene');
    }

    create() {
        this.add.text(400, 100, 'Choose a Game', {
            fontSize: '32px'
        }).setOrigin(0.5);

        const hanabiButton = this.add.text(400, 250, 'Typing Game', {
            fontSize: '24px',
            backgroundColor: '#444',
            padding: { x: 20, y: 10 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

        hanabiButton.on('pointerdown', () => {
            this.scene.start('HanabiStartMenuScene');
        });

        const picnicButton = this.add.text(400, 350, 'Picnic Game', {
            fontSize: '24px',
            backgroundColor: '#444',
            padding: { x: 20, y: 10 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

        picnicButton.on('pointerdown', () => {
            this.scene.start('PicnicWorldSelectScene');
        });

        const capybaraButton = this.add.text(400, 450, 'Capybara Game', {
            fontSize: '24px',
            backgroundColor: '#444',
            padding: { x: 20, y: 10 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });

        capybaraButton.on('pointerdown', () => {
            this.scene.start('CapybaraStartScene');
        });
    }
}