import { useMemo, useState } from 'react';
import { Search, Pencil, Trash2 } from 'lucide-react';
import type { WaterZone, ZoneKind, ZoneStatus } from '../types/water';
import { ZONE_KIND_LABELS, formatLiters } from '../lib/validation';
import { ZoneStatusLabel } from './StatusText';

interface ZonesViewProps {
  zones: WaterZone[];
  onAddZone: () => void;
  onEditZone: (zone: WaterZone) => void;
  onDeleteZone: (zone: WaterZone) => Promise<void>;
  onSaveValve: (zone: WaterZone, valveOpenPct: number) => Promise<void>;
  onQuickLog: (zone: WaterZone) => void;
}

export function ZonesView({
  zones,
  onAddZone,
  onEditZone,
  onDeleteZone,
  onSaveValve,
  onQuickLog,
}: ZonesViewProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ZoneKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ZoneStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return zones.filter((z) => {
      if (kindFilter !== 'all' && z.kind !== kindFilter) return false;
      if (statusFilter !== 'all' && z.status !== statusFilter) return false;
      if (!q) return true;
      return (
        z.name.toLowerCase().includes(q) ||
        z.code.toLowerCase().includes(q) ||
        z.location.toLowerCase().includes(q)
      );
    });
  }, [zones, search, kindFilter, statusFilter]);

  const handleToggleValve = async (zone: WaterZone) => {
    setBusyId(zone.id);
    try {
      const nextPct = zone.valveState === 'closed' ? 90 : 0;
      await onSaveValve(zone, nextPct);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (zone: WaterZone) => {
    setBusyId(zone.id);
    try {
      await onDeleteZone(zone);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search zones, codes, or locations..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B5CAD]/25 focus:border-[#0B5CAD]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by asset type"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'all' | ZoneKind)}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Types</option>
            {(Object.keys(ZONE_KIND_LABELS) as ZoneKind[]).map((k) => (
              <option key={k} value={k}>
                {ZONE_KIND_LABELS[k]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ZoneStatus)}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Statuses</option>
            <option value="nominal">Nominal</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
            <option value="offline">Offline</option>
          </select>
        </div>
      </div>

      {/* Zones Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600 mb-3">
              {zones.length === 0
                ? 'No zones configured yet.'
                : 'No zones match the current filters.'}
            </p>
            {zones.length === 0 && (
              <button
                type="button"
                onClick={onAddZone}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] rounded-md cursor-pointer"
              >
                Add First Zone
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Zone</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Valve</th>
                  <th className="px-4 py-3 text-right">Level</th>
                  <th className="px-4 py-3 text-right">Flow</th>
                  <th className="px-4 py-3 text-right">Pressure</th>
                  <th className="px-4 py-3 text-right">pH / NTU</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((zone) => {
                  const isBusy = busyId === zone.id;
                  const confirming = confirmDeleteId === zone.id;
                  return (
                    <tr key={zone.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 whitespace-nowrap">{zone.name}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono">{zone.code}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[180px]">{zone.location}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {ZONE_KIND_LABELS[zone.kind]}
                      </td>
                      <td className="px-4 py-3">
                        <ZoneStatusLabel status={zone.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-mono tabular-nums text-xs text-slate-900">
                          {zone.valveOpenPct}%
                        </span>
                        <span className="text-xs text-slate-400 ml-1 capitalize">
                          ({zone.valveState})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className="font-mono tabular-nums text-slate-900">
                          {zone.currentLevelPct}%
                        </span>
                        <div className="text-[11px] font-mono text-slate-400">
                          {formatLiters(zone.capacityLiters)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {zone.flowRateLpm.toLocaleString()} L/m
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {zone.pressurePsi} PSI
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {zone.phLevel.toFixed(1)} · {zone.turbidityNtu.toFixed(2)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDelete(zone)}
                              disabled={isBusy}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleValve(zone)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                            >
                              {zone.valveState === 'closed' ? 'Open Valve' : 'Close Valve'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickLog(zone)}
                              className="px-2.5 py-1 text-xs font-medium text-[#0B5CAD] hover:underline cursor-pointer"
                            >
                              Log
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditZone(zone)}
                              aria-label={`Edit ${zone.name}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(zone.id)}
                              aria-label={`Delete ${zone.name}`}
                              className="p-1.5 text-slate-500 hover:text-[#DC2626] rounded hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
