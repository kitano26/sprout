export const FONT = '"Comic Sans MS", "Hiragino Kaku Gothic ProN", sans-serif';

export const ART = {
    ninja: 0x1d1f2b,
    skin: 0xf2c9a0,
    band: 0xd9443a,
    stripe: 0xffffff,
    star: 0xffc83d,
    starEmpty: 0xc9d6e3,
    button: 0xd9443a,
    buttonEdge: 0x9e2c24,
    ink: '#2f5f8a',
};

/**
 * Ninja drawn with its origin at the feet, wearing the given belt color with
 * 0–3 stripes on the belt's tail. scale is the screen scale unit.
 */
export function makeNinja(scene, x, y, scale, beltColor, stripeCount = 0) {
    const s = scale;
    const c = scene.add.container(x, y);
    const g = scene.add.graphics();

    // Sword on the back
    g.lineStyle(5 * s, 0x9aa4ad, 1).lineBetween(-16 * s, -88 * s, 12 * s, -40 * s);
    g.lineStyle(6 * s, 0x6b4423, 1).lineBetween(-20 * s, -95 * s, -14 * s, -85 * s);

    // Legs and body
    g.fillStyle(ART.ninja, 1);
    g.fillRoundedRect(-15 * s, -26 * s, 12 * s, 26 * s, 4 * s);
    g.fillRoundedRect(3 * s, -26 * s, 12 * s, 26 * s, 4 * s);
    g.fillRoundedRect(-19 * s, -62 * s, 38 * s, 40 * s, 10 * s);

    // Belt with a hanging tail; stripes go on the tail like dojo tape
    g.fillStyle(beltColor, 1).fillRect(-19 * s, -36 * s, 38 * s, 7 * s);
    g.fillRect(4 * s, -31 * s, 6 * s, 16 * s);
    g.lineStyle(Math.max(1, 1.5 * s), 0x000000, 0.25).strokeRect(-19 * s, -36 * s, 38 * s, 7 * s);
    g.fillStyle(beltColor === 0x1a1a1a ? ART.band : ART.stripe, 1);
    for (let i = 0; i < stripeCount; i++) g.fillRect(4 * s, (-25 + i * 3.5) * s, 6 * s, 2 * s);

    // Head with eye slit and headband tails
    g.fillStyle(ART.band, 1).fillTriangle(14 * s, -86 * s, 32 * s, -94 * s, 30 * s, -80 * s);
    g.fillStyle(ART.ninja, 1).fillCircle(0, -80 * s, 19 * s);
    g.fillStyle(ART.skin, 1).fillRoundedRect(-14 * s, -87 * s, 28 * s, 10 * s, 4 * s);
    g.fillStyle(ART.ninja, 1).fillCircle(-6 * s, -82 * s, 2.5 * s).fillCircle(6 * s, -82 * s, 2.5 * s);

    c.add(g);
    scene.tweens.add({ targets: c, scaleY: 0.97, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return c;
}

export function fillStar(g, x, y, radius, color) {
    const points = [];
    for (let i = 0; i < 10; i++) {
        const r = i % 2 ? radius * 0.45 : radius;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        points.push(new Phaser.Math.Vector2(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
    g.fillStyle(color, 1).fillPoints(points, true);
}

export function drawStarRow(g, x, y, radius, earned, total = 3) {
    const gap = radius * 2.3;
    for (let i = 0; i < total; i++) {
        fillStar(g, x + (i - (total - 1) / 2) * gap, y, radius, i < earned ? ART.star : ART.starEmpty);
    }
}

/** Rounded red button with a darker drop edge. */
export function makeButton(scene, x, y, label, scale, onClick, color = ART.button, edge = ART.buttonEdge) {
    const s = scale;
    const text = scene.add.text(0, 0, label, {
        fontFamily: FONT,
        fontSize: `${Math.round(22 * s)}px`,
        fontStyle: 'bold',
        color: '#ffffff',
    }).setOrigin(0.5);
    const w = text.width + 40 * s;
    const h = text.height + 18 * s;
    const g = scene.add.graphics();
    g.fillStyle(edge, 1).fillRoundedRect(-w / 2, -h / 2 + 5 * s, w, h, h / 2);
    g.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    const button = scene.add.container(x, y, [g, text]);
    button.setSize(w, h).setInteractive({ useHandCursor: true });
    button.on('pointerover', () => button.setScale(1.06));
    button.on('pointerout', () => button.setScale(1));
    button.on('pointerdown', (pointer, lx, ly, event) => {
        event.stopPropagation();
        onClick();
    });
    return button;
}
