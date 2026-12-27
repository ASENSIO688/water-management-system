import type { Timestamp } from 'firebase/firestore';

export type ZoneKind = 'treatment' | 'reservoir' | 'pump_station' | 'distribution';
export type ZoneStatus = 'nominal' | 'warning' | 'critical' | 'offline';
export type ValveState = 'open' | 'throttled' | 'closed';

export type MetricType = 'flow' | 'pressure' | 'level' | 'ph' | 'turbidity' | 'chlorine';

export type AlertSeverity = 'low' | 'medium' | 'high' | 'critical';
export type AlertCategory = 'pressure' | 'leak' | 'quality' | 'capacity' | 'equipment';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

export type MaintenanceTaskType = 'inspection' | 'repair' | 'calibration' | 'cleaning' | 'replacement';
export type MaintenancePriority = 'low' | 'medium' | 'high';
export type MaintenanceStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  organization: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WaterZone {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  kind: ZoneKind;
  status: ZoneStatus;
  valveState: ValveState;
  valveOpenPct: number;
  capacityLiters: number;
  currentLevelPct: number;
  flowRateLpm: number;
  pressurePsi: number;
  targetPressurePsi: number;
  phLevel: number;
  turbidityNtu: number;
  chlorineMgL: number;
  location: string;
  parentZoneId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WaterReading {
  id: string;
  ownerId: string;
  zoneId: string;
  zoneName: string;
  metricType: MetricType;
  value: number;
  unit: string;
  note: string;
  createdAt?: Timestamp;
}

export interface WaterAlert {
  id: string;
  ownerId: string;
  zoneId: string;
  zoneName: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  category: AlertCategory;
  status: AlertStatus;
  thresholdValue: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MaintenanceTask {
  id: string;
  ownerId: string;
  zoneId: string;
  zoneName: string;
  title: string;
  description: string;
  taskType: MaintenanceTaskType;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  assignee: string;
  scheduledDate: string;
  estimatedMinutes: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type NavSection = 'overview' | 'zones' | 'readings' | 'alerts' | 'maintenance';
