/**
 * Assign readingOrder to FXL zones after geometry is finalized.
 * Multi-column pages: left-to-right columns, each column top-to-bottom (same row: left-to-right).
 * Single-column pages: global top-to-bottom, same row left-to-right.
 */

function zoneY(z) {
  return Number(z?.y ?? z?.top ?? z?.origin?.[1] ?? 0);
}

function zoneX(z) {
  return Number(z?.x ?? z?.left ?? z?.origin?.[0] ?? 0);
}

function zoneW(z) {
  return Math.max(0, Number(z?.w ?? z?.width ?? 0));
}

function zoneH(z) {
  return Math.max(0, Number(z?.h ?? z?.height ?? 0));
}

function zoneCenterX(z) {
  return zoneX(z) + zoneW(z) / 2;
}

/** Same row when |Δy| <= ySlop; then sort by x (left → right). */
export function compareZonesYThenX(a, b, ySlop = 10) {
  const ay = zoneY(a);
  const by = zoneY(b);
  if (Math.abs(ay - by) > ySlop) return ay - by;
  return zoneX(a) - zoneX(b);
}

/** Right edge of zone layout — column detection must use content extent, not full bitmap width. */
function contentWidthFromZones(zones) {
  let maxRight = 0;
  for (const z of zones) {
    maxRight = Math.max(maxRight, zoneX(z) + zoneW(z));
  }
  return Math.max(maxRight, 1);
}

function inferPageWidth(zones, pageWidth) {
  const contentW = contentWidthFromZones(zones);
  if (Number(pageWidth) > 0) {
    return Math.min(Number(pageWidth), contentW * 1.05);
  }
  return contentW;
}

/** Spread of text zone centers — avoids thresholds derived from full spread/scan width. */
function textLayoutMetrics(zones, pageWidth) {
  const pw = inferPageWidth(zones, pageWidth);
  const narrowMaxW = pw * 0.45;
  const sample = zones.filter((z) => zoneW(z) > 0 && zoneW(z) <= narrowMaxW);
  const cxs = sample.map((z) => zoneCenterX(z)).sort((a, b) => a - b);
  if (cxs.length < 4) {
    return { layoutW: pw, sample: sample.length >= 2 ? sample : zones.filter((z) => zoneW(z) > 0) };
  }
  const p05 = cxs[Math.floor(cxs.length * 0.05)];
  const p95 = cxs[Math.min(cxs.length - 1, Math.floor(cxs.length * 0.95))];
  return {
    layoutW: Math.max(p95 - p05, 180),
    sample: sample.length >= 4 ? sample : zones.filter((z) => zoneW(z) > 0),
  };
}

/** Prefer narrow zones so wide merged blocks / footers do not break column clustering. */
function zonesForColumnDetection(zones, pageWidth) {
  const { sample } = textLayoutMetrics(zones, pageWidth);
  return sample.length >= 2 ? sample : zones.filter((z) => zoneW(z) > 0);
}

function buildColumnFromZones(colZones) {
  let minX = Infinity;
  let maxX = -Infinity;
  let cxSum = 0;
  for (const z of colZones) {
    const x = zoneX(z);
    const w = zoneW(z);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x + w);
    cxSum += zoneCenterX(z);
  }
  return {
    minX,
    maxX,
    cx: cxSum / colZones.length,
    zones: colZones,
  };
}

function columnVerticalSpan(col) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const z of col.zones) {
    const y = zoneY(z);
    const h = zoneH(z);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y + h);
  }
  return minY === Infinity ? 0 : Math.max(0, maxY - minY);
}

function validateColumnSet(columns, layoutW, totalZones) {
  if (!columns || columns.length < 2 || columns.length > 4) return null;

  const sorted = [...columns].sort((a, b) => a.minX - b.minX);
  const minZonesPerCol = 3;
  const minVerticalSpan = Math.max(80, layoutW * 0.06);
  const minCenterGap = Math.max(layoutW * 0.06, 40);

  let assigned = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    const col = sorted[i];
    if (col.zones.length < minZonesPerCol) return null;
    if (columnVerticalSpan(col) < minVerticalSpan) return null;
    assigned += col.zones.length;
    if (i > 0 && sorted[i].cx - sorted[i - 1].cx < minCenterGap) return null;
  }

  if (assigned < totalZones * 0.6) return null;
  return sorted;
}

