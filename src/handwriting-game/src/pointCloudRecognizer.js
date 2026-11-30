/**
 * $P Point-Cloud Recognizer (Vatavu, Anthony & Wobbrock, 2012).
 * Matches a drawn stroke against letter templates as unordered point clouds,
 * so drawing direction, stroke order, and stroke count don't affect the score.
 */

const N_POINTS = 32;
const SCORE_SCALE = 0.2; // tunable: raw avg-distance-to-score mapping, adjust via ?debug=1

function distance(p1, p2) {
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

function pathLength(points) {
    let d = 0;
    for (let i = 1; i < points.length; i++) d += distance(points[i - 1], points[i]);
    return d;
}

function resample(points, n) {
    if (points.length < 2) {
        return new Array(n).fill(points[0] || { x: 0, y: 0 });
    }

    const interval = pathLength(points) / (n - 1);
    if (interval === 0) {
        return new Array(n).fill(points[0]);
    }

    let accumulated = 0;
    const resampled = [points[0]];
    const working = points.slice();

    for (let i = 1; i < working.length; i++) {
        const d = distance(working[i - 1], working[i]);
        if (accumulated + d >= interval) {
            const t = (interval - accumulated) / d;
            const q = {
                x: working[i - 1].x + t * (working[i].x - working[i - 1].x),
                y: working[i - 1].y + t * (working[i].y - working[i - 1].y),
            };
            resampled.push(q);
            working.splice(i, 0, q);
            accumulated = 0;
        } else {
            accumulated += d;
        }
    }

    while (resampled.length < n) resampled.push(points[points.length - 1]);
    return resampled.slice(0, n);
}

function boundingBox(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
    }
    return { width: maxX - minX, height: maxY - minY };
}

/** Uniform scale (preserves aspect ratio) — unlike $1, $P has no rotation-normalization
 *  step to compensate for aspect distortion, so a non-uniform stretch would warp shapes. */
function scaleUniform(points) {
    const bb = boundingBox(points);
    const size = Math.max(bb.width, bb.height) || 1;
    return points.map((p) => ({ x: p.x / size, y: p.y / size }));
}

function translateToOrigin(points) {
    let cx = 0, cy = 0;
    for (const p of points) { cx += p.x; cy += p.y; }
    cx /= points.length;
    cy /= points.length;
    return points.map((p) => ({ x: p.x - cx, y: p.y - cy }));
}

/** Reduces mouse/trackpad jitter (and lightly cleans touch input) before normalization. */
export function smoothPoints(points, windowSize = 3) {
    if (points.length < 3) return points;
    const half = Math.floor(windowSize / 2);
    const smoothed = [];
    for (let i = 0; i < points.length; i++) {
        let sx = 0, sy = 0, count = 0;
        for (let j = Math.max(0, i - half); j <= Math.min(points.length - 1, i + half); j++) {
            sx += points[j].x;
            sy += points[j].y;
            count++;
        }
        smoothed.push({ x: sx / count, y: sy / count });
    }
    return smoothed;
}

/** No rotation-normalization step — letters on ruled paper have a fixed orientation,
 *  so a rotated 'a' should NOT score the same as an upright one. */
export function normalizeStroke(points, n = N_POINTS) {
    const resampled = resample(points, n);
    const scaled = scaleUniform(resampled);
    return translateToOrigin(scaled);
}

/** Greedily pairs nearest unused points between two clouds, order-independent. */
function cloudDistance(points1, points2, start) {
    const n = points1.length;
    const matched = new Array(n).fill(false);
    let sum = 0;
    let i = start;
    do {
        let bestIndex = -1;
        let bestDist = Infinity;
        for (let j = 0; j < n; j++) {
            if (matched[j]) continue;
            const d = distance(points1[i], points2[j]);
            if (d < bestDist) {
                bestDist = d;
                bestIndex = j;
            }
        }
        matched[bestIndex] = true;
        const weight = 1 - (((i - start + n) % n) / n);
        sum += weight * bestDist;
        i = (i + 1) % n;
    } while (i !== start);
    return sum;
}

function greedyCloudMatch(points1, points2) {
    const n = points1.length;
    const step = Math.max(1, Math.floor(Math.pow(n, 1 - 0.5)));
    let min = Infinity;
    for (let i = 0; i < n; i += step) {
        min = Math.min(min, cloudDistance(points1, points2, i), cloudDistance(points2, points1, i));
    }
    return min / n; // average weighted per-point distance, so score doesn't depend on n
}

/**
 * Precompute/memoize normalized templates once — call at scene startup, not per stroke.
 * Each letter maps to an ARRAY of sample point-paths (multiple real captures, or a
 * single hand-authored placeholder) — recognize() takes the best-scoring sample.
 */
export function buildTemplateSet(rawTemplatesByLetter) {
    const normalized = {};
    for (const letter in rawTemplatesByLetter) {
        const samples = rawTemplatesByLetter[letter];
        normalized[letter] = samples.map((sample) => normalizeStroke(sample));
    }
    return normalized;
}

/**
 * Rejects near-empty input before running $P at all (accidental tap, not an attempt).
 */
export function isRealAttempt(rawPoints, minPoints = 5, minSpan = 8) {
    if (rawPoints.length < minPoints) return false;
    const bb = boundingBox(rawPoints);
    return Math.max(bb.width, bb.height) >= minSpan;
}

/**
 * Grades a raw (smoothed) stroke against a set of already-normalized templates
 * (each letter mapping to an array of normalized samples — see buildTemplateSet).
 * Returns the best-matching letter and a 0-1 score (higher = closer match), using
 * whichever sample of that letter matched best.
 */
export function recognize(rawPoints, normalizedTemplates) {
    const candidate = normalizeStroke(rawPoints);
    let bestLetter = null;
    let bestDistance = Infinity;
    for (const letter in normalizedTemplates) {
        for (const sample of normalizedTemplates[letter]) {
            const d = greedyCloudMatch(candidate, sample);
            if (d < bestDistance) {
                bestDistance = d;
                bestLetter = letter;
            }
        }
    }
    const score = Math.max(0, 1 - bestDistance / SCORE_SCALE);
    return { letter: bestLetter, score, distance: bestDistance };
}
