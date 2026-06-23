import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  BookOpen,
  Building2,
  Check,
  FileCheck,
  FileText,
  LayoutList,
  Lock,
  Menu,
  Plus,
  Settings,
  Sparkles,
  Star,
  Trash2,
  Waves,
} from 'lucide-react';
import ConfirmModal from '../../components/Loadingmodal';
import { adminService } from '../../services/adminService';
import './AdminPlans.css';

const CONVERSION_TYPES = [
  { id: 'reflowable', label: 'Reflowable', subtitle: 'Adaptive layout', category: 'Reflowable' },
  { id: 'fxl', label: 'FXL', subtitle: 'Fixed layout', category: 'Hi-fi FXL' },
  { id: 'general', label: 'General', subtitle: 'Cross-cutting tools', category: 'Tools' },
];

const FEATURE_TAXONOMY = [
  {
    id: 'reflowable_pdf_to_epub',
    label: 'Reflowable PDF to EPUB',
    hint: 'Convert adaptive-layout PDFs.',
    category: 'Reflowable',
    keys: ['reflowable.pdf_to_epub', 'conversion.basic'],
  },
  {
    id: 'reflowable_audio_sync',
    label: 'Reflowable Audio Sync',
    hint: 'Studio sync for reflowable books.',
    category: 'Reflowable',
    keys: ['reflowable.audio_sync', 'sync_studio'],
  },
  {
    id: 'reflowable_epub_audio_sync',
    label: 'Reflowable EPUB to Audio',
    hint: 'Generate narration from reflowable EPUB.',
    category: 'Reflowable',
    keys: ['reflowable_epub.audio_sync'],
  },
  {
    id: 'hifi_fxl_pdf_to_epub',
    label: 'FXL PDF to EPUB',
    hint: 'Convert fixed-layout PDFs.',
    category: 'Hi-fi FXL',
    keys: ['hifi_fxl.pdf_to_epub', 'kitaboo.import'],
  },
  {
    id: 'hifi_fxl_audio_sync',
    label: 'FXL Audio Sync',
    hint: 'Studio sync for fixed-layout books.',
    category: 'Hi-fi FXL',
    keys: ['hifi_fxl.audio_sync'],
  },
  {
    id: 'hifi_fxl_epub_audio_sync',
    label: 'FXL EPUB to Audio',
    hint: 'Generate narration from FXL EPUB.',
    category: 'Hi-fi FXL',
    keys: ['hifi_fxl_epub.audio_sync'],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    hint: 'Remediation and accessibility tooling.',
    category: 'Tools',
    keys: ['accessibility', 'accessibility_tools'],
  },
  {
    id: 'epub_checker',
    label: 'EPUB Checker',
    hint: 'Validate EPUB packages.',
    category: 'Tools',
    keys: ['epub_checker', 'epub_tools'],
  },
  {
    id: 'interactive_books',
    label: 'Interactive Books',
    hint: 'Build and edit interactive content.',
    category: 'Tools',
    keys: ['interactive_books', 'interactive.content'],
  },
];

const FEATURE_BY_KEY = FEATURE_TAXONOMY.reduce((acc, item) => {
  item.keys.forEach((k) => {
    acc.set(k, item);
  });
  return acc;
}, new Map());

const FEATURE_BY_ID = new Map(FEATURE_TAXONOMY.map((item) => [item.id, item]));

/** Group plan rows by taxonomy bucket (one chip per capability, multiple DB keys possible). */
function collectPlanFeaturesByBucket(planFeatures) {
  const byBucket = new Map();
  (planFeatures || []).forEach((f) => {
    const bucket = toFeatureBucket(f.featureKey);
    if (!bucket) return;
    if (!byBucket.has(bucket.id)) {
      byBucket.set(bucket.id, { bucket, features: [] });
    }
    byBucket.get(bucket.id).features.push(f);
  });
  return [...byBucket.values()];
}

function toFeatureBucket(featureKey) {
  return FEATURE_BY_KEY.get(featureKey) || null;
}

function featureLabel(featureKey, descriptionByKey) {
  const bucket = toFeatureBucket(featureKey);
  if (bucket) return bucket.label;
  const desc = descriptionByKey.get(featureKey);
  if (desc != null && String(desc).trim() !== '') return String(desc).trim();
  return featureKey;
}

