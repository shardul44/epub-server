/**
 * Zone grouping modes for FXL Studio conversion.
 * paragraph (default): merge wrapped lines into paragraph blocks within a column
 * sentence: one zone per sentence
 * word: one zone per word (no line/sentence merge)
 */

export const ZONE_GROUPING_MODES = ['paragraph', 'sentence', 'word'];

export function normalizeGroupingMode(mode) {
  const m = String(mode || 'paragraph').toLowerCase();
  if (m === 'word') return 'word';
  if (m === 'sentence') return 'sentence';
  return 'paragraph';
}

/** @returns {{ maxMergedChars: number, maxMergedLines: number, paragraphGapFactor: number }} */
export function getMergeLimits(groupingMode, tocPage = false) {
  if (tocPage) {
    return { maxMergedChars: 180, maxMergedLines: 12, paragraphGapFactor: 1.2 };
  }
  const mode = normalizeGroupingMode(groupingMode);
  if (mode === 'word') {
    return { maxMergedChars: 64, maxMergedLines: 1, paragraphGapFactor: 1 };
  }
  if (mode === 'sentence') {
    return { maxMergedChars: 2800, maxMergedLines: 24, paragraphGapFactor: 2.8 };
  }
  // paragraph (default) — body line spacing ~1.2–1.5× line height; paragraph break ~2.5×+
  return { maxMergedChars: 6000, maxMergedLines: 48, paragraphGapFactor: 3.2 };
}

function zoneText(z) {
  return (z?.content ?? z?.text ?? '').trim();
}

/** Short all-caps or large font — likely heading; don't merge into body paragraph. */
export function looksLikeHeading(zone) {
  const t = zoneText(zone);
  if (!t || t.length > 120) return false;
  const fs = Number(zone?.fontSize) || 12;
  if (fs >= 20 && t.length < 80) return true;
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase() && t.length < 60) return true;
  return /^(chapter|section|part|lot)\b/i.test(t) && t.length < 40;
}

/** Fig./caption prefix or very short label under images. */
export function looksLikeCaption(zone) {
  const t = zoneText(zone);
  if (!t) return false;
  if (/^(fig\.|figure|plate|ill\.|photo|image)\s*\d/i.test(t)) return true;
  if (t.length <= 48 && /^[\d.()\-–—\s]+$/.test(t)) return false;
  return t.length <= 36 && /^(fig\.|figure)/i.test(t);
}

/**
 * Whether vertical gap between lines indicates a new paragraph block.
 * @param {number} verticalGap px
 * @param {number} lineHeightFull px
 * @param {number} paragraphGapFactor
 */
export function isParagraphGap(verticalGap, lineHeightFull, paragraphGapFactor = 3.2) {
  // Normal wrapped lines are ~1.0–1.6× line height apart; require clearly larger gap.
  return verticalGap > lineHeightFull * paragraphGapFactor;
}

/**
 * Should line-merge stop before combining `current` with `next`?
 * @param {'paragraph'|'sentence'|'word'} groupingMode
 */
export function shouldStopLineMerge(current, next, groupingMode, context = {}) {
  const mode = normalizeGroupingMode(groupingMode);
  if (mode === 'word') return true;

  const curText = zoneText(current);
  const nextText = zoneText(next);
  const {
    verticalGap = 0,
    lineHeightFull = 14,
    paragraphGapFactor = 3.2,
    tocPage = false,
  } = context;

  if (tocPage) return true;
  if (looksLikeHeading(next) || looksLikeCaption(next)) return true;
  if (looksLikeHeading(current) && isParagraphGap(verticalGap, lineHeightFull, 1.4)) return true;

  if (isParagraphGap(verticalGap, lineHeightFull, paragraphGapFactor)) return true;

  if (mode === 'sentence') {
    return /[.!?]\s*$/.test(curText);
  }

  // paragraph: sentence-ending period + moderate gap can start new block
  if (/[.!?]\s*$/.test(curText) && verticalGap > lineHeightFull * 2.4) return true;

  if (curText.endsWith('-') && nextText.length > 0) return false;

  return false;
}

/** Relaxed style match for wrapped body text (image PDFs often vary slightly per line). */
export function stylesCompatibleForMerge(a, b, { sameColumn = true, tocPage = false } = {}) {
  if (tocPage) {
    return (
      a.fontFamily === b.fontFamily &&
      Math.abs((a.fontSize || 12) - (b.fontSize || 12)) <= 1.5 &&
      a.color === b.color &&
      !!a.bold === !!b.bold &&
      !!a.italic === !!b.italic
    );
  }
  const fsA = Number(a.fontSize) || 12;
  const fsB = Number(b.fontSize) || 12;
  const sizeRatio = Math.min(fsA, fsB) / Math.max(fsA, fsB, 1);
  if (sizeRatio < 0.78) return false;
  if (Math.abs(fsA - fsB) > 4 && !sameColumn) return false;
  if (!!a.bold !== !!b.bold && Math.abs(fsA - fsB) > 1) return false;
  return true;
}

/**
 * Simulate merge count reduction for debug logs.
 * @param {object[]} zones
 * @param {'paragraph'|'sentence'|'word'} groupingMode
 */
export function estimateMergePotential(zones, groupingMode) {
  const mode = normalizeGroupingMode(groupingMode);
  if (mode === 'word' || !Array.isArray(zones) || zones.length === 0) {
    return { input: zones?.length || 0, estimatedOutput: zones?.length || 0 };
  }
  let groups = 1;
  for (let i = 1; i < zones.length; i += 1) {
    const prev = zones[i - 1];
    const cur = zones[i];
    const gap = (cur.y ?? 0) - (prev.y ?? 0);
    const lh = Math.max(prev.fontSize || 12, cur.fontSize || 12) * 1.5;
    if (
      shouldStopLineMerge(prev, cur, mode, {
        verticalGap: gap,
        lineHeightFull: lh,
        paragraphGapFactor: mode === 'paragraph' ? 3.2 : 2.8,
      })
    ) {
      groups += 1;
    }
  }
  return { input: zones.length, estimatedOutput: groups };
}

export default {
  normalizeGroupingMode,
  getMergeLimits,
  shouldStopLineMerge,
  looksLikeHeading,
  looksLikeCaption,
  isParagraphGap,
  stylesCompatibleForMerge,
  estimateMergePotential,
  ZONE_GROUPING_MODES,
};
