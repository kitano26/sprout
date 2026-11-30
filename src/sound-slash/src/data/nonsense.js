// Made-up consonant-vowel-consonant words for the star wall, generated fresh each run.
// Every letter is one sound, so a word is spelled by throwing one star per letter.
export const VOWELS = ['a', 'e', 'i', 'o', 'u'];

// c is left out because it sounds the same as k, so a learner hearing /k/ couldn't
// know which to throw; q, x and y aren't plain CVC sounds. Words only end in sounds
// English doesn't spell with a double letter or "ck", so a made-up word never sounds
// like a real one ("duk" = duck, "bel" = bell, "fiz" = fizz).
const LAST = ['b', 'd', 'g', 'm', 'n', 'p', 't'];
const LEVELS = [
    // Long, clear sounds that are easy to hear on their own
    { first: ['b', 'd', 'f', 'g', 'm', 'n', 'p', 's', 't'], last: LAST },
    // Every single consonant
    { first: ['b', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'z'], last: LAST },
];

// Wrong stars to mix in: letters whose sounds are easy to mix up with the right one
const CONFUSABLE = {
    b: ['d', 'p'], d: ['b', 't'], p: ['b', 'd'], t: ['d', 'k'], k: ['g', 't'], g: ['k', 'j'],
    m: ['n'], n: ['m'], f: ['v', 's'], v: ['f', 'b'], s: ['z', 'f'], z: ['s'],
    l: ['r'], r: ['l', 'w'], w: ['r', 'v'], j: ['g', 'z'], h: ['f'],
};
const DISTRACTORS = ['b', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'z'];
const CONSONANT_STARS = 10;

// Real words (and common names), so every word on the wall is truly made up
const REAL = new Set(`
bad bag bam ban bat bed beg ben bet bib bid big bin bit bob bog bop bud bug bum bun but
dab dad dam dan den did dig dim din dip dog don dot dub dud dug
fab fad fan fat fed fen fib fig fin fit fob fog fun
gab gad gag gap get gig gin gob god got gum gun gut
had hag ham hat hem hen him hip hit hob hog hop hot hub hug hum hut
jab jag jam jet jib jig jim job jog jon jot jug jut
keg ken kid kim kin kit
lab lad lag lap led leg let lid lip lit lob log lot lug
mad man map mat meg men met mid mob mod mom mop mud mug mum
nab nag nan nap net nib nip nit nod non not nub nun nut
pad pam pan pap pat peg pen pep pet pig pin pit pod pop pot pud pug pun pup put
rag ram ran rap rat red rib rid rig rim rip rob rod rot rub rug rum run rut
sad sag sam sap sat set sib sin sip sit sob sod son sop sub sum sun sup
tab tad tag tam tan tap tat ted ten tim tin tip tom ton top tot tub tug tum
vat vet vim von
wag web wed wet wig win wit won
zap zen zip zit
`.trim().split(/\s+/));

// Kept off the wall. Not exhaustive: review before shipping.
const BLOCKED = new Set(['fag', 'tit', 'fap', 'wop', 'jap', 'wog', 'nig', 'nog', 'jip']);

/**
 * `count` different made-up words for a nonsense level, each as an array of letters.
 * g stays off the front of e/i words, where it can read as a j ("gib" vs "jib"), and
 * k off the front of a/o/u words, which sound like c words ("kat" = cat).
 */
export function makeWords(level, count) {
    const { first, last } = LEVELS[level] || LEVELS[0];
    const words = new Map();
    for (let tries = 0; words.size < count && tries < 1000; tries++) {
        const word = Phaser.Utils.Array.GetRandom(first) + Phaser.Utils.Array.GetRandom(VOWELS) + Phaser.Utils.Array.GetRandom(last);
        if (word[0] === 'g' && 'ei'.includes(word[1])) continue;
        if (word[0] === 'k' && 'aou'.includes(word[1])) continue;
        if (REAL.has(word) || BLOCKED.has(word) || words.has(word)) continue;
        words.set(word, word.split(''));
    }
    return [...words.values()];
}

/**
 * The 10 consonant stars for a word: its own consonants, a few easily confused
 * ones, then random fill. The scene mixes them in with the 5 vowels.
 */
export function consonantStars(letters) {
    const own = letters.filter((l) => !VOWELS.includes(l));
    const stars = new Set(own);
    const confusable = Phaser.Utils.Array.Shuffle(own.flatMap((l) => CONFUSABLE[l] || []));
    confusable.slice(0, 4).forEach((l) => stars.add(l));
    const rest = Phaser.Utils.Array.Shuffle(DISTRACTORS.filter((l) => !stars.has(l)));
    while (stars.size < CONSONANT_STARS && rest.length) stars.add(rest.pop());
    return [...stars];
}