function catalogKeyForBucket(bucket, catalogList) {
  for (const key of bucket.keys) {
    const found = catalogList.find((c) => c.featureKey === key);
    if (found) return found.featureKey;
  }
  return bucket.keys[0];
}

function isBucketInCatalog(bucket, catalogList) {
  return bucket.keys.some((key) => catalogList.some((c) => c.featureKey === key));
}

const FEATURE_ICONS = {
  accessibility: Accessibility,
  epub_checker: FileCheck,
  interactive_books: BookOpen,
  reflowable_pdf_to_epub: FileText,
  reflowable_audio_sync: Waves,
  reflowable_epub_audio_sync: Waves,
  hifi_fxl_pdf_to_epub: Sparkles,
  hifi_fxl_audio_sync: Waves,
  hifi_fxl_epub_audio_sync: Waves,
};

function FeatureIcon({ bucketId, size = 20 }) {
  const Icon = FEATURE_ICONS[bucketId] || FileText;
  return <Icon size={size} strokeWidth={2} aria-hidden />;
}

function planBadgeMeta(count, catalogLen, isSelected) {
  const n = Number(count) || 0;
  const c = Number(catalogLen) || 0;
  if (c > 0 && n >= c) {
    return { text: 'All', className: 'apl-plan-badge apl-plan-badge--all' };
  }
  const text = `${n} feature${n === 1 ? '' : 's'}`;
  if (c >= 3 && n > 0 && n <= 2) {
    return { text, className: 'apl-plan-badge apl-plan-badge--warn' };
  }
  if (isSelected) {
    return { text, className: 'apl-plan-badge apl-plan-badge--selected' };
  }
  return { text, className: 'apl-plan-badge apl-plan-badge--muted' };
}

function planListIcon(count, catalogLen, isSelected, planName) {
  const n = Number(count) || 0;
  const c = Number(catalogLen) || 0;
  const name = (planName || '').toLowerCase();
  if (name.includes('full') || (c > 0 && n >= c)) return Lock;
  if (isSelected) return Star;
  if (n === 0) return Settings;
  return Star;
}

function PlansHeaderArt() {
  return (
    <svg className="apl-head-art" viewBox="0 0 120 100" fill="none" aria-hidden>
      <rect x="28" y="12" width="64" height="76" rx="10" fill="#EFF6FF" stroke="#BFDBFE" strokeWidth="2" />
      <path d="M40 32h40M40 44h32M40 56h36M40 68h24" stroke="#93C5FD" strokeWidth="3" strokeLinecap="round" />
      <circle cx="88" cy="24" r="10" fill="#DBEAFE" stroke="#60A5FA" strokeWidth="2" />
      <path d="M84 24l3 3 6-7" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M14 70l6-14 6 8 8-18 8 24"
        stroke="#60A5FA"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
      <circle cx="18" cy="28" r="4" fill="#FCD34D" />
      <circle cx="102" cy="72" r="5" fill="#BFDBFE" />
    </svg>
  );
}

