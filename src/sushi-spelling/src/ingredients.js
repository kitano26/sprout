// Sushi ingredients the letter pieces are drawn as. Each draw() fits roughly
// within ±r of the origin; `color` is the filling shown in the finished maki.
export const INGREDIENTS = [
    {
        name: 'salmon',
        color: 0xff8a5c,
        draw(g, r) {
            slab(g, r, 0xff8a5c, 0xffd2bd, 0.1);
        },
    },
    {
        name: 'tuna',
        color: 0xd8354a,
        draw(g, r) {
            slab(g, r, 0xd8354a, 0xe8687a, 0.06);
        },
    },
    {
        name: 'cucumber',
        color: 0x7cc35a,
        draw(g, r) {
            shadow(g, r);
            g.fillStyle(0x3f8f3a, 1).fillRoundedRect(-r, -r * 0.45, r * 2, r * 0.9, r * 0.4);
            g.fillStyle(0xb5e08a, 1).fillRoundedRect(-r * 0.85, -r * 0.3, r * 1.7, r * 0.6, r * 0.25);
            g.fillStyle(0xe8f5c8, 1);
            for (let i = -2; i <= 2; i++) g.fillEllipse(i * r * 0.32, 0, r * 0.14, r * 0.09);
        },
    },
    {
        name: 'tamago',
        color: 0xffd34d,
        draw(g, r) {
            shadow(g, r);
            g.fillStyle(0xffd34d, 1).fillRoundedRect(-r * 0.9, -r * 0.65, r * 1.8, r * 1.3, r * 0.15);
            g.fillStyle(0xd99a2b, 1).fillRoundedRect(-r * 0.9, -r * 0.65, r * 1.8, r * 0.18,
                { tl: r * 0.15, tr: r * 0.15, bl: 0, br: 0 });
            g.lineStyle(Math.max(1, r * 0.05), 0xe8b030, 1);
            g.lineBetween(-r * 0.85, -r * 0.15, r * 0.85, -r * 0.15);
            g.lineBetween(-r * 0.85, r * 0.25, r * 0.85, r * 0.25);
        },
    },
    {
        name: 'avocado',
        color: 0xa8d36b,
        draw(g, r) {
            shadow(g, r);
            g.fillStyle(0x2f5d2a, 1).fillEllipse(0, 0, r * 2, r * 1.5);
            g.fillStyle(0xa8d36b, 1).fillEllipse(0, 0, r * 1.75, r * 1.25);
            g.fillStyle(0xe6ef9e, 1).fillEllipse(0, 0, r * 1.1, r * 0.75);
        },
    },
    {
        name: 'shrimp',
        color: 0xff9e80,
        draw(g, r) {
            shadow(g, r);
            g.fillStyle(0xe0452f, 1).fillTriangle(r * 0.6, 0, r * 1.05, -r * 0.45, r * 1.05, r * 0.45);
            g.fillStyle(0xff9e80, 1).fillEllipse(-r * 0.1, 0, r * 1.6, r * 1.0);
            g.lineStyle(Math.max(1, r * 0.1), 0xffffff, 0.8);
            for (const x of [-0.55, -0.15, 0.25]) g.lineBetween(x * r, -r * 0.4, x * r, r * 0.4);
        },
    },
    {
        name: 'crab',
        color: 0xf25c54,
        draw(g, r) {
            shadow(g, r);
            g.fillStyle(0xfdf6f0, 1).fillRoundedRect(-r, -r * 0.45, r * 2, r * 0.9, r * 0.2);
            g.fillStyle(0xf25c54, 1).fillRoundedRect(-r, -r * 0.45, r * 2, r * 0.4,
                { tl: r * 0.2, tr: r * 0.2, bl: 0, br: 0 });
            g.lineStyle(Math.max(1, r * 0.04), 0xf3d6d0, 1);
            g.lineBetween(-r * 0.9, r * 0.15, r * 0.9, r * 0.15);
            g.lineBetween(-r * 0.9, r * 0.3, r * 0.9, r * 0.3);
        },
    },
];

function shadow(g, r) {
    g.fillStyle(0x000000, 0.18).fillEllipse(0, r * 0.8, r * 1.9, r * 0.35);
}

/** Sashimi slab with diagonal fat lines (salmon, tuna). */
function slab(g, r, flesh, fat, fatWidth) {
    shadow(g, r);
    g.fillStyle(flesh, 1).fillRoundedRect(-r, -r * 0.6, r * 2, r * 1.2, r * 0.3);
    g.lineStyle(Math.max(1, r * fatWidth), fat, 1);
    for (let k = -1; k <= 2; k++) {
        g.lineBetween(-r * 0.5 + k * r * 0.45, -r * 0.5, -r * 0.1 + k * r * 0.45, r * 0.5);
    }
}
