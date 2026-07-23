const LEVELS_PER_WORLD = {
    1: 5,
};

const UNLOCKED_LEVELS_PER_WORLD = {
    1: [1],
};

export default class LevelSelectScene extends Phaser.Scene {
    constructor() {
        super({ key: 'PicnicLevelSelectScene' });
    }

    init(data) {
        this.world = data && data.world ? data.world : 1;
    }

    preload() {
        this.load.image('blueGinghamTile', './src/phonics-picnic/assets/images/blueGinghamTile.png');
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;
        const levelCount = LEVELS_PER_WORLD[this.world] || 0;

        this.textures.get('blueGinghamTile').setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.add.tileSprite(0, 0, W, H, 'blueGinghamTile').setOrigin(0, 0);
        this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.15);

        this.add.text(W / 2, H * 0.12, `World ${this.world}`, {
            fontFamily: 'Comic Sans MS',
            fontSize: '44px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#2a5d34',
            strokeThickness: 6,
        }).setOrigin(0.5);

        const backBtn = this.add.text(24, 20, '← Worlds', {
            fontFamily: 'Comic Sans MS',
            fontSize: '20px',
            color: '#ffffff',
            backgroundColor: '#2a5d34',
            padding: { x: 12, y: 6 },
        }).setInteractive({ useHandCursor: true });
        backBtn.on('pointerdown', () => this.scene.start('PicnicWorldSelectScene'));

        const nodeRadius = 46;
        const spacing = Math.min(140, (W * 0.8) / levelCount);
        const startX = W / 2 - ((levelCount - 1) * spacing) / 2;
        const y = H * 0.5;

        const unlockedLevels = UNLOCKED_LEVELS_PER_WORLD[this.world] || [];

        for (let i = 0; i < levelCount; i++) {
            const levelNum = i + 1;
            const x = startX + i * spacing;
            const unlocked = unlockedLevels.includes(levelNum);
            this.createLevelNode(x, y, nodeRadius, levelNum, unlocked);
        }
    }

    createLevelNode(x, y, radius, levelNum, unlocked) {
        const fillColor = unlocked ? 0xf4a53b : 0x8a8a8a;
        const strokeColor = unlocked ? 0xffffff : 0x5a5a5a;

        const circle = this.add.circle(x, y, radius, fillColor).setStrokeStyle(4, strokeColor);

        const label = this.add.text(x, y, unlocked ? `${levelNum}` : '🔒', {
            fontFamily: 'Comic Sans MS',
            fontSize: unlocked ? '36px' : '28px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#2a5d34',
            strokeThickness: 4,
        }).setOrigin(0.5);

        if (!unlocked) return;

        const zone = this.add.zone(x, y, radius * 2, radius * 2)
            .setInteractive({ useHandCursor: true });

        zone.on('pointerover', () => {
            circle.setScale(1.08);
            label.setScale(1.08);
        });
        zone.on('pointerout', () => {
            circle.setScale(1);
            label.setScale(1);
        });
        zone.on('pointerdown', () => {
            this.scene.start('PicnicPlayScene', { world: this.world, level: levelNum });
        });
    }
}
