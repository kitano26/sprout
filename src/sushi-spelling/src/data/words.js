// Omakase courses, in unlock order. Each run serves a random set from the
// course's pool. traySize is how many letter pieces sit on the counter;
// easyDistractors keeps look-alike letters (b/d/p/q...) off the tray.
export const COURSES = [
    {
        id: 'short',
        name: 'Short Vowels',
        traySize: 5,
        easyDistractors: true,
        words: [
            'hat', 'cat', 'dog', 'sun', 'pig', 'bed', 'cup', 'fox',
            'hen', 'map', 'bus', 'pen', 'box', 'jam', 'net', 'rug',
            'top', 'web', 'bag', 'log', 'van', 'zip', 'mug', 'kid',
        ],
    },
    {
        id: 'blends',
        name: 'Blends',
        traySize: 7,
        easyDistractors: false,
        words: [
            'frog', 'milk', 'flag', 'drum', 'crab', 'swim', 'stop', 'nest',
            'hand', 'lamp', 'desk', 'gift', 'plum', 'sled', 'snap', 'tent',
            'belt', 'skip', 'grin', 'clap',
        ],
    },
    {
        id: 'digraphs',
        name: 'Digraphs',
        traySize: 7,
        easyDistractors: false,
        words: [
            'ship', 'shop', 'fish', 'dish', 'chin', 'chop', 'much', 'lunch',
            'bath', 'moth', 'thin', 'duck', 'sock', 'rock', 'ring', 'king',
            'wing', 'song', 'whip', 'when',
        ],
    },
    {
        id: 'animals',
        name: 'Animals',
        traySize: 6,
        easyDistractors: true,
        words: [
            'cat', 'dog', 'pig', 'fox', 'hen', 'cow', 'owl', 'bee',
            'ant', 'bat', 'yak', 'frog', 'duck', 'fish', 'crab', 'bear',
            'lion', 'goat', 'seal', 'deer',
        ],
    },
];
