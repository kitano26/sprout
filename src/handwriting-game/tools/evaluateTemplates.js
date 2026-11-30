#!/usr/bin/env node
/**
 * Offline accuracy check for handwriting samples exported by TemplateRecorderScene.
 *
 * Usage:
 *   node tools/evaluateTemplates.js path/to/handwriting-samples.json
 *
 * For every collected sample, this scores it against templates built from ALL OTHER
 * samples of the same letter (leave-one-out cross-validation) — so every sample acts
 * as both training data and a held-out test case, without needing a separate manual
 * "which ones are validation" split. It also cross-scores every sample against every
 * OTHER letter's templates, to reveal confusable pairs (e.g. a/e/o). Finally it
 * suggests a RECOGNITION_THRESHOLD from the data instead of a guess.
 */
import { readFileSync } from 'node:fs';
import { buildTemplateSet, recognize } from '../src/pointCloudRecognizer.js';

const path = process.argv[2];
if (!path) {
    console.error('Usage: node tools/evaluateTemplates.js <handwriting-samples.json>');
    process.exit(1);
}

const collected = JSON.parse(readFileSync(path, 'utf-8'));
const letters = Object.keys(collected);

for (const letter of letters) {
    if (!Array.isArray(collected[letter]) || collected[letter].length === 0) {
        console.warn(`Warning: no samples for "${letter}" — it will be skipped.`);
    }
}

function stats(arr) {
    if (arr.length === 0) return { n: 0, min: NaN, mean: NaN, max: NaN };
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    return { n: arr.length, min, mean, max };
}

/** Score each sample of `letter` against templates built from its OTHER samples. */
function leaveOneOutSelfScores(letter) {
    const samples = collected[letter];
    const scores = [];
    for (let i = 0; i < samples.length; i++) {
        const others = samples.filter((_, j) => j !== i);
        if (others.length === 0) continue; // need at least one other sample to test against
        const templateSet = buildTemplateSet({ [letter]: others });
        scores.push(recognize(samples[i], templateSet).score);
    }
    return scores;
}

/** Score every sample of `fromLetter` against the FULL template set of `toLetter`. */
function crossScores(fromLetter, toLetter) {
    const templateSet = buildTemplateSet({ [toLetter]: collected[toLetter] });
    return collected[fromLetter].map((s) => recognize(s, templateSet).score);
}

console.log('=== Leave-one-out self-recognition (higher is better; this is "does a genuine attempt pass?") ===');
const selfScoresByLetter = {};
for (const letter of letters) {
    const scores = leaveOneOutSelfScores(letter);
    selfScoresByLetter[letter] = scores;
    const s = stats(scores);
    console.log(`  ${letter}: n=${s.n}  min=${fmt(s.min)}  mean=${fmt(s.mean)}  max=${fmt(s.max)}`);
}

console.log('\n=== Cross-letter confusion (mean score of row-letter samples vs. col-letter templates) ===');
console.log('    ' + letters.map((l) => l.padEnd(7)).join(''));
for (const from of letters) {
    const row = letters.map((to) => {
        if (from === to) return '  -    ';
        return fmt(stats(crossScores(from, to)).mean).padEnd(7);
    });
    console.log(`${from}:  ` + row.join(''));
}

const allSelfScores = letters.flatMap((l) => selfScoresByLetter[l]).sort((a, b) => a - b);
if (allSelfScores.length === 0) {
    console.log('\nNot enough samples to suggest a threshold — collect at least 2 per letter.');
    process.exit(0);
}

// Highest threshold that still accepts ~90% of genuine (leave-one-out) attempts.
const cutoffIndex = Math.floor(allSelfScores.length * 0.1);
const suggestedThreshold = allSelfScores[cutoffIndex];

let falseAccepts = 0;
let totalCross = 0;
for (const from of letters) {
    for (const to of letters) {
        if (from === to) continue;
        const scores = crossScores(from, to);
        totalCross += scores.length;
        falseAccepts += scores.filter((s) => s >= suggestedThreshold).length;
    }
}

console.log(`\nSuggested RECOGNITION_THRESHOLD ≈ ${fmt(suggestedThreshold)} (accepts ~90% of genuine leave-one-out attempts).`);
console.log(`At that threshold: ${falseAccepts}/${totalCross} cross-letter samples would incorrectly pass as a different letter.`);
if (falseAccepts / totalCross > 0.05) {
    console.log('That false-accept rate is fairly high — consider redrawing the most confusable letters\' templates to be more distinct rather than just raising the threshold further.');
}

function fmt(n) {
    return Number.isFinite(n) ? n.toFixed(3) : 'n/a';
}
