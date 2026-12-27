import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { Download, Trash2 } from 'lucide-react';
import type { MetricType, WaterReading, WaterZone } from '../types/water';
import {
  METRIC_META,
  formatShortTime,
  formatTimestamp,
  makeCsvCell,
} from '../lib/validation';

interface ReadingsViewProps {
  zones: WaterZone[];
  readings: WaterReading[];
  onLogReading: () => void;
  onDeleteReading: (readingId: string) => Promise<void>;
}

export function ReadingsView({
  zones,
  readings,
  onLogReading,
  onDeleteReading,
}: ReadingsViewProps) {
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [metricFilter, setMetricFilter] = useState<'all' | MetricType>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return readings.filter((r) => {
      if (zoneFilter !== 'all' && r.zoneId !== zoneFilter) return false;
      if (metricFilter !== 'all' && r.metricType !== metricFilter) return false;
      return true;
    });
  }, [readings, zoneFilter, metricFilter]);

  const activeChartMetric: MetricType = metricFilter === 'all' ? 'pressure' : metricFilter;
  const chartData = useMemo(() => {
    return [...readings]
      .filter((r) => {
        if (r.metricType !== activeChartMetric) return false;
        if (zoneFilter !== 'all' && r.zoneId !== zoneFilter) return false;
        return true;
      })
      .reverse()
      .map((r, i) => ({
        label: formatShortTime(r.createdAt) || `#${i + 1}`,
        value: r.value,
        zone: r.zoneName,
      }));
  }, [readings, activeChartMetric, zoneFilter]);

  const handleExportCsv = () => {
    const header = ['Timestamp', 'Zone', 'Metric', 'Value', 'Unit', 'Note'].map(makeCsvCell).join(',');
    const rows = filtered.map((r) =>
      [
        formatTimestamp(r.createdAt),
        r.zoneName,
        METRIC_META[r.metricType].label,
        r.value,
        r.unit,
        r.note,
      ]
        .map(makeCsvCell)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'clearflow-readings.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteReading(id);
    } finally {
      setDeletingId(null);
    }
  };

  const meta = METRIC_META[activeChartMetric];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Zones</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.code} — {z.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by metric"
            value={metricFilter}
            onChange={(e) => setMetricFilter(e.target.value as 'all' | MetricType)}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
          >
            <option value="all">All Metrics</option>
            {(Object.keys(METRIC_META) as MetricType[]).map((m) => (
              <option key={m} value={m}>
                {METRIC_META[m].label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Trend Chart */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              {meta.label} Trend ({meta.unit})
            </h2>
            <p className="text-xs text-slate-500">
              Safe operating band: {meta.safeMin}–{meta.safeMax} {meta.unit}
            </p>
          </div>
          {metricFilter === 'all' && (
            <span className="text-xs text-slate-500">
              Showing Pressure by default — pick a metric above to switch chart
            </span>
          )}
        </div>

        {chartData.length < 2 ? (
          <div className="h-[180px] flex items-center justify-center bg-[#F8FAFC] border border-dashed border-slate-200 rounded-md text-xs text-slate-500 px-4 text-center">
            Log at least 2 {meta.label.toLowerCase()} readings to plot a historical trend line.
          </div>
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                />
                <ReferenceLine y={meta.safeMax} stroke="#D97706" strokeDasharray="4 4" />
                <ReferenceLine y={meta.safeMin} stroke="#D97706" strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={`${meta.label} (${meta.unit})`}
                  stroke="#0B5CAD"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#0B5CAD' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Readings Logbook Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600 mb-3">
              {readings.length === 0
                ? 'No meter readings logged yet.'
                : 'No readings match your filters.'}
            </p>
            {zones.length > 0 && readings.length === 0 && (
              <button
                type="button"
                onClick={onLogReading}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] rounded-md cursor-pointer"
              >
                Log First Reading
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Zone</th>
                  <th className="px-4 py-3">Metric</th>
                  <th className="px-4 py-3 text-right">Value</th>
                  <th className="px-4 py-3">Threshold</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3 text-right">Recorded</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => {
                  const m = METRIC_META[r.metricType];
                  const isOut = r.value < m.safeMin || r.value > m.safeMax;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                        {r.zoneName}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{m.label}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {r.value} {r.unit}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            isOut ? 'text-[#B45309]' : 'text-[#15803D]'
                          }`}
                        >
                          {isOut ? 'Out of range' : 'Within band'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 max-w-xs truncate">
                        {r.note || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500 whitespace-nowrap">
                        {formatTimestamp(r.createdAt)}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={deletingId === r.id}
                          onClick={() => handleDelete(r.id)}
                          aria-label="Delete reading"
                          className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
