export function jobIdOf(job) {
  return job?.id ?? job?.jobId;
}

export function jobCreatedAtMs(job) {
  const raw = jobCreatedAtFromId(job) ?? job?.createdAt;
  if (!raw) return NaN;
  const t = new Date(raw).getTime();
  return Number.isFinite(t) ? t : NaN;
}

/** FXL job ids are Date.now() at pipeline start. */
export function jobCreatedAtFromId(job) {
  const id = job?.id ?? job?.jobId;
  if (id == null || id === '') return null;
  const n = Number(id);
  if (!Number.isFinite(n) || n < 1e11) return null;
  const d = new Date(n);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

export function jobCompletedAtMs(job) {
  const raw = job?.completedAt ?? job?.updatedAt;
  if (!raw) return NaN;
  const t = new Date(raw).getTime();
  return Number.isFinite(t) ? t : NaN;
}

export function jobDurationMs(job) {
  const start = jobCreatedAtMs(job);
  const end = jobCompletedAtMs(job);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.max(0, end - start);
}

export function durationSeconds(job) {
  const ms = jobDurationMs(job);
  if (ms == null) return null;
  const sec = ms / 1000;
  if (sec < 1) return '<1s';
  if (sec < 10) return `${sec.toFixed(1)}s`;
  if (sec < 120) return `${Math.round(sec)}s`;
  return `${(sec / 60).toFixed(1)}m`;
}

export function formatJobStep(step) {
  if (!step) return null;
  return String(step)
    .replace(/STEP_\d+_/i, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function hasDisplayValue(value) {
  if (value == null) return false;
  const s = String(value).trim();
  return s !== '' && s !== '—';
}

/** Human-readable job status for UI labels. */
export function formatJobStatusLabel(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'COMPLETED') return 'Completed';
  if (s === 'FAILED') return 'Failed';
  if (s === 'CANCELLED') return 'Cancelled';
  if (s === 'PENDING') return 'Queued';
  if (s === 'IN_PROGRESS' || s === 'PROCESSING') return 'Processing';
  if (!s) return null;
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Prefer original upload name over storage filename. */
export function jobDisplayFileName(job, fallback = '—') {
  if (!job) return fallback;
  const name =
    job.originalFileName ||
    job.pdfDocument?.originalName ||
    job.pdfDocument?.originalFileName ||
    job.pdfFilename ||
    job.fileName ||
    job.filename ||
    null;
  return hasDisplayValue(name) ? String(name) : fallback;
}

const PRESERVE_WHEN_INCOMING_EMPTY = new Set([
  'pdfFilename',
  'originalFileName',
  'organizationName',
  'organizationId',
  'userEmail',
  'userName',
  'createdByName',
  'totalPages',
  'jobType',
]);

/**
 * Merge job records from list click, live list cache, and detail API without
 * letting sparse detail payloads wipe richer list fields (null pdfFilename, etc.).
 */
export function mergeConversionJobLayers(...layers) {
  const result = {};
  for (const layer of layers) {
    if (!layer || typeof layer !== 'object') continue;
    for (const [key, value] of Object.entries(layer)) {
      const incomingEmpty = value === null || value === undefined || value === '';
      if (
        incomingEmpty &&
        PRESERVE_WHEN_INCOMING_EMPTY.has(key) &&
        hasDisplayValue(result[key])
      ) {
        continue;
      }
      if (!incomingEmpty || !(key in result)) {
        result[key] = value;
      }
    }
  }
  return Object.keys(result).length ? result : null;
}

/** Prefer status/progress from whichever source has the latest updatedAt. */
export function applyFresherProgressFields(target, a, b) {
  if (!target || !a || !b) return target;
  const aTs = Date.parse(a.updatedAt) || 0;
  const bTs = Date.parse(b.updatedAt) || 0;
  const fresher = aTs >= bTs ? a : b;
  target.status = fresher.status ?? target.status;
  target.progressPercentage = fresher.progressPercentage ?? target.progressPercentage;
  target.currentStep = fresher.currentStep ?? target.currentStep;
  target.completedAt = fresher.completedAt ?? target.completedAt;
  target.errorMessage = fresher.errorMessage ?? target.errorMessage;
  target.updatedAt = fresher.updatedAt ?? target.updatedAt;
  return target;
}
