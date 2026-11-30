const UNLOCKED_WORLDS = [1];

const WORLD_LAYOUT = [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
    { row: 0, col: 2 },
    { row: 0, col: 3 },
    { row: 1, col: 3 },
    { row: 1, col: 2 },
    { row: 1, col: 1 },
];

export default class WorldSelectScene extends Phaser.Scene {
    constructor() {
        super({ key: 'PicnicWorldSelectScene' });
    }

    preload() {
        this.load.image('blueGinghamTile', './src/phonics-picnic/assets/images/blueGinghamTile.png');
    }

    create() {
        const W = this.scale.width;
        const H = this.scale.height;

        this.textures.get('blueGinghamTile').setFilter(Phaser.Textures.FilterMode.NEAREST);
        this.add.tileSprite(0, 0, W, H, 'blueGinghamTile').setOrigin(0, 0);
        this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.15);

        this.add.text(W / 2, H * 0.1, 'Phonics Picnic', {
            fontFamily: 'Comic Sans MS',
            fontSize: '48px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#2a5d34',
            strokeThickness: 6,
        }).setOrigin(0.5);

        this.add.text(W / 2, H * 0.1 + 46, 'Choose a World', {
            fontFamily: 'Comic Sans MS',
            fontSize: '22px',
            color: '#fff6d8',
            stroke: '#2a5d34',
            strokeThickness: 3,
        }).setOrigin(0.5);

        // Back to main game menu
        const backBtn = this.add.text(24, 20, '← Menu', {
            fontFamily: 'Comic Sans MS',
            fontSize: '20px',
            color: '#ffffff',
            backgroundColor: '#2a5d34',
            padding: { x: 12, y: 6 },
        }).setInteractive({ useHandCursor: true });
        backBtn.on('pointerdown', () => this.scene.start('MainMenuScene'));

        const gridW = W * 0.62;
        const gridH = H * 0.42;
        const originX = (W - gridW) / 2;
        const originY = H * 0.32;
        const colStep = gridW / 3;
        const rowStep = gridH;

        const nodePositions = WORLD_LAYOUT.map(({ row, col }) => ({
            x: originX + col * colStep,
            y: originY + row * rowStep,
        }));

        // Dashed path connecting the worlds in order
        const path = this.add.graphics();
        path.lineStyle(4, 0xffffff, 0.6);
        for (let i = 0; i < nodePositions.length - 1; i++) {
            const a = nodePositions[i];
            const b = nodePositions[i + 1];
            this.drawDashedLine(path, a.x, a.y, b.x, b.y, 10, 8);
        }

        const nodeRadius = 44;
        nodePositions.forEach((pos, i) => {
            const worldNum = i + 1;
            const unlocked = UNLOCKED_WORLDS.includes(worldNum);
            this.createWorldNode(pos.x, pos.y, nodeRadius, worldNum, unlocked);
        });
    }

    drawDashedLine(graphics, x1, y1, x2, y2, dashLen, gapLen) {
        const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
        const angle = Phaser.Math.Angle.Between(x1, y1, x2, y2);
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        let travelled = 0;
        graphics.beginPath();
        while (travelled < dist) {
            const segLen = Math.min(dashLen, dist - travelled);
            const sx = x1 + dx * travelled;
            const sy = y1 + dy * travelled;
            const ex = x1 + dx * (travelled + segLen);
            const ey = y1 + dy * (travelled + segLen);
            graphics.moveTo(sx, sy);
            graphics.lineTo(ex, ey);
            travelled += dashLen + gapLen;
        }
        graphics.strokePath();
    }

    createWorldNode(x, y, radius, worldNum, unlocked) {
        const fillColor = unlocked ? 0xf4a53b : 0x8a8a8a;
        const strokeColor = unlocked ? 0xffffff : 0x5a5a5a;

        const circle = this.add.circle(x, y, radius, fillColor).setStrokeStyle(4, strokeColor);

        const label = this.add.text(x, y, unlocked ? `${worldNum}` : '🔒', {
            fontFamily: 'Comic Sans MS',
            fontSize: unlocked ? '36px' : '28px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#2a5d34',
            strokeThickness: 4,
        }).setOrigin(0.5);

        this.add.text(x, y + radius + 20, `World ${worldNum}`, {
            fontFamily: 'Comic Sans MS',
            fontSize: '16px',
            color: unlocked ? '#ffffff' : '#cccccc',
            stroke: '#2a5d34',
            strokeThickness: 3,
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
            this.scene.start('PicnicLevelSelectScene', { world: worldNum });
        });
    }
}
