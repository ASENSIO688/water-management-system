import { useMemo, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type {
  AlertCategory,
  AlertSeverity,
  AlertStatus,
  WaterAlert,
  WaterZone,
} from '../types/water';
import type { AlertInput } from '../lib/waterService';
import { formatTimestamp } from '../lib/validation';
import { AlertSeverityLabel, AlertStatusLabel } from './StatusText';

interface AlertsViewProps {
  zones: WaterZone[];
  alerts: WaterAlert[];
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onCreateAlert: (input: AlertInput) => Promise<void>;
  onUpdateStatus: (alertId: string, status: AlertStatus) => Promise<void>;
  onDeleteAlert: (alertId: string) => Promise<void>;
}

export function AlertsView({
  zones,
  alerts,
  showCreateModal,
  onCloseCreateModal,
  onCreateAlert,
  onUpdateStatus,
  onDeleteAlert,
}: AlertsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | AlertStatus>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create form state
  const [zoneId, setZoneId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<AlertSeverity>('high');
  const [category, setCategory] = useState<AlertCategory>('pressure');
  const [thresholdValue, setThresholdValue] = useState('50-70 PSI');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
      return true;
    });
  }, [alerts, statusFilter, severityFilter]);

  const handleStatus = async (id: string, next: AlertStatus) => {
    setBusyId(id);
    try {
      await onUpdateStatus(id, next);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteAlert(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetZone = zones.find((z) => z.id === zoneId) || zones[0];
    if (!targetZone) {
      setFormError('Create a zone before raising an alert.');
      return;
    }
    if (title.trim().length < 3) {
      setFormError('Alert title must be at least 3 characters.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateAlert({
        zoneId: targetZone.id,
        zoneName: targetZone.name,
        title,
        description,
        severity,
        category,
        thresholdValue,
      });
      setTitle('');
      setDescription('');
      setSeverity('high');
      setCategory('pressure');
      setThresholdValue('');
      onCloseCreateModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create alert.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(['all', 'open', 'acknowledged', 'resolved'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap cursor-pointer ${
                statusFilter === s
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'all' | AlertSeverity)}
          className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Alerts List */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {alerts.length === 0
              ? 'No operational alerts recorded.'
              : 'No alerts match the current filter.'}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((alert) => {
              const isResolved = alert.status === 'resolved';
              const isBusy = busyId === alert.id;
              return (
                <li
                  key={alert.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                      <AlertSeverityLabel severity={alert.severity} />
                      <span aria-hidden="true">·</span>
                      <AlertStatusLabel status={alert.status} />
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{alert.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">{alert.zoneName}</span>
                      {alert.thresholdValue && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{alert.thresholdValue}</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{alert.title}</h3>
                    {alert.description && (
                      <p className="text-sm text-slate-600 mt-1 max-w-3xl">{alert.description}</p>
                    )}
                    <p className="text-xs font-mono text-slate-400 mt-1.5">
                      Logged {formatTimestamp(alert.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {alert.status === 'open' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatus(alert.id, 'acknowledged')}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    )}
                    {!isResolved && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatus(alert.id, 'resolved')}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#15803D] hover:bg-[#166534] rounded-md whitespace-nowrap cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(alert.id)}
                      aria-label={`Delete alert ${alert.title}`}
                      className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Create Alert Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="alert-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 id="alert-modal-title" className="font-display text-base font-semibold text-slate-900">
                Raise Operational Alert
              </h2>
              <button
                type="button"
                onClick={onCloseCreateModal}
                aria-label="Close modal"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Zone</label>
                <select
                  value={zoneId || zones[0]?.id || ''}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Alert Title</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Mainline pressure drop detected"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as AlertCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                  >
                    <option value="pressure">Pressure</option>
                    <option value="leak">Leak</option>
                    <option value="quality">Quality</option>
                    <option value="capacity">Capacity</option>
                    <option value="equipment">Equipment</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Threshold / Limit</label>
                <input
                  type="text"
                  maxLength={64}
                  value={thresholdValue}
                  onChange={(e) => setThresholdValue(e.target.value)}
                  placeholder="e.g. 50-70 PSI"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Observed condition and recommended inspection action"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                />
              </div>

              {formError && (
                <p className="text-sm text-[#B91C1C]" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onCloseCreateModal}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || zones.length === 0}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-60 rounded-md cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Create Alert'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
