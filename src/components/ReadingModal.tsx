import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { MetricType, WaterZone } from '../types/water';
import { METRIC_META } from '../lib/validation';

interface ReadingModalProps {
  open: boolean;
  zones: WaterZone[];
  defaultZoneId?: string | null;
  onClose: () => void;
  onSubmit: (params: {
    zone: WaterZone;
    metricType: MetricType;
    value: number;
    note: string;
    autoFlagAlert: boolean;
  }) => Promise<void>;
}

export function ReadingModal({
  open,
  zones,
  defaultZoneId,
  onClose,
  onSubmit,
}: ReadingModalProps) {
  const [zoneId, setZoneId] = useState('');
  const [metricType, setMetricType] = useState<MetricType>('pressure');
  const [value, setValue] = useState<string>('60');
  const [note, setNote] = useState('');
  const [autoFlagAlert, setAutoFlagAlert] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const initialZone = zones.find((z) => z.id === defaultZoneId) || zones[0];
    if (initialZone) {
      setZoneId(initialZone.id);
      setMetricType('pressure');
      setValue(String(initialZone.pressurePsi));
    }
    setNote('');
    setAutoFlagAlert(true);
  }, [open, defaultZoneId, zones]);

  if (!open) return null;

  const selectedZone = zones.find((z) => z.id === zoneId) || null;
  const meta = METRIC_META[metricType];
  const numericVal = Number(value);
  const outOfRange =
    value !== '' && Number.isFinite(numericVal) && (numericVal < meta.safeMin || numericVal > meta.safeMax);

  const handleMetricChange = (next: MetricType) => {
    setMetricType(next);
    if (selectedZone) {
      setValue(String(selectedZone[METRIC_META[next].zoneField]));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedZone) {
      setError('Select a zone before logging a reading.');
      return;
    }
    if (!Number.isFinite(numericVal) || numericVal < meta.min || numericVal > meta.max) {
      setError(`Value must be between ${meta.min} and ${meta.max} ${meta.unit}.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        zone: selectedZone,
        metricType,
        value: numericVal,
        note,
        autoFlagAlert,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save reading.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reading-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="reading-modal-title" className="font-display text-base font-semibold text-slate-900">
            Log Meter Reading
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Zone</label>
            <select
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.code} — {z.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Metric</label>
            <select
              value={metricType}
              onChange={(e) => handleMetricChange(e.target.value as MetricType)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
            >
              {(Object.keys(METRIC_META) as MetricType[]).map((m) => (
                <option key={m} value={m}>
                  {METRIC_META[m].label} ({METRIC_META[m].unit})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-xs font-medium text-slate-700">
                Measured Value ({meta.unit})
              </label>
              <span className="text-[11px] font-mono text-slate-500">
                Safe band {meta.safeMin}–{meta.safeMax}
              </span>
            </div>
            <input
              type="number"
              required
              min={meta.min}
              max={meta.max}
              step={meta.step}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B5CAD]/25 focus:border-[#0B5CAD]"
            />
            {outOfRange && (
              <p className="text-xs text-[#B45309] mt-1.5">
                Outside safe range ({meta.safeMin}–{meta.safeMax} {meta.unit}).
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Operator Note</label>
            <input
              type="text"
              maxLength={280}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional observation or meter ID"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoFlagAlert}
              onChange={(e) => setAutoFlagAlert(e.target.checked)}
              className="accent-[#0B5CAD] rounded"
            />
            Automatically raise an alert if reading breaches safe range
          </label>

          {error && (
            <p className="text-sm text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || zones.length === 0}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Logging...' : 'Save Reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
