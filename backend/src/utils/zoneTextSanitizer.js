/**
 * Zone Text Sanitizer — KITABOO-style dictionary-based correction.
 *
 * Applies replacement rules to zone text before alignment so the aligner
 * "hears" the right words (fix OCR errors, proper nouns, technical terms).
 *
 * Config: backend/config/zone_text_replacements.json
 *   { "replacements": [ { "from": "Blazernan", "to": "Blazeman" }, ... ] }
 *
 * Or env ZONE_TEXT_REPLACEMENTS (JSON): [{"from":"X","to":"Y"},...]
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let rulesCache = null;

async function loadRules() {
  if (rulesCache) return rulesCache;
  const configPath = path.join(__dirname, '../../config/zone_text_replacements.json');
  try {
    const raw = process.env.ZONE_TEXT_REPLACEMENTS;
    if (raw) {
      const parsed = JSON.parse(raw);
      rulesCache = Array.isArray(parsed) ? parsed : (parsed.replacements || []);
      return rulesCache;
    }
    const content = await fs.readFile(configPath, 'utf8');
    const parsed = JSON.parse(content);
    rulesCache = Array.isArray(parsed) ? parsed : (parsed.replacements || []);
    return rulesCache;
  } catch (_) {
    rulesCache = [];
    return rulesCache;
  }
}

/**
 * Apply replacement rules to text. Case-insensitive by default.
 */
function applyRules(text, rules) {
  if (!text || rules.length === 0) return text;
  let out = String(text);
  for (const r of rules) {
    const from = r.from;
    const to = r.to ?? '';
    if (!from) continue;
    const regex = new RegExp(escapeRegex(from), 'gi');
    out = out.replace(regex, to);
  }
  return out;
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Collapse PDF outline/shadow duplicate layers in zone text.
 * Examples: "HorsesHorses" -> "Horses", "CC" -> "C", "CClloossee" -> "Close".
 * @param {string} text
 * @returns {string}
 */
export function dedupeDuplicateLayerText(text) {
  if (text == null || typeof text !== 'string') return text;
  const original = text;
  let s = text.trim();
  if (s.length < 2) return original;

  if (s.length % 2 === 0) {
    const half = s.length / 2;
    const first = s.slice(0, half);
    const second = s.slice(half);
    if (first === second || first.toLowerCase() === second.toLowerCase()) {
      return first;
    }
  }

  if (s.length % 2 === 0) {
    let allDoubled = true;
    for (let i = 0; i < s.length; i += 2) {
      if (s[i] !== s[i + 1]) {
        allDoubled = false;
        break;
      }
    }
    if (allDoubled) {
      let out = '';
      for (let i = 0; i < s.length; i += 2) out += s[i];
      return out;
    }
  }

  const wordDeduped = s.replace(/\b(\S+)(?:\s+\1\b)+/gi, '$1');
  if (wordDeduped !== s) return wordDeduped;

  return original;
}

/**
 * Sanitize zone segments before alignment.
 * @param {Array<{id: string, text: string}>} segments
 * @returns {Promise<Array<{id: string, text: string}>>} Segments with sanitized text
 */
export async function sanitizeZoneText(segments) {
  const rules = await loadRules();
  return segments.map((s) => {
    let text = dedupeDuplicateLayerText(s.text);
    if (rules.length > 0) text = applyRules(text, rules);
    return { ...s, text };
  });
}
