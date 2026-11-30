const WORLD_CONTENT = {
    1: {
        1: ['a', 'e', 'i'],
        2: ['o', 'u'],
    },
};

export function getLevelLetters(world, level) {
    const levels = WORLD_CONTENT[world];
    return (levels && levels[level]) || ['a'];
}
