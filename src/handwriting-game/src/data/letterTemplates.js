function linePoints(x1, y1, x2, y2, steps = 10) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        pts.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t });
    }
    return pts;
}

function arcPoints(cx, cy, rx, ry, startDeg, endDeg, steps = 24) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const deg = startDeg + (endDeg - startDeg) * t;
        const rad = (deg * Math.PI) / 180;
        pts.push({ x: cx + rx * Math.cos(rad), y: cy + ry * Math.sin(rad) });
    }
    return pts;
}

/**
 * Each letter maps to an ARRAY of sample point-paths, in a nominal 0-100 design box
 * (y=0 near the x-height midline, y=100 at the baseline). recognize() scores a stroke
 * against every sample of a letter and takes the best match — so adding more real
 * captures for a letter only ever helps, never conflicts with existing samples.
 *
 * Currently each letter has a single hand-approximated placeholder sample (NOT
 * captured from real handwriting). Use the "🖊 Template Recorder (dev)" menu button
 * to record real strokes, export them via its "⬇ Export All Samples" button, and
 * either paste captured sample arrays in here alongside/replacing the placeholder,
 * or run them through src/handwriting-game/tools/evaluateTemplates.js first to
 * check real-world accuracy before committing to a threshold.
 *
 * Shapes/proportions are modeled on the New Horizon Elementary alphabet chart
 * (single-story 'a' — circle + right stem, standard 'e'/'i'/'o'/'u', rounder and
 * wider bowls than a typical serif font's manuscript print) — not yet real captures.
 *
 * Synthetic cross-score baseline (each letter's own idealized points, scored against
 * every template): self-match is always highest (0.93-1.00), but 'a'/'e'/'o' overlap
 * more with each other (up to 0.84 cross-score) than 'i'/'u' do (max 0.38/0.70) — all
 * three share a similar round bowl shape. RECOGNITION_THRESHOLD in the scene is set
 * just above that 0.84 ceiling; this triad is the primary thing to watch when tuning
 * against real handwriting.
 */
const LETTER_TEMPLATES = {
    a: [[
        ...arcPoints(46, 60, 30, 30, -10, 320, 26),
        ...linePoints(74, 47, 74, 95, 12),
    ]],
    e: [[
        ...linePoints(20, 55, 74, 55, 10),
        ...arcPoints(50, 58, 32, 34, -15, 300, 26),
    ]],
    i: [linePoints(50, 10, 50, 95, 16)],
    o: [arcPoints(50, 55, 34, 36, 0, 360, 32)],
    u: [[
        ...linePoints(28, 15, 28, 68, 12),
        ...arcPoints(50, 68, 22, 22, 180, 360, 16),
        ...linePoints(72, 68, 72, 15, 12),
    ]],
};

export function getLetterTemplate(letter) {
    return LETTER_TEMPLATES[letter];
}

export function getAllTemplates() {
    return LETTER_TEMPLATES;
}
