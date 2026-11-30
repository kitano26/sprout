const LETTER_AUDIO_FILE = {
    a: 'apple',
    b: 'book',
    c: 'cat',
    d: 'dog',
    e: 'elephant',
    f: 'fish',
    g: 'gorilla',
    h: 'hat',
    i: 'igloo',
    j: 'jacket',
    k: 'key',
    l: 'lion',
    m: 'mouse',
    n: 'nut',
    o: 'octopus',
    p: 'panda',
    q: 'queen',
    r: 'ring',
    s: 'sock',
    t: 'tiger',
    u: 'umbrella',
    v: 'violin',
    w: 'watch',
    x: 'box',
    y: 'yacht',
    z: 'zebra',
};

export function getLetterAudioFile(letter) {
    return LETTER_AUDIO_FILE[letter];
}
