export const ORCHARD = {
    skyTop: 0xbfe6ff,
    skyBottom: 0xfff2d6,
    sun: 0xffe9a0,
    grassBack: 0x9fd77c,
    grassFront: 0x86c765,
    trunk: 0x8a5a3b,
    leafDark: 0x4a8740,
    leaf: 0x5fa050,
    fruit: 0xff9a3d,
};

/** return Y (in px) of the grass' top edge at a given horizontal fraction of width — the visible sky/grass outline. */
export function grassOutlineY(xFraction, width, height) {
    const centerX = 0.5, centerY = 1.08; // center of the ellipse in fraction of W/H
    const radiusX = 0.7, radiusY = 0.21;             // horizontal and vertical radii of the ellipse in fraction of W/H
    const normalizedX = (xFraction - centerX) / radiusX;    // normalized horizontal distance from the center of the ellipse

    return height * (centerY - radiusY * Math.sqrt(Math.max(0, 1 - normalizedX * normalizedX)));
}

/** Sky, sun, and grass, with an optional framing line of orange trees along the edges. */
export function drawOrchardScene(scene, width, height, scaleUnit, { trees = true } = {}) {
    // SKY
    const bg = scene.add.graphics();
    bg.fillGradientStyle(ORCHARD.skyTop, ORCHARD.skyTop, ORCHARD.skyBottom, ORCHARD.skyBottom, 1);
    bg.fillRect(0, 0, width, height);

    // SUN
    const sun = scene.add.graphics();
    for (let i = 5; i >= 1; i--) {
        sun.fillStyle(ORCHARD.sun, 0.1 * i);
        sun.fillCircle(width * 0.88, height * 0.1, 18 * i * scaleUnit);
    }
    sun.fillStyle(ORCHARD.sun, 1);
    sun.fillCircle(width * 0.88, height * 0.1, 26 * scaleUnit);

    // GRASS
    const grass = scene.add.graphics();
    grass.fillStyle(ORCHARD.grassBack, 1);
    grass.fillEllipse(width * 0.5, height * 1.08, width * 1.4, height * 0.42);
    grass.fillStyle(ORCHARD.grassFront, 1);
    grass.fillEllipse(width * 0.5, height * 1.14, width * 1.3, height * 0.4);

    if (!trees) return;

    // TREES
    const treeXFraction = 0.06;     // tree's horizontal position as a fraction of the screen width
    scene.add.image(width * treeXFraction, grassOutlineY(treeXFraction, width, height) + (scaleUnit * 20), 'start_left_tree')
        .setOrigin(0.5, 1)
        .setScale(scaleUnit * 0.3);
    scene.add.image(width, grassOutlineY(1 - treeXFraction, width, height) + (scaleUnit * 20), 'start_right_tree')
        .setOrigin(0.5, 1)
        .setScale(scaleUnit * 0.3);
}
