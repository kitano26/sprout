export const SUSHI_COLORS = {
    wallTop: 0xf8ead0,
    wallBottom: 0xecd2a6,
    noren: 0x2c3e6b,
    counter: 0xc98d55,
    counterEdge: 0xa86d3c,
    plank: 0xb57b45,
    nori: 0x1f2b22,
    rice: 0xfdfaf2,
    riceGrain: 0xe6e0d0,
    plate: 0xffffff,
    plateRim: 0x3d6fb5,
    goldRim: 0xffc83d,          // plates for words spelled with no mistakes
    goldShine: 0xfff1b8,
    red: 0xd9443a,
    star: 0xffc83d,
    starEmpty: 0xd9c9a8,
};

// Filling colors: salmon, tuna, cucumber, tamago, sakura denbu
export const FILLINGS = [0xff8a5c, 0xe0455a, 0x7cc35a, 0xffd34d, 0xf2a9c4];

export const FONT = '"Comic Sans MS", "Hiragino Kaku Gothic ProN", sans-serif';

/** Shop wall with noren curtains over a wooden counter starting at counterFraction of the height. */
export function drawSushiShop(scene, width, height, scaleUnit, counterFraction = 0.36) {
    const counterY = height * counterFraction;
    const g = scene.add.graphics();

    // WALL (solid fill first — the canvas renderer ignores gradients)
    g.fillStyle(SUSHI_COLORS.wallTop, 1);
    g.fillRect(0, 0, width, counterY);
    g.fillGradientStyle(SUSHI_COLORS.wallTop, SUSHI_COLORS.wallTop, SUSHI_COLORS.wallBottom, SUSHI_COLORS.wallBottom, 1);
    g.fillRect(0, 0, width, counterY);

    // NOREN
    const panels = 5;
    const gap = 6 * scaleUnit;
    const panelW = (width - gap * (panels - 1)) / panels;
    g.fillStyle(SUSHI_COLORS.noren, 1);
    for (let i = 0; i < panels; i++) {
        g.fillRect(i * (panelW + gap), 0, panelW, 48 * scaleUnit);
    }

    // COUNTER
    g.fillStyle(SUSHI_COLORS.counter, 1);
    g.fillRect(0, counterY, width, height - counterY);
    g.fillStyle(SUSHI_COLORS.counterEdge, 1);
    g.fillRect(0, counterY, width, 10 * scaleUnit);
    g.lineStyle(Math.max(1, 2 * scaleUnit), SUSHI_COLORS.plank, 1);
    for (let y = counterY + 70 * scaleUnit; y < height; y += 70 * scaleUnit) {
        g.lineBetween(0, y, width, y);
    }
    return g;
}

/** Five-point star path centered at (x, y). */
export function fillStar(g, x, y, radius, color) {
    const points = [];
    for (let i = 0; i < 10; i++) {
        const r = i % 2 ? radius * 0.45 : radius;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        points.push(new Phaser.Math.Vector2(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
    g.fillStyle(color, 1).fillPoints(points, true);
}

/** Row of earned/empty stars centered at (x, y). */
export function drawStarRow(g, x, y, radius, earned, total = 3) {
    const gap = radius * 2.3;
    for (let i = 0; i < total; i++) {
        const sx = x + (i - (total - 1) / 2) * gap;
        fillStar(g, sx, y, radius, i < earned ? SUSHI_COLORS.star : SUSHI_COLORS.starEmpty);
    }
}

/** Rounded red text button with a darker drop edge. */
export function makeButton(scene, x, y, label, scaleUnit, onClick) {
    const SU = scaleUnit;
    const text = scene.add.text(0, 0, label, {
        fontFamily: FONT,
        fontSize: `${Math.round(24 * SU)}px`,
        fontStyle: 'bold',
        color: '#ffffff',
    }).setOrigin(0.5);
    const w = text.width + 48 * SU;
    const h = text.height + 20 * SU;

    const g = scene.add.graphics();
    g.fillStyle(0x9e2c24, 1).fillRoundedRect(-w / 2, -h / 2 + 5 * SU, w, h, h / 2);
    g.fillStyle(SUSHI_COLORS.red, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);

    const button = scene.add.container(x, y, [g, text]);
    button.setSize(w, h).setInteractive({ useHandCursor: true });
    button.on('pointerover', () => button.setScale(1.06));
    button.on('pointerout', () => button.setScale(1));
    button.on('pointerdown', onClick);
    return button;
}
