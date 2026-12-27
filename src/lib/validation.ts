import type { MetricType, ZoneKind, ZoneStatus } from '../types/water';

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const ZONE_CODE_REGEX = /^[A-Z0-9-]+$/;
export const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export const METRIC_META: Record<
  MetricType,
  {
    label: string;
    unit: string;
    min: number;
    max: number;
    safeMin: number;
    safeMax: number;
    step: number;
    zoneField: 'flowRateLpm' | 'pressurePsi' | 'currentLevelPct' | 'phLevel' | 'turbidityNtu' | 'chlorineMgL';
  }
> = {
  flow: {
    label: 'Flow Rate',
    unit: 'L/min',
    min: 0,
    max: 1000000,
    safeMin: 100,
    safeMax: 6000,
    step: 10,
    zoneField: 'flowRateLpm',
  },
  pressure: {
    label: 'Pressure',
    unit: 'PSI',
    min: 0,
    max: 500,
    safeMin: 35,
    safeMax: 85,
    step: 0.5,
    zoneField: 'pressurePsi',
  },
  level: {
    label: 'Storage Level',
    unit: '%',
    min: 0,
    max: 100,
    safeMin: 25,
    safeMax: 95,
    step: 1,
    zoneField: 'currentLevelPct',
  },
  ph: {
    label: 'pH Balance',
    unit: 'pH',
    min: 0,
    max: 14,
    safeMin: 6.5,
    safeMax: 8.5,
    step: 0.05,
    zoneField: 'phLevel',
  },
  turbidity: {
    label: 'Turbidity',
    unit: 'NTU',
    min: 0,
    max: 1000,
    safeMin: 0,
    safeMax: 1.0,
    step: 0.05,
    zoneField: 'turbidityNtu',
  },
  chlorine: {
    label: 'Chlorine Residual',
    unit: 'mg/L',
    min: 0,
    max: 50,
    safeMin: 0.2,
    safeMax: 4.0,
    step: 0.05,
    zoneField: 'chlorineMgL',
  },
};

export const ZONE_KIND_LABELS: Record<ZoneKind, string> = {
  treatment: 'Treatment Plant',
  reservoir: 'Reservoir',
  pump_station: 'Pump Station',
  distribution: 'Distribution Zone',
};

export const ZONE_STATUS_LABELS: Record<ZoneStatus, string> = {
  nominal: 'Nominal',
  warning: 'Warning',
  critical: 'Critical',
  offline: 'Offline',
};

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
}

export function evaluateZoneStatus(params: {
  valveState: 'open' | 'throttled' | 'closed';
  currentLevelPct: number;
  pressurePsi: number;
  targetPressurePsi: number;
  phLevel: number;
  turbidityNtu: number;
}): ZoneStatus {
  if (params.valveState === 'closed' && params.pressurePsi === 0) return 'offline';
  const pressureDelta = Math.abs(params.pressurePsi - params.targetPressurePsi);
  if (
    params.currentLevelPct < 18 ||
    params.phLevel < 6.2 ||
    params.phLevel > 8.8 ||
    params.turbidityNtu > 2.5 ||
    (params.targetPressurePsi > 0 && pressureDelta > 20)
  ) {
    return 'critical';
  }
  if (
    params.currentLevelPct < 30 ||
    params.phLevel < 6.5 ||
    params.phLevel > 8.5 ||
    params.turbidityNtu > 1.0 ||
    (params.targetPressurePsi > 0 && pressureDelta > 10)
  ) {
    return 'warning';
  }
  return 'nominal';
}

export function formatLiters(liters: number): string {
  if (liters >= 1_000_000) return `${(liters / 1_000_000).toFixed(2)} ML`;
  if (liters >= 1_000) return `${(liters / 1_000).toFixed(0)} kL`;
  return `${Math.round(liters)} L`;
}

export function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  const d = ts.toDate();
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Now';
  return ts.toDate().toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function makeCsvCell(value: string | number): string {
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
