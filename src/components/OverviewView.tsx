import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ArrowRight, Droplets } from 'lucide-react';
import type {
  MaintenanceTask,
  NavSection,
  WaterAlert,
  WaterReading,
  WaterZone,
} from '../types/water';
import { formatLiters, formatTimestamp } from '../lib/validation';
import { NetworkSchematic } from './NetworkSchematic';
import { AlertSeverityLabel, AlertStatusLabel } from './StatusText';

interface OverviewViewProps {
  zones: WaterZone[];
  readings: WaterReading[];
  alerts: WaterAlert[];
  tasks: MaintenanceTask[];
  seeding: boolean;
  onSeedSample: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onSaveValve: (zone: WaterZone, valveOpenPct: number) => Promise<void>;
  onQuickLog: (zone: WaterZone) => void;
  onEditZone: (zone: WaterZone) => void;
  onAddZone: () => void;
}

const VALVE_STATION_IMG = '/src/assets/images/hydraulic_valve_station_1798353063559.jpg';

export function OverviewView({
  zones,
  readings,
  alerts,
  tasks,
  seeding,
  onSeedSample,
  onNavigate,
  onSaveValve,
  onQuickLog,
  onEditZone,
  onAddZone,
}: OverviewViewProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const metrics = useMemo(() => {
    const totalFlow = zones.reduce((acc, z) => acc + z.flowRateLpm, 0);
    const totalCapacity = zones.reduce((acc, z) => acc + z.capacityLiters, 0);
    const currentVolume = zones.reduce(
      (acc, z) => acc + z.capacityLiters * (z.currentLevelPct / 100),
      0
    );
    const avgLevel = totalCapacity > 0 ? Math.round((currentVolume / totalCapacity) * 100) : 0;
    const avgPressure =
      zones.length > 0
        ? (zones.reduce((acc, z) => acc + z.pressurePsi, 0) / zones.length).toFixed(1)
        : '0.0';
    const openAlerts = alerts.filter((a) => a.status !== 'resolved').length;
    const activeTasks = tasks.filter(
      (t) => t.status === 'scheduled' || t.status === 'in_progress'
    ).length;

    return {
      totalFlow,
      totalCapacity,
      currentVolume,
      avgLevel,
      avgPressure,
      openAlerts,
      activeTasks,
    };
  }, [zones, alerts, tasks]);

  const zoneChartData = useMemo(
    () =>
      zones.slice(0, 8).map((z) => ({
        name: z.code,
        flow: z.flowRateLpm,
        pressure: z.pressurePsi,
        level: z.currentLevelPct,
      })),
    [zones]
  );

  const recentOpenAlerts = useMemo(
    () => alerts.filter((a) => a.status !== 'resolved').slice(0, 4),
    [alerts]
  );

  const recentReadings = useMemo(() => readings.slice(0, 5), [readings]);

  if (zones.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-8 lg:p-12 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#0B5CAD] mb-2">Initial Setup</p>
          <h2 className="font-display text-2xl font-bold text-slate-900 [text-wrap:balance] mb-3">
            Your water network is ready to be configured.
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed max-w-lg mb-6">
            Add your first treatment plant, reservoir, or distribution zone manually, or load a
            sample district network (5 zones, 3 readings, 1 alert, 1 maintenance task) to explore
            controls right away.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSeedSample}
              disabled={seeding}
              className="px-4 py-2.5 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {seeding ? 'Loading Sample Network...' : 'Load Sample Network'}
            </button>
            <button
              type="button"
              onClick={onAddZone}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Create First Zone
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 bg-slate-100 min-h-[240px]">
          {!imgFailed ? (
            <img
              src={VALVE_STATION_IMG}
              alt="Clean indoor water pumping station manifold and blue control valve"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#EBF2F7] to-[#D6E4F0] flex items-center justify-center p-8">
              <Droplets className="w-10 h-10 text-[#0B5CAD]" />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Aggregate Flow</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {metrics.totalFlow.toLocaleString()}
            <span className="text-xs font-normal text-slate-500 ml-1">L/min</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Across {zones.length} active assets</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500">Average Pressure</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {metrics.avgPressure}
            <span className="text-xs font-normal text-slate-500 ml-1">PSI</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Target operating band 55–65</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500">Stored Volume</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {metrics.avgLevel}%
            <span className="text-xs font-normal text-slate-500 ml-1">
              {formatLiters(metrics.currentVolume)}
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total capacity {formatLiters(metrics.totalCapacity)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500">Open Alerts &amp; Tasks</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {metrics.openAlerts}
            <span className="text-xs font-normal text-slate-500 mx-1.5">/</span>
            {metrics.activeTasks}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {metrics.openAlerts === 0 ? 'No active alerts' : `${metrics.openAlerts} require attention`}
          </p>
        </div>
      </section>

      {/* Interactive Hydraulic Schematic + Valve Inspector */}
      <NetworkSchematic
        zones={zones}
        selectedZoneId={selectedZoneId}
        onSelectZone={setSelectedZoneId}
        onSaveValve={onSaveValve}
        onQuickLog={onQuickLog}
        onEditZone={onEditZone}
      />

      {/* Zone Flow Comparison + Active Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Flow Rate by Zone
              </h2>
              <p className="text-xs text-slate-500">Current throughput in liters per minute</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('zones')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B5CAD] hover:underline whitespace-nowrap cursor-pointer"
            >
              Manage zones
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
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
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                />
                <Bar dataKey="flow" name="Flow (L/min)" fill="#0B5CAD" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Active Alerts</h2>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B5CAD] hover:underline whitespace-nowrap cursor-pointer"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentOpenAlerts.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-center">
              <p className="text-sm text-slate-500">All zones are clear of open alerts.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 flex-1">
              {recentOpenAlerts.map((alert) => (
                <li key={alert.id} className="py-3 first:pt-1 last:pb-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs text-slate-500 truncate">{alert.zoneName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <AlertSeverityLabel severity={alert.severity} />
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <AlertStatusLabel status={alert.status} />
                    </div>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{alert.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{alert.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Logged Readings */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">Recent Readings</h2>
          <button
            type="button"
            onClick={() => onNavigate('readings')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#0B5CAD] hover:underline whitespace-nowrap cursor-pointer"
          >
            Open logbook
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {recentReadings.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No readings logged yet. Select a zone above and click Log Reading to start tracking history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Zone</th>
                  <th className="px-5 py-2.5">Metric</th>
                  <th className="px-5 py-2.5 text-right">Value</th>
                  <th className="px-5 py-2.5">Note</th>
                  <th className="px-5 py-2.5 text-right">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentReadings.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                      {r.zoneName}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600 capitalize whitespace-nowrap">
                      {r.metricType}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {r.value} {r.unit}
                    </td>
                    <td className="px-5 py-2.5 text-slate-500 max-w-xs truncate">
                      {r.note || '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono text-xs text-slate-500 whitespace-nowrap">
                      {formatTimestamp(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
