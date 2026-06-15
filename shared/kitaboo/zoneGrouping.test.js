/**
 * Validation tests for zone grouping (paragraph / sentence / word).
 * Run: node shared/kitaboo/zoneGrouping.test.js
 */
import {
  normalizeGroupingMode,
  getMergeLimits,
  shouldStopLineMerge,
  stylesCompatibleForMerge,
  estimateMergePotential,
} from './zoneGrouping.js';

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed += 1;
  } else {
    failed += 1;
    console.error('FAIL:', msg);
  }
}

assert(normalizeGroupingMode('paragraph') === 'paragraph', 'paragraph mode');
assert(normalizeGroupingMode('sentence') === 'sentence', 'sentence mode');
assert(normalizeGroupingMode(undefined) === 'paragraph', 'default paragraph');

const limits = getMergeLimits('paragraph', false);
assert(limits.maxMergedChars >= 5000, 'paragraph char limit');
assert(getMergeLimits('sentence', false).maxMergedChars === 2800, 'sentence char limit');
assert(getMergeLimits('word', false).maxMergedLines === 1, 'word no merge');

const line1 = { content: 'At their meeting at Tilsitt in June 1807, the', y: 100, fontSize: 11 };
const line2 = { content: 'French Emperor Napoléon received several gifts', y: 118, fontSize: 11 };
const line3 = { content: 'from the Russian Tsar.', y: 136, fontSize: 11 };
const gap = 18;
const lh = 16.5;

assert(!shouldStopLineMerge(line1, line2, 'paragraph', { verticalGap: gap, lineHeightFull: lh }), 'paragraph continues mid-sentence');
assert(!shouldStopLineMerge(line2, line3, 'paragraph', { verticalGap: gap, lineHeightFull: lh }), 'paragraph continues to period');

// Image-PDF catalog: ~38px line spacing must not trigger paragraph break (was 2.2× factor bug)
const catalogGap = 38.5;
assert(
  !shouldStopLineMerge(line1, line2, 'paragraph', { verticalGap: catalogGap, lineHeightFull: lh, paragraphGapFactor: 3.2 }),
  'catalog line spacing does not split paragraph'
);

const line2end = { content: 'gifts from the Tsar.', y: 118, fontSize: 11 };
assert(shouldStopLineMerge(line2end, line3, 'sentence', { verticalGap: gap, lineHeightFull: lh }), 'sentence stops after period');

const heading = { content: 'PROPERTY FROM A COLLECTION', y: 200, fontSize: 22 };
assert(shouldStopLineMerge(line3, heading, 'paragraph', { verticalGap: 40, lineHeightFull: lh }), 'stop before heading');

assert(stylesCompatibleForMerge({ fontSize: 11 }, { fontSize: 11.5 }, { sameColumn: true }), 'relaxed style 11 vs 11.5');
assert(!stylesCompatibleForMerge({ fontSize: 11, bold: true }, { fontSize: 14, bold: false }, { sameColumn: true }), 'bold mismatch with size jump');

const mockLines = [
  { content: 'Line one', y: 10, fontSize: 12 },
  { content: 'line two', y: 24, fontSize: 12 },
  { content: 'line three.', y: 38, fontSize: 12 },
  { content: 'Next paragraph start', y: 80, fontSize: 12 },
];
const est = estimateMergePotential(mockLines, 'paragraph');
assert(est.estimatedOutput < est.input, 'paragraph reduces line count');
assert(estimateMergePotential(mockLines, 'word').estimatedOutput === mockLines.length, 'word keeps all lines');

console.log(`zoneGrouping.test.js: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
