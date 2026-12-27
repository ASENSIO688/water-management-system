import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ValveState, WaterZone, ZoneKind } from '../types/water';
import type { ZoneInput } from '../lib/waterService';
import { ZONE_KIND_LABELS, sanitizeCode } from '../lib/validation';

interface ZoneModalProps {
  open: boolean;
  editingZone: WaterZone | null;
  zones: WaterZone[];
  onClose: () => void;
  onSubmit: (input: ZoneInput, editing: WaterZone | null) => Promise<void>;
}

const DEFAULT_FORM: ZoneInput = {
  name: '',
  code: '',
  kind: 'distribution',
  valveState: 'open',
  valveOpenPct: 90,
  capacityLiters: 1000000,
  currentLevelPct: 75,
  flowRateLpm: 1200,
  pressurePsi: 60,
  targetPressurePsi: 60,
  phLevel: 7.2,
  turbidityNtu: 0.3,
  chlorineMgL: 0.9,
  location: '',
  parentZoneId: '',
};

export function ZoneModal({
  open,
  editingZone,
  zones,
  onClose,
  onSubmit,
}: ZoneModalProps) {
  const [form, setForm] = useState<ZoneInput>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingZone) {
      setForm({
        name: editingZone.name,
        code: editingZone.code,
        kind: editingZone.kind,
        valveState: editingZone.valveState,
        valveOpenPct: editingZone.valveOpenPct,
        capacityLiters: editingZone.capacityLiters,
        currentLevelPct: editingZone.currentLevelPct,
        flowRateLpm: editingZone.flowRateLpm,
        pressurePsi: editingZone.pressurePsi,
        targetPressurePsi: editingZone.targetPressurePsi,
        phLevel: editingZone.phLevel,
        turbidityNtu: editingZone.turbidityNtu,
        chlorineMgL: editingZone.chlorineMgL,
        location: editingZone.location,
        parentZoneId: editingZone.parentZoneId,
      });
    } else {
      setForm(DEFAULT_FORM);
    }
  }, [open, editingZone]);

  if (!open) return null;

  const parentCandidates = zones.filter((z) => z.id !== editingZone?.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      setError('Zone name must be at least 2 characters.');
      return;
    }
    const cleanCode = sanitizeCode(form.code);
    if (cleanCode.length < 2) {
      setError('Zone code must be at least 2 letters or digits (e.g. DST-01).');
      return;
    }
    if (form.location.trim().length < 2) {
      setError('Location must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ ...form, code: cleanCode }, editingZone);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save zone.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zone-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="zone-modal-title" className="font-display text-base font-semibold text-slate-900">
            {editingZone ? 'Edit Zone Configuration' : 'Add Distribution Zone'}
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

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Zone Name</label>
              <input
                type="text"
                required
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Eastside Booster Station"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B5CAD]/25 focus:border-[#0B5CAD]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Zone Code</label>
              <input
                type="text"
                required
                maxLength={24}
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g. PMP-04"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B5CAD]/25 focus:border-[#0B5CAD]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Asset Type</label>
              <select
                value={form.kind}
                onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value as ZoneKind }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0B5CAD]/25 focus:border-[#0B5CAD]"
              >
                {(Object.keys(ZONE_KIND_LABELS) as ZoneKind[]).map((k) => (
                  <option key={k} value={k}>
                    {ZONE_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
              <input
                type="text"
                required
                maxLength={140}
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="e.g. Harbor Road Intake"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B5CAD]/25 focus:border-[#0B5CAD]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Upstream Source</label>
              <select
                value={form.parentZoneId}
                onChange={(e) => setForm((f) => ({ ...f, parentZoneId: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0B5CAD]/25 focus:border-[#0B5CAD]"
              >
                <option value="">None (Root source)</option>
                {parentCandidates.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.code} — {z.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Valve State</label>
              <select
                value={form.valveState}
                onChange={(e) => {
                  const next = e.target.value as ValveState;
                  setForm((f) => ({
                    ...f,
                    valveState: next,
                    valveOpenPct: next === 'closed' ? 0 : next === 'open' ? 95 : 55,
                  }));
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
              >
                <option value="open">Open</option>
                <option value="throttled">Throttled</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Valve Open (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.valveOpenPct}
                onChange={(e) => setForm((f) => ({ ...f, valveOpenPct: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Capacity (L)</label>
              <input
                type="number"
                min={1}
                value={form.capacityLiters}
                onChange={(e) => setForm((f) => ({ ...f, capacityLiters: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Storage Level (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.currentLevelPct}
                onChange={(e) => setForm((f) => ({ ...f, currentLevelPct: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Flow Rate (L/min)</label>
              <input
                type="number"
                min={0}
                value={form.flowRateLpm}
                onChange={(e) => setForm((f) => ({ ...f, flowRateLpm: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Pressure (PSI)</label>
              <input
                type="number"
                min={0}
                max={500}
                step={0.5}
                value={form.pressurePsi}
                onChange={(e) => setForm((f) => ({ ...f, pressurePsi: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target PSI</label>
              <input
                type="number"
                min={0}
                max={500}
                step={0.5}
                value={form.targetPressurePsi}
                onChange={(e) => setForm((f) => ({ ...f, targetPressurePsi: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">pH Level</label>
              <input
                type="number"
                min={0}
                max={14}
                step={0.05}
                value={form.phLevel}
                onChange={(e) => setForm((f) => ({ ...f, phLevel: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Turbidity (NTU)</label>
              <input
                type="number"
                min={0}
                max={1000}
                step={0.01}
                value={form.turbidityNtu}
                onChange={(e) => setForm((f) => ({ ...f, turbidityNtu: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Chlorine (mg/L)</label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.05}
                value={form.chlorineMgL}
                onChange={(e) => setForm((f) => ({ ...f, chlorineMgL: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>
          </div>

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
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Saving...' : editingZone ? 'Save Changes' : 'Create Zone'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