export default function AdminPlans() {
  const [plans, setPlans] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [featureCounts, setFeatureCounts] = useState({});
  const [error, setError] = useState('');
  const [initialLoad, setInitialLoad] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [togglingBucketId, setTogglingBucketId] = useState(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [detail, setDetail] = useState(null);

  const [selectedTypeId, setSelectedTypeId] = useState('reflowable');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingPlanId, setDeletingPlanId] = useState(null);

  const firstBoot = useRef(true);
  const createFormRef = useRef(null);
  const nameInputRef = useRef(null);

  const fetchCountsForPlans = useCallback(async (planList) => {
    if (!planList.length) {
      setFeatureCounts({});
      return;
    }
    const results = await Promise.all(
      planList.map(async (p) => {
        try {
          const d = await adminService.getPlan(p.id);
          return [p.id, (d?.features || []).length];
        } catch {
          return [p.id, 0];
        }
      }),
    );
    setFeatureCounts(Object.fromEntries(results));
  }, []);

  const loadCatalog = useCallback(async () => {
    const f = await adminService.getFeatures();
    setCatalog(Array.isArray(f) ? f : []);
  }, []);

  const openPlan = useCallback(async (id) => {
    setError('');
    setSelectedPlanId(id);
    try {
      const d = await adminService.getPlan(id);
      setDetail(d);
      setFeatureCounts((prev) => ({
        ...prev,
        [id]: (d?.features || []).length,
      }));
    } catch (e) {
      setError(e.response?.data?.error || e.message);
      setDetail(null);
    }
  }, []);

  const loadPlans = useCallback(async () => {
    setError('');
    const pls = await adminService.getPlans();
    const list = Array.isArray(pls) ? pls : [];
    setPlans(list);
    await fetchCountsForPlans(list);
    return list;
  }, [fetchCountsForPlans]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setError('');
      try {
        await loadPlans();
        if (!cancelled) await loadCatalog();
      } catch (e) {
        if (!cancelled) setError(e.response?.data?.error || e.message);
      } finally {
        if (!cancelled && firstBoot.current) {
          firstBoot.current = false;
          setInitialLoad(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadPlans, loadCatalog]);

  useEffect(() => {
    if (initialLoad) return;
    if (selectedPlanId != null && !plans.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(null);
      setDetail(null);
    }
    if (!selectedPlanId && plans.length) {
      void openPlan(plans[0].id);
    }
  }, [initialLoad, plans, selectedPlanId, openPlan]);

  useEffect(() => {
    setSelectedTypeId('reflowable');
  }, [selectedPlanId]);

  const createPlan = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminService.createPlan({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      setName('');
      setDescription('');
      const list = await loadPlans();
      if (list.length) {
        const newest = list[list.length - 1];
        await openPlan(newest.id);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const addFeatureToPlan = async (featureKey) => {
    if (!selectedPlanId) return;
    const bucket = toFeatureBucket(featureKey);
    setTogglingBucketId(bucket?.id ?? featureKey);
    setError('');
    try {
      await adminService.setPlanFeature(selectedPlanId, featureKey, {});
      await openPlan(selectedPlanId);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setTogglingBucketId(null);
    }
  };

  /** Remove every catalog alias for this capability bucket (fixes multi-click when plan has duplicate keys). */
  const removeFeatureBucket = async (bucketId) => {
    if (!selectedPlanId) return;
    const bucket = FEATURE_BY_ID.get(bucketId);
    if (!bucket) return;

    const keysOnPlan = (detail?.features || [])
      .map((f) => f.featureKey)
      .filter((key) => bucket.keys.includes(key));
    if (!keysOnPlan.length) return;

    setTogglingBucketId(bucketId);
    setError('');
    try {
      await Promise.all(
        keysOnPlan.map((key) => adminService.removePlanFeature(selectedPlanId, key)),
      );
      await openPlan(selectedPlanId);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setTogglingBucketId(null);
    }
  };

  const focusCreatePlan = () => {
    createFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    nameInputRef.current?.focus();
  };

  const requestDeletePlan = (plan) => {
    setError('');
    setDeleteTarget(plan);
  };

  const confirmDeletePlan = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setError('');
    setDeletingPlanId(id);
    try {
      await adminService.deletePlan(id);
      setDeleteTarget(null);
      if (selectedPlanId === id) {
        setSelectedPlanId(null);
        setDetail(null);
      }
      const list = await loadPlans();
      if (list.length) {
        await openPlan(list[0].id);
      }
    } catch (e) {
      setError(e.response?.data?.error || e.message);
      setDeleteTarget(null);
    } finally {
      setDeletingPlanId(null);
    }
  };

  const descriptionByKey = useMemo(() => {
    const map = new Map();
    catalog.forEach((c) => {
      if (c?.featureKey) map.set(c.featureKey, c.description ?? '');
    });
    return map;
  }, [catalog]);

  const onPlanBuckets = useMemo(() => {
    return collectPlanFeaturesByBucket(detail?.features).sort((a, b) =>
      featureLabel(a.features[0].featureKey, descriptionByKey).localeCompare(
        featureLabel(b.features[0].featureKey, descriptionByKey),
      ),
    );
  }, [detail?.features, descriptionByKey]);

  const keysOnPlan = useMemo(
    () => new Set(onPlanBuckets.map((g) => g.bucket.id)),
    [onPlanBuckets],
  );

  const selectedType = CONVERSION_TYPES.find((t) => t.id === selectedTypeId) ?? CONVERSION_TYPES[0];

  const typeFeatures = useMemo(() => {
    return FEATURE_TAXONOMY.filter(
      (item) => item.category === selectedType.category && isBucketInCatalog(item, catalog),
    ).sort((a, b) => a.label.localeCompare(b.label));
  }, [selectedType.category, catalog]);

  const toggleFeatureBucket = (bucket, isOn) => {
    if (isOn) {
      void removeFeatureBucket(bucket.id);
    } else {
      void addFeatureToPlan(catalogKeyForBucket(bucket, catalog));
    }
  };

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const catalogLen = catalog.length;

  if (initialLoad) {
    return (
      <div className="apl-root">
        <div className="apl-inner apl-loading">
          <div className="apl-spinner" aria-hidden />
          Loading plans…
        </div>
      </div>
    );
  }

  return (
    <div className="apl-root">
      <div className="apl-inner">
        <header className="apl-head">
          <div className="apl-head-text">
            <h1 className="apl-title">Plans & Features</h1>
            <p className="apl-sub">Define plans and attach capability keys from the catalog.</p>
          </div>
          <PlansHeaderArt />
        </header>

        {error && <div className="apl-alert">{error}</div>}

        <div className="apl-layout">
          <div className="apl-col apl-col--left">
            <section className="apl-card" aria-labelledby="apl-new-title" ref={createFormRef}>
              <div className="apl-card-head">
                <h2 id="apl-new-title" className="apl-card-title">
                  Create New Plan
                </h2>
                <span className="apl-card-icon apl-card-icon--accent" aria-hidden>
                  <Plus size={16} strokeWidth={2.5} />
                </span>
              </div>
              <form onSubmit={createPlan}>
                <div className="apl-field">
                  <label className="apl-label" htmlFor="apl-plan-name">
                    Plan name
                  </label>
                  <div className="apl-input-wrap">
                    <input
                      id="apl-plan-name"
                      ref={nameInputRef}
                      className="apl-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Enterprise"
                      required
                      autoComplete="off"
                    />
                    <Building2 className="apl-input-icon" size={18} aria-hidden />
                  </div>
                </div>
                <div className="apl-field">
                  <label className="apl-label" htmlFor="apl-plan-desc">
                    Description
                  </label>
                  <div className="apl-input-wrap apl-input-wrap--textarea">
                    <textarea
                      id="apl-plan-desc"
                      className="apl-input apl-textarea"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Short description"
                      rows={3}
                    />
                    <LayoutList className="apl-input-icon apl-input-icon--textarea" size={18} aria-hidden />
                  </div>
                </div>
                <button type="submit" className="apl-btn-create" disabled={submitting}>
                  <Plus size={18} strokeWidth={2.5} aria-hidden />
                  Create Plan
                </button>
              </form>
            </section>

            <section className="apl-card" aria-labelledby="apl-list-title">
              <div className="apl-card-head">
                <span className="apl-card-icon apl-card-icon--muted" aria-hidden>
                  <Menu size={16} strokeWidth={2} />
                </span>
                <h2 id="apl-list-title" className="apl-card-title apl-card-title--inline">
                  All Plans
                </h2>
              </div>
              <div className="apl-plan-list" role="list">
                {plans.map((p) => {
                  const cnt = featureCounts[p.id] ?? 0;
                  const isSel = p.id === selectedPlanId;
                  const { text, className } = planBadgeMeta(cnt, catalogLen, isSel);
                  const PlanIcon = planListIcon(cnt, catalogLen, isSel, p.name);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="listitem"
                      className={`apl-plan-item${isSel ? ' apl-plan-item--selected' : ''}`}
                      onClick={() => void openPlan(p.id)}
                    >
                      <span className={`apl-plan-icon${isSel ? ' apl-plan-icon--selected' : ''}`}>
                        <PlanIcon size={18} strokeWidth={2} aria-hidden />
                      </span>
                      <span className="apl-plan-name">{p.name}</span>
                      <span className={className}>{text}</span>
                    </button>
                  );
                })}
              </div>
              {!plans.length && <p className="apl-empty apl-empty--list">No plans yet. Create one above.</p>}
              <button type="button" className="apl-btn-outline" onClick={focusCreatePlan}>
                <Plus size={16} strokeWidth={2.5} aria-hidden />
                Add Plan
              </button>
            </section>
          </div>

          <div className="apl-col apl-col--right">
            <section className="apl-card apl-card--features" aria-labelledby="apl-features-title">
              {selectedPlanId && selectedPlan ? (
                <>
                  <div className="apl-features-top">
                    <div className="apl-features-intro">
                      <span className="apl-features-avatar" aria-hidden>
                        <Star size={22} strokeWidth={2} />
                      </span>
                      <div className="apl-features-head">
                        <h2 id="apl-features-title" className="apl-features-title">
                          {selectedPlan.name}
                        </h2>
                        <p className="apl-features-hint">Pick a type, then toggle features.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="apl-btn-delete-plan"
                      disabled={deletingPlanId === selectedPlan.id}
                      onClick={() => requestDeletePlan(selectedPlan)}
                    >
                      <Trash2 size={16} strokeWidth={2} aria-hidden />
                      Delete plan
                    </button>
                  </div>

                  <div className="apl-features-step">
                    <div className="apl-step-head">
                      <span className="apl-step-num" aria-hidden>
                        1
                      </span>
                      <span className="apl-step-label">Choose conversion type</span>
                    </div>
                    <div className="apl-type-grid" role="tablist" aria-label="Conversion type">
                      {CONVERSION_TYPES.map((type) => {
                        const isActive = type.id === selectedTypeId;
                        return (
                          <button
                            key={type.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            className={`apl-type-tile${isActive ? ' apl-type-tile--selected' : ''}`}
                            onClick={() => setSelectedTypeId(type.id)}
                          >
                            <span className="apl-type-tile-title">{type.label}</span>
                            <span className="apl-type-tile-sub">{type.subtitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="apl-features-step apl-features-step--toggles">
                    <div className="apl-step-head">
                      <span className="apl-step-num" aria-hidden>
                        2
                      </span>
                      <span className="apl-step-label">
                        Toggle features — {selectedType.label}
                      </span>
                    </div>
                    {typeFeatures.length > 0 ? (
                      <ul className="apl-feature-list">
                        {typeFeatures.map((bucket) => {
                          const isOn = keysOnPlan.has(bucket.id);
                          const isBusy = togglingBucketId === bucket.id;
                          return (
                            <li key={bucket.id} className="apl-feature-list-item">
                              <button
                                type="button"
                                className={`apl-feature-card${isOn ? ' apl-feature-card--on' : ''}`}
                                disabled={isBusy}
                                aria-pressed={isOn}
                                aria-label={`${isOn ? 'Remove' : 'Add'} ${bucket.label}`}
                                onClick={() => toggleFeatureBucket(bucket, isOn)}
                              >
                                <span className="apl-feature-card-icon" aria-hidden>
                                  <FeatureIcon bucketId={bucket.id} />
                                </span>
                                <span className="apl-feature-card-text">
                                  <span className="apl-feature-card-title">{bucket.label}</span>
                                  <span className="apl-feature-card-hint">{bucket.hint}</span>
                                </span>
                                {isOn && (
                                  <span className="apl-feature-card-check" aria-hidden>
                                    <Check size={12} strokeWidth={3} />
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="apl-empty">
                        {catalogLen
                          ? `No ${selectedType.label.toLowerCase()} features in the catalog yet.`
                          : 'No keys in the feature catalog yet.'}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className="apl-placeholder" id="apl-features-title">
                  Select a plan from the list, or create a new plan.
                </div>
              )}
            </section>
          </div>
        </div>

        <ConfirmModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => !deletingPlanId && setDeleteTarget(null)}
          onConfirm={confirmDeletePlan}
          title="Delete plan"
          subtitle="This action cannot be undone."
          message={
            deleteTarget
              ? `Permanently delete "${deleteTarget.name}"? All features assigned to this plan will be removed.`
              : ''
          }
          confirmLabel="Delete plan"
          variant="danger"
          loading={Boolean(deletingPlanId)}
        />
      </div>
    </div>
  );
}
