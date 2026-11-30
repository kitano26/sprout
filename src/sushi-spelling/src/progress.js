import { COURSES } from './data/words.js';

export const STARS_TO_UNLOCK = 2;   // best stars needed on a course to open the next one

const key = (courseId) => `sushiSpelling.stars.${courseId}`;

export function loadStars(courseId) {
    try {
        return parseInt(localStorage.getItem(key(courseId)), 10) || 0;
    } catch (e) {
        return 0;
    }
}

export function saveStars(courseId, stars) {
    try {
        localStorage.setItem(key(courseId), String(stars));
    } catch (e) { /* private browsing etc. — progress just won't persist */ }
}

const kaitenKey = (courseId) => `sushiSpelling.kaitenSales.${courseId}`;

export function loadKaitenBest(courseId) {
    try {
        return parseInt(localStorage.getItem(kaitenKey(courseId)), 10) || 0;
    } catch (e) {
        return 0;
    }
}

export function saveKaitenBest(courseId, sales) {
    try {
        localStorage.setItem(kaitenKey(courseId), String(sales));
    } catch (e) { /* private browsing etc. — best just won't persist */ }
}

export function loadMode() {
    try {
        return localStorage.getItem('sushiSpelling.mode') === 'kaiten' ? 'kaiten' : 'omakase';
    } catch (e) {
        return 'omakase';
    }
}

export function saveMode(mode) {
    try {
        localStorage.setItem('sushiSpelling.mode', mode);
    } catch (e) { /* remembered mode is just a convenience */ }
}

export function isUnlocked(index) {
    return index === 0 || loadStars(COURSES[index - 1].id) >= STARS_TO_UNLOCK;
}
