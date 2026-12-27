import { useMemo, useState, useEffect } from 'react';
import { SlidersHorizontal, ArrowUpRight } from 'lucide-react';
import type { WaterZone, ZoneKind } from '../types/water';
import { ZONE_KIND_LABELS, formatLiters } from '../lib/validation';
import { ZoneStatusLabel } from './StatusText';

interface NetworkSchematicProps {
  zones: WaterZone[];
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string) => void;
  onSaveValve: (zone: WaterZone, valveOpenPct: number) => Promise<void>;
  onQuickLog: (zone: WaterZone) => void;
  onEditZone: (zone: WaterZone) => void;
}

const COLUMN_ORDER: ZoneKind[] = ['treatment', 'reservoir', 'pump_station', 'distribution'];
const NODE_W = 196;
const NODE_H = 86;
const SVG_W = 920;
const PAD_X = 28;
const PAD_Y = 36;
const ROW_GAP = 26;

interface NodePos {
  zone: WaterZone;
  x: number;
  y: number;
}

const STATUS_STROKE: Record<WaterZone['status'], string> = {
  nominal: '#0B5CAD',
  warning: '#D97706',
  critical: '#DC2626',
  offline: '#94A3B8',
};

export function NetworkSchematic({
  zones,
  selectedZoneId,
  onSelectZone,
  onSaveValve,
  onQuickLog,
  onEditZone,
}: NetworkSchematicProps) {
  const { nodes, edges, svgH } = useMemo(() => {
    const groups: Record<ZoneKind, WaterZone[]> = {
      treatment: [],
      reservoir: [],
      pump_station: [],
      distribution: [],
    };
    zones.forEach((z) => {
      groups[z.kind].push(z);
    });

    const activeCols = COLUMN_ORDER.filter((k) => groups[k].length > 0);
    const maxRows = Math.max(1, ...activeCols.map((k) => groups[k].length));
    const computedH = Math.max(290, PAD_Y * 2 + maxRows * NODE_H + (maxRows - 1) * ROW_GAP);

    const colCount = Math.max(1, activeCols.length);
    const usableW = SVG_W - PAD_X * 2 - NODE_W;
    const stepX = colCount === 1 ? 0 : usableW / (colCount - 1);

    const positioned: NodePos[] = [];
    const posMap = new Map<string, NodePos>();

    activeCols.forEach((kind, colIdx) => {
      const list = groups[kind];
      const colH = list.length * NODE_H + (list.length - 1) * ROW_GAP;
      const startY = (computedH - colH) / 2;
      const x = colCount === 1 ? (SVG_W - NODE_W) / 2 : PAD_X + colIdx * stepX;

      list.forEach((zone, rowIdx) => {
        const node = {
          zone,
          x,
          y: startY + rowIdx * (NODE_H + ROW_GAP),
        };
        positioned.push(node);
        posMap.set(zone.id, node);
      });
    });

    const links: { id: string; from: NodePos; to: NodePos; active: boolean }[] = [];
    positioned.forEach((target) => {
      if (target.zone.parentZoneId && posMap.has(target.zone.parentZoneId)) {
        const source = posMap.get(target.zone.parentZoneId)!;
        const active =
          source.zone.valveState !== 'closed' && target.zone.valveState !== 'closed';
        links.push({
          id: `${source.zone.id}-${target.zone.id}`,
          from: source,
          to: target,
          active,
        });
      }
    });

    return { nodes: positioned, edges: links, svgH: computedH };
  }, [zones]);

  const activeZone =
    zones.find((z) => z.id === selectedZoneId) || zones[0] || null;

  const [draftValve, setDraftValve] = useState<number>(activeZone?.valveOpenPct ?? 0);
  const [savingValve, setSavingValve] = useState(false);

  useEffect(() => {
    setDraftValve(activeZone?.valveOpenPct ?? 0);
  }, [activeZone?.id, activeZone?.valveOpenPct]);

  const handleValveCommit = async () => {
    if (!activeZone) return;
    setSavingValve(true);
    try {
      await onSaveValve(activeZone, draftValve);
    } finally {
      setSavingValve(false);
    }
  };

  if (zones.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Hydraulic SVG Map */}
      <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Hydraulic Distribution Schematic
            </h2>
            <p className="text-xs text-slate-500">
              Select any node to inspect telemetry or adjust its control valve.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500 shrink-0">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block w-4 h-0.5 bg-[#0B5CAD]" />
              Active flow
            </span>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block w-4 h-0.5 bg-slate-300" />
              Closed
            </span>
          </div>
        </div>

        <div className="flex-1 bg-[#F8FAFC] overflow-x-auto flex items-center p-2">
          <svg
            viewBox={`0 0 ${SVG_W} ${svgH}`}
            className="w-full min-w-[680px] h-auto"
            role="img"
            aria-label="Water distribution network schematic"
          >
            <defs>
              <pattern id="grid-dots" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#E2E8F0" />
              </pattern>
            </defs>
            <rect width={SVG_W} height={svgH} fill="url(#grid-dots)" />

            {/* Pipe Connectors */}
            {edges.map((edge) => {
              const x1 = edge.from.x + NODE_W;
              const y1 = edge.from.y + NODE_H / 2;
              const x2 = edge.to.x;
              const y2 = edge.to.y + NODE_H / 2;
              const midX = (x1 + x2) / 2;
              const d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
              return (
                <g key={edge.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={edge.active ? '#CBD5E1' : '#E2E8F0'}
                    strokeWidth={edge.active ? 5 : 3}
                    strokeLinecap="round"
                  />
                  {edge.active && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#0B5CAD"
                      strokeWidth={2}
                      strokeDasharray="6 8"
                      strokeLinecap="round"
                      className="animate-pipe-flow"
                    />
                  )}
                </g>
              );
            })}

            {/* Zone Nodes */}
            {nodes.map(({ zone, x, y }) => {
              const isSelected = activeZone?.id === zone.id;
              const strokeColor = isSelected ? '#0B5CAD' : STATUS_STROKE[zone.status];
              return (
                <g
                  key={zone.id}
                  transform={`translate(${x}, ${y})`}
                  onClick={() => onSelectZone(zone.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectZone(zone.id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${zone.name}, ${zone.pressurePsi} PSI, ${zone.flowRateLpm} liters per minute`}
                  className="cursor-pointer focus:outline-none"
                >
                  <rect
                    width={NODE_W}
                    height={NODE_H}
                    rx={6}
                    fill="#FFFFFF"
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2 : 1}
                  />
                  {/* Level fill strip inside bottom */}
                  <rect
                    x={1}
                    y={NODE_H - 5}
                    width={Math.max(0, (NODE_W - 2) * (zone.currentLevelPct / 100))}
                    height={4}
                    rx={1}
                    fill={
                      zone.status === 'critical'
                        ? '#DC2626'
                        : zone.status === 'warning'
                        ? '#D97706'
                        : '#0B5CAD'
                    }
                    opacity={0.75}
                  />
                  <text
                    x={12}
                    y={21}
                    fill="#64748B"
                    fontSize={10}
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={500}
                  >
                    {zone.code}
                  </text>
                  <text
                    x={NODE_W - 12}
                    y={21}
                    textAnchor="end"
                    fill={
                      zone.status === 'critical'
                        ? '#B91C1C'
                        : zone.status === 'warning'
                        ? '#B45309'
                        : zone.status === 'offline'
                        ? '#64748B'
                        : '#15803D'
                    }
                    fontSize={10}
                    fontFamily="DM Sans, sans-serif"
                    fontWeight={600}
                  >
                    {zone.status.charAt(0).toUpperCase() + zone.status.slice(1)}
                  </text>
                  <text
                    x={12}
                    y={41}
                    fill="#0F172A"
                    fontSize={12}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fontWeight={600}
                  >
                    {zone.name.length > 22 ? `${zone.name.slice(0, 21)}…` : zone.name}
                  </text>
                  <text
                    x={12}
                    y={66}
                    fill="#334155"
                    fontSize={11}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {zone.pressurePsi} PSI · {zone.flowRateLpm} L/m
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Inline Zone Inspector */}
      {activeZone && (
        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                <span className="font-mono">{activeZone.code}</span>
                <span aria-hidden="true">·</span>
                <span>{ZONE_KIND_LABELS[activeZone.kind]}</span>
              </div>
              <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                {activeZone.name}
              </h3>
            </div>
            <ZoneStatusLabel status={activeZone.status} />
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 py-4 border-b border-slate-100 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Pressure</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {activeZone.pressurePsi} PSI
                <span className="text-xs text-slate-400 font-normal"> / {activeZone.targetPressurePsi}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Flow Rate</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {activeZone.flowRateLpm.toLocaleString()} L/min
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Storage Level</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {activeZone.currentLevelPct}%
                <span className="text-xs text-slate-400 font-normal"> of {formatLiters(activeZone.capacityLiters)}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Water Quality</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {activeZone.phLevel.toFixed(1)} pH · {activeZone.turbidityNtu.toFixed(2)} NTU
              </dd>
            </div>
          </dl>

          {/* Valve Control */}
          <div className="py-4 flex-1">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="inspector-valve"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                Valve Opening
              </label>
              <span className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                {draftValve}% ({draftValve === 0 ? 'Closed' : draftValve >= 85 ? 'Open' : 'Throttled'})
              </span>
            </div>
            <input
              id="inspector-valve"
              type="range"
              min={0}
              max={100}
              step={1}
              value={draftValve}
              onChange={(e) => setDraftValve(Number(e.target.value))}
              className="w-full accent-[#0B5CAD] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1 font-mono">
              <span>0% Closed</span>
              <span>50%</span>
              <span>100% Open</span>
            </div>
            {draftValve !== activeZone.valveOpenPct && (
              <button
                type="button"
                onClick={handleValveCommit}
                disabled={savingValve}
                className="mt-3 w-full px-3 py-2 text-xs font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {savingValve ? 'Applying...' : `Apply Valve Position (${draftValve}%)`}
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onQuickLog(activeZone)}
              className="flex-1 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Log Reading
            </button>
            <button
              type="button"
              onClick={() => onEditZone(activeZone)}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              Edit Zone
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
