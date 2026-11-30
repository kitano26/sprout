// Rivers in play order, following a phonics scope: short vowels, digraphs, blends,
// then made-up words to spell by ear (the star wall, words generated per run).
// Each word is split into its sounds (graphemes); the log is cut between sounds,
// not letters, so "ship" is sh · i · p. A run draws a random handful of a river's words.
const split = (word) => word.split('-');

export const STAGES = ['Short vowels', 'Digraphs', 'Blends', 'Nonsense words'];

export const RIVERS = [
    // Short vowels, all five mixed together
    {
        id: 'short-mix-1', stage: 0, sound: 'mixed 1', name: 'Bamboo Stream',
        words: ['c-a-t', 'm-a-p', 'j-a-m', 'v-a-n', 'p-i-g', 's-i-t', 'f-i-n', 'z-i-p', 'd-o-g', 't-o-p', 'h-o-p', 'b-e-d', 'p-e-n', 'h-e-n', 's-u-n', 'c-u-p', 'b-u-s', 'm-u-d'],
    },
    {
        id: 'short-mix-2', stage: 0, sound: 'mixed 2', name: 'Stone Bridge',
        words: ['b-a-g', 'r-a-m', 'f-a-n', 't-a-g', 'l-i-p', 'b-i-b', 'w-i-g', 'k-i-d', 'p-o-t', 'l-o-g', 'r-o-d', 'j-o-b', 'n-e-t', 'l-e-g', 'w-e-b', 'j-e-t', 'r-u-g', 'h-u-g', 't-u-b', 'g-u-m'],
    },
    // Digraphs
    {
        id: 'sh', stage: 1, sound: 'sh', name: 'Waterfall',
        words: ['sh-i-p', 'sh-o-p', 'sh-e-d', 'sh-u-t', 'sh-i-n', 'f-i-sh', 'd-i-sh', 'w-i-sh', 'c-a-sh', 'r-u-sh', 'm-a-sh', 'g-u-sh'],
    },
    {
        id: 'ch', stage: 1, sound: 'ch', name: 'Misty Falls',
        words: ['ch-i-n', 'ch-o-p', 'ch-i-p', 'ch-a-t', 'ch-u-g', 'ch-a-p', 'm-u-ch', 's-u-ch', 'r-i-ch', 'i-n-ch', 'b-e-n-ch', 'l-u-n-ch'],
    },
    {
        id: 'th', stage: 1, sound: 'th', name: 'Koi Pond',
        words: ['th-i-n', 'th-e-n', 'th-a-t', 'th-i-s', 'th-e-m', 'th-u-d', 'th-i-ck', 'm-o-th', 'b-a-th', 'm-a-th', 'w-i-th', 'p-a-th'],
    },
    {
        id: 'ck-ng', stage: 1, sound: 'ck · ng', name: 'Willow Bend',
        words: ['d-u-ck', 's-o-ck', 'r-o-ck', 'k-i-ck', 'b-a-ck', 'n-e-ck', 'l-o-ck', 'r-i-ng', 'k-i-ng', 's-i-ng', 'w-i-ng', 'l-o-ng', 's-o-ng', 'b-a-ng'],
    },
    {
        id: 'digraph-mix', stage: 1, sound: 'mixed', name: 'Castle Moat',
        words: ['sh-i-p', 'ch-i-n', 'th-i-n', 'd-u-ck', 'r-i-ng', 'f-i-sh', 'ch-o-p', 'b-a-th', 's-o-ck', 'k-i-ng', 'sh-e-d', 'm-u-ch', 'w-i-th', 'b-a-ck'],
    },
    // Blends
    {
        id: 's-blends', stage: 2, sound: 's-blends', name: 'Pine River',
        words: ['s-t-o-p', 's-p-o-t', 's-n-a-p', 's-k-i-p', 's-w-i-m', 's-t-e-p', 's-p-i-n', 's-t-e-m', 's-n-i-p', 's-p-i-t', 's-c-a-b', 's-m-u-g'],
    },
    {
        id: 'l-blends', stage: 2, sound: 'l-blends', name: 'Fox Creek',
        words: ['f-l-a-g', 'c-l-a-p', 's-l-i-p', 'p-l-u-m', 'g-l-a-d', 'f-l-i-p', 'c-l-i-p', 's-l-a-m', 'p-l-a-n', 'b-l-o-b', 'f-l-a-t', 's-l-e-d'],
    },
    {
        id: 'r-blends', stage: 2, sound: 'r-blends', name: 'Moonlit River',
        words: ['f-r-o-g', 'c-r-a-b', 'd-r-u-m', 'g-r-i-n', 't-r-i-p', 'b-r-a-g', 'd-r-i-p', 'f-r-o-m', 'g-r-a-b', 't-r-a-p', 'c-r-i-b', 'p-r-o-d'],
    },
    {
        id: 'end-blends', stage: 2, sound: 'end blends', name: 'Lantern Canal',
        words: ['h-a-n-d', 'l-a-m-p', 'n-e-s-t', 'j-u-m-p', 't-e-n-t', 'm-i-l-k', 'b-e-l-t', 'd-e-s-k', 'g-i-f-t', 'l-i-s-t', 'p-o-n-d', 'h-u-n-t'],
    },
    {
        id: 'rapids', stage: 2, sound: 'long words', name: 'Mountain Rapids',
        words: ['s-t-a-m-p', 'f-r-o-s-t', 'p-l-a-n-t', 'c-r-u-s-t', 'b-l-e-n-d', 's-p-e-n-d', 't-w-i-s-t', 'g-r-a-n-d', 's-p-l-a-sh', 's-c-r-a-p', 's-t-r-i-p', 'c-r-i-s-p'],
    },
    // Nonsense words: hear a made-up word, throw letter stars to spell it, climb the wall.
    // `level` picks the consonant set in nonsense.js.
    { id: 'nonsense-1', stage: 3, sound: 'nonsense 1', name: 'Castle Wall', mode: 'wall', level: 0 },
    { id: 'nonsense-2', stage: 3, sound: 'nonsense 2', name: 'High Tower', mode: 'wall', level: 1 },
].map((river) => ({ ...river, words: (river.words || []).map(split) }));

/** The scene that plays a river: slashing logs, or the star wall for nonsense words. */
export const sceneFor = (river) => (river.mode === 'wall' ? 'SoundSlashWallScene' : 'SoundSlashScene');

// Placeholder pronunciations for the browser's speech voice, which reads a lone
// letter by its name ("aitch"). Replace with recorded phoneme audio later.
export const SOUND_SPEECH = {
    a: 'ah', e: 'eh', i: 'ih', o: 'aw', u: 'uh',
    b: 'buh', c: 'kuh', d: 'duh', f: 'fff', g: 'guh', h: 'huh', j: 'juh', k: 'kuh',
    l: 'lll', m: 'mmm', n: 'nnn', p: 'puh', r: 'rrr', s: 'sss', t: 'tuh', v: 'vvv',
    w: 'wuh', y: 'yuh', z: 'zzz',
    sh: 'shh', ch: 'chuh', th: 'thh', ck: 'kuh', ng: 'ng',
};
