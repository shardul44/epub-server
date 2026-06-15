/**
 * FxlEditorJobWorkspace — editor view at /conversions/fxl-editor/:jobId
 *
 * Dispatches to the correct in-module editor for the job type:
 *   FXL    → KitabooZoningStudio
 *   Reflow → EpubImageEditorPage
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { AlertCircle, Loader2 } from 'lucide-react';
import KitabooZoningStudio from './KitabooZoningStudio';
import EpubImageEditorPage from './EpubImageEditorPage';
import { conversionService } from '../services/conversionService';
import { isFixedLayout } from '../hooks/useWorkflowNavigation';
import {
  selectWorkflowConversionType,
  selectWorkflowJobId,
} from '../features/conversionWorkflow/conversionWorkflowSlice';

const ic = { strokeWidth: 2, 'aria-hidden': true };

export default function FxlEditorJobWorkspace() {
  const { jobId } = useParams();
  const workflowJobId = useSelector(selectWorkflowJobId);
  const workflowType = useSelector(selectWorkflowConversionType);

  const [resolvedType, setResolvedType] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!jobId) return;

    if (
      workflowJobId != null &&
      String(workflowJobId) === String(jobId) &&
      workflowType
    ) {
      setResolvedType(workflowType);
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError('');
        const job = await conversionService.getConversionJob(parseInt(jobId, 10));
        if (cancelled) return;

        if (!job) {
          setError('Conversion job not found. It may have been deleted.');
          return;
        }

        setResolvedType(isFixedLayout(job) ? 'FXL' : 'REFLOW');
      } catch (err) {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || 'Failed to load job.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [jobId, workflowJobId, workflowType]);

  if (loading) {
    return (
      <div style={{ padding: '2em', textAlign: 'center', color: '#374151' }}>
        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <Loader2 size={36} strokeWidth={2.25} className="eiep-icon-spin" aria-hidden />
          <p style={{ margin: 0 }}>Loading editor…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '2em', maxWidth: 560, margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: 8,
            padding: '14px 16px',
            color: '#b91c1c',
            lineHeight: 1.55,
          }}
        >
          <AlertCircle size={20} {...ic} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  if (resolvedType === 'FXL') {
    return <KitabooZoningStudio />;
  }

  return <EpubImageEditorPage />;
}