/** Group zone centers into 2–4 columns via X-gap clustering (handles wide image-PDF spreads). */
function detectColumnsByPeaks(sample, layoutW) {
  if (!sample || sample.length < 4) return null;

  const items = sample
    .map((z) => ({ z, cx: zoneCenterX(z) }))
    .filter((it) => Number.isFinite(it.cx));
  if (items.length < 4) return null;

  const sorted = [...items].sort((a, b) => a.cx - b.cx);
  const minGap = Math.max(layoutW * 0.035, 45);

  /** @type {Array<Array<{ z: object, cx: number }>>} */
  const runs = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].cx - sorted[i - 1].cx > minGap) {
      runs.push([sorted[i]]);
    } else {
      runs[runs.length - 1].push(sorted[i]);
    }
  }

  if (runs.length < 2) return null;

  // If more than 4 runs, merge the smallest into nearest neighbor until <= 4.
  let merged = runs.map((r) => [...r]);
  while (merged.length > 4) {
    let minIdx = 0;
    for (let i = 1; i < merged.length; i += 1) {
      if (merged[i].length < merged[minIdx].length) minIdx = i;
    }
    const neighbor = minIdx === 0 ? 1 : minIdx - 1;
    merged[neighbor].push(...merged[minIdx]);
    merged.splice(minIdx, 1);
  }

  const centers = merged.map(
    (run) => run.reduce((s, it) => s + it.cx, 0) / run.length
  );

  /** @type {object[][]} */
  const groups = centers.map(() => []);
  for (const it of items) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < centers.length; i += 1) {
      const d = Math.abs(it.cx - centers[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    groups[bestIdx].push(it.z);
  }

  const columns = groups
    .filter((g) => g.length > 0)
    .map((g) => buildColumnFromZones(g));

  return validateColumnSet(columns, layoutW, items.length);
}

/** k=2 fallback for classic two-column catalog pages. */
function detectColumnsByK2(sample, layoutW) {
  if (!sample || sample.length < 4) return null;
  const items = sample
    .map((z) => ({ z, cx: zoneCenterX(z) }))
    .filter((it) => Number.isFinite(it.cx));
  if (items.length < 4) return null;

  const centers = items.map((it) => it.cx);
  let c0 = Math.min(...centers);
  let c1 = Math.max(...centers);
  if (Math.abs(c1 - c0) < Math.max(layoutW * 0.12, 60)) return null;

  for (let iter = 0; iter < 30; iter += 1) {
    const g0 = [];
    const g1 = [];
    for (const it of items) {
      if (Math.abs(it.cx - c0) <= Math.abs(it.cx - c1)) g0.push(it);
      else g1.push(it);
    }
    if (g0.length < 2 || g1.length < 2) return null;
    c0 = g0.reduce((s, it) => s + it.cx, 0) / g0.length;
    c1 = g1.reduce((s, it) => s + it.cx, 0) / g1.length;
  }

  if (Math.abs(c1 - c0) < Math.max(layoutW * 0.12, 60)) return null;

  const left = [];
  const right = [];
  for (const it of items) {
    if (Math.abs(it.cx - c0) <= Math.abs(it.cx - c1)) left.push(it.z);
    else right.push(it.z);
  }

  const columns = [buildColumnFromZones(left), buildColumnFromZones(right)];
  return validateColumnSet(columns, layoutW, items.length);
}

/**
 * Probe raw glyph/item boxes (pre-zone) for multi-column layout.
 */
export function detectMultiColumnFromGlyphItems(items, scaleX, scaleY, pageWidthPx) {
  if (!Array.isArray(items) || items.length < 4 || !(pageWidthPx > 0)) return false;
  const probe = [];
  for (const it of items) {
    const b = it?.bbox;
    if (!Array.isArray(b) || b.length < 4) continue;
    const w = Math.max(1, (b[2] - b[0]) * scaleX);
    const h = Math.max(1, (b[3] - b[1]) * scaleY);
    if (w <= 0 || h <= 0) continue;
    probe.push({ x: b[0] * scaleX, y: b[1] * scaleY, w, h });
  }
  if (probe.length < 4) return false;
  const pw = Math.min(pageWidthPx, contentWidthFromZones(probe) * 1.05);
  const narrow = probe.filter((z) => z.w < pw * 0.2);
  return !!detectColumns(narrow.length >= 4 ? narrow : probe, pw);
}

/**
 * Cluster zones into vertical columns by X position (2–4 columns).
 * @returns {Array<{ minX: number, maxX: number, cx: number, zones: object[] }> | null}
 */
export function detectColumns(zones, pageWidth) {
  const sample = zonesForColumnDetection(zones, pageWidth);
  if (!Array.isArray(sample) || sample.length < 4) return null;

  const { layoutW } = textLayoutMetrics(zones, pageWidth);
  return detectColumnsByPeaks(sample, layoutW) || detectColumnsByK2(sample, layoutW);
}

/** @param {object} z @param {Array<{ cx: number, minX: number, maxX: number }>} columns */
export function columnIndexForZone(z, columns) {
  if (!columns?.length) return 0;
  const cx = zoneCenterX(z);
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < columns.length; i += 1) {
    const colCx = columns[i].cx ?? (columns[i].minX + columns[i].maxX) / 2;
    const d = Math.abs(cx - colCx);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function zonesInSameColumn(a, b, columns) {
  if (!columns || columns.length < 2) return true;
  return columnIndexForZone(a, columns) === columnIndexForZone(b, columns);
}

/** Sort zones for clustering/merging: column-by-column, then Y→X within each column. */
export function sortZonesForColumnMerging(zones, columns, ySlop = 10) {
  if (!columns || columns.length < 2) {
    return [...zones].sort((a, b) => compareZonesYThenX(a, b, ySlop));
  }
  const byCol = columns.map(() => /** @type {object[]} */ ([]));
  for (const z of zones) {
    byCol[columnIndexForZone(z, columns)].push(z);
  }
  const out = [];
  for (const colZones of byCol) {
    out.push(...colZones.sort((a, b) => compareZonesYThenX(a, b, ySlop)));
  }
  return out;
}

/**
 * Split multi-line zones into one zone per line (keeps column boundaries intact).
 */
export function splitZonesByLines(zones) {
  if (!Array.isArray(zones) || zones.length === 0) return zones || [];
  const out = [];
  for (const z of zones) {
    const lines = Array.isArray(z.lines) ? z.lines : [];
    if (lines.length > 1) {
      for (const ln of lines) {
        const text = (ln.text || '').trim();
        if (!text) continue;
        let x = zoneX(z);
        let y = zoneY(z);
        let w = zoneW(z);
        let h = zoneH(z);
        if (Array.isArray(ln.bbox) && ln.bbox.length >= 4) {
          x = Number(ln.bbox[0]);
          y = Number(ln.bbox[1]);
          w = Math.max(1, Number(ln.bbox[2]) - Number(ln.bbox[0]));
          h = Math.max(1, Number(ln.bbox[3]) - Number(ln.bbox[1]));
        } else if (Array.isArray(ln.origin) && ln.origin.length >= 2) {
          x = Number(ln.origin[0]);
          y = Number(ln.origin[1]);
        }
        const lineZone = { ...z, content: text, x, y, w, h, lines: [ln] };
        if (Array.isArray(z.points)) lineZone.points = undefined;
        out.push(lineZone);
      }
    } else {
      out.push(z);
    }
  }
  return out;
}

/**
 * @param {object[]} zones
 * @param {number} [pageWidth]
 * @param {{ ySlop?: number }} [options]
 */
export function assignReadingOrderToZones(zones, pageWidth, options = {}) {
  if (!Array.isArray(zones) || zones.length === 0) return zones || [];

  const ySlop = options.ySlop ?? 10;
  const pw = inferPageWidth(zones, pageWidth);
  const columns = detectColumns(zones, pw);

  let ordered;
  if (columns && columns.length >= 2) {
    const byCol = columns.map(() => /** @type {object[]} */ ([]));
    for (const z of zones) {
      byCol[columnIndexForZone(z, columns)].push(z);
    }
    ordered = [];
    for (const colZones of byCol) {
      ordered.push(...colZones.sort((a, b) => compareZonesYThenX(a, b, ySlop)));
    }
  } else {
    ordered = [...zones].sort((a, b) => compareZonesYThenX(a, b, ySlop));
  }

  return ordered.map((z, i) => ({ ...z, readingOrder: i + 1 }));
}

export default assignReadingOrderToZones;
