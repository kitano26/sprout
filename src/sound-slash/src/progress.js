import { RIVERS } from './data/rivers.js';

export const RUN_LENGTH = 8;            // words per run of a river
export const PASS_STARS = 2;            // stars needed to clear a river and open the next
export const PRACTICE_AFTER_MISSES = 3; // runs below PASS_STARS before a practice crossing is offered

// Belts by total stars across all rivers (36 available)
export const BELTS = [
    { name: 'White', color: 0xf4f4f4, stars: 0 },
    { name: 'Yellow', color: 0xf5c518, stars: 5 },
    { name: 'Orange', color: 0xf08a24, stars: 9 },
    { name: 'Green', color: 0x3fa34d, stars: 14 },
    { name: 'Blue', color: 0x2f6fd6, stars: 20 },
    { name: 'Purple', color: 0x7e4bc4, stars: 26 },
    { name: 'Black', color: 0x1a1a1a, stars: 32 },
];

const KEY = 'soundSlash.progress';

/** { [riverId]: { stars, cleared, misses } } */
export function loadProgress() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
        return {};
    }
}

function saveProgress(progress) {
    try {
        localStorage.setItem(KEY, JSON.stringify(progress));
    } catch (e) { /* private browsing etc. — progress just won't persist */ }
}

const entry = (progress, id) => progress[id] || { stars: 0, cleared: false, misses: 0 };

export const riverStars = (progress, id) => entry(progress, id).stars;
export const isCleared = (progress, id) => entry(progress, id).cleared;
export const needsPractice = (progress, id) =>
    !entry(progress, id).cleared && entry(progress, id).misses >= PRACTICE_AFTER_MISSES;

// TODO: testing only. Opens these rivers regardless of progress; empty this before release.
const UNLOCKED_FOR_TESTING = new Set(['nonsense-1', 'nonsense-2']);

export function isUnlocked(progress, index) {
    if (UNLOCKED_FOR_TESTING.has(RIVERS[index].id)) return true;
    return index === 0 || isCleared(progress, RIVERS[index - 1].id);
}

export function totalStars(progress) {
    return RIVERS.reduce((sum, river) => sum + riverStars(progress, river.id), 0);
}

export function beltIndex(stars) {
    let index = 0;
    BELTS.forEach((belt, i) => { if (stars >= belt.stars) index = i; });
    return index;
}

/** 0–3 stripes: how far the total is toward the next belt. */
export function stripes(stars) {
    const i = beltIndex(stars);
    const next = BELTS[i + 1];
    if (!next) return 3;
    const fraction = (stars - BELTS[i].stars) / (next.stars - BELTS[i].stars);
    return Math.floor(fraction * 3);
}

/** Stars for a run: finishing earns 1, mostly first-try earns 2, nearly all earns 3. */
export function starsForRun(firstTry, words) {
    if (firstTry >= Math.ceil(words * 0.875)) return 3;
    if (firstTry >= Math.ceil(words * 0.625)) return 2;
    return 1;
}

/**
 * Save a finished run. A practice crossing clears the river (at 1★ if it had none)
 * without counting toward stars. Returns what changed, for the results card.
 */
export function recordRun(riverId, stars, practice) {
    const progress = loadProgress();
    const before = entry(progress, riverId);
    const beltBefore = beltIndex(totalStars(progress));

    const after = { ...before };
    if (practice) {
        after.cleared = true;
        after.stars = Math.max(before.stars, 1);
    } else {
        after.stars = Math.max(before.stars, stars);
        if (stars >= PASS_STARS) after.cleared = true;
        else if (!before.cleared) after.misses = before.misses + 1;
    }
    progress[riverId] = after;
    saveProgress(progress);

    return {
        newBest: !practice && stars > before.stars,
        newlyCleared: after.cleared && !before.cleared,
        cleared: after.cleared,
        offerPractice: needsPractice(progress, riverId),
        beltBefore,
        beltAfter: beltIndex(totalStars(progress)),
    };
}
