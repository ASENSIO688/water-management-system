import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  clamp,
  evaluateZoneStatus,
  METRIC_META,
  sanitizeCode,
  sanitizeText,
  todayIsoDate,
} from './validation';
import type {
  AlertCategory,
  AlertSeverity,
  AlertStatus,
  MaintenancePriority,
  MaintenanceStatus,
  MaintenanceTaskType,
  MetricType,
  ValveState,
  WaterZone,
  ZoneKind,
} from '../types/water';

function makeScopedId(prefix: string, uid: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'op';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${safeUid}-${rand}`;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const displayName = sanitizeText(user.displayName || user.email?.split('@')[0] || 'Operator', 120);
    const email = (user.email || '').trim().slice(0, 200);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        organization: 'Clearflow District Operations',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface ZoneInput {
  name: string;
  code: string;
  kind: ZoneKind;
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
}

export async function createZone(uid: string, input: ZoneInput): Promise<string> {
  const id = makeScopedId('zone', uid);
  const path = `zones/${id}`;
  const valveOpenPct = input.valveState === 'closed' ? 0 : clamp(input.valveOpenPct, 0, 100);
  const currentLevelPct = clamp(input.currentLevelPct, 0, 100);
  const pressurePsi = clamp(input.pressurePsi, 0, 500);
  const targetPressurePsi = clamp(input.targetPressurePsi, 0, 500);
  const phLevel = clamp(input.phLevel, 0, 14);
  const turbidityNtu = clamp(input.turbidityNtu, 0, 1000);
  const chlorineMgL = clamp(input.chlorineMgL, 0, 50);
  const flowRateLpm = input.valveState === 'closed' ? 0 : clamp(input.flowRateLpm, 0, 10000000);
  const capacityLiters = clamp(input.capacityLiters, 1, 10000000000);
  const status = evaluateZoneStatus({
    valveState: input.valveState,
    currentLevelPct,
    pressurePsi,
    targetPressurePsi,
    phLevel,
    turbidityNtu,
  });

  try {
    await setDoc(doc(db, 'zones', id), {
      ownerId: uid,
      name: sanitizeText(input.name, 100) || 'Unnamed Zone',
      code: sanitizeCode(input.code) || 'ZN-01',
      kind: input.kind,
      status,
      valveState: input.valveState,
      valveOpenPct,
      capacityLiters,
      currentLevelPct,
      flowRateLpm,
      pressurePsi,
      targetPressurePsi,
      phLevel,
      turbidityNtu,
      chlorineMgL,
      location: sanitizeText(input.location, 140) || 'District Sector',
      parentZoneId: input.parentZoneId || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateZone(zone: WaterZone, input: ZoneInput): Promise<void> {
  const path = `zones/${zone.id}`;
  const valveOpenPct = input.valveState === 'closed' ? 0 : clamp(input.valveOpenPct, 0, 100);
  const currentLevelPct = clamp(input.currentLevelPct, 0, 100);
  const pressurePsi = clamp(input.pressurePsi, 0, 500);
  const targetPressurePsi = clamp(input.targetPressurePsi, 0, 500);
  const phLevel = clamp(input.phLevel, 0, 14);
  const turbidityNtu = clamp(input.turbidityNtu, 0, 1000);
  const chlorineMgL = clamp(input.chlorineMgL, 0, 50);
  const flowRateLpm = input.valveState === 'closed' ? 0 : clamp(input.flowRateLpm, 0, 10000000);
  const capacityLiters = clamp(input.capacityLiters, 1, 10000000000);
  const status = evaluateZoneStatus({
    valveState: input.valveState,
    currentLevelPct,
    pressurePsi,
    targetPressurePsi,
    phLevel,
    turbidityNtu,
  });

  try {
    await updateDoc(doc(db, 'zones', zone.id), {
      name: sanitizeText(input.name, 100) || zone.name,
      code: sanitizeCode(input.code) || zone.code,
      kind: input.kind,
      status,
      valveState: input.valveState,
      valveOpenPct,
      capacityLiters,
      currentLevelPct,
      flowRateLpm,
      pressurePsi,
      targetPressurePsi,
      phLevel,
      turbidityNtu,
      chlorineMgL,
      location: sanitizeText(input.location, 140) || zone.location,
      parentZoneId: input.parentZoneId || '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateZoneValve(
  zone: WaterZone,
  valveOpenPct: number
): Promise<void> {
  const path = `zones/${zone.id}`;
  const clampedPct = clamp(Math.round(valveOpenPct), 0, 100);
  const valveState: ValveState =
    clampedPct === 0 ? 'closed' : clampedPct >= 85 ? 'open' : 'throttled';
  const baseFlow = zone.valveOpenPct > 0 ? zone.flowRateLpm / (zone.valveOpenPct / 100) : 1200;
  const nextFlow = Math.round(baseFlow * (clampedPct / 100));
  const status = evaluateZoneStatus({
    valveState,
    currentLevelPct: zone.currentLevelPct,
    pressurePsi: zone.pressurePsi,
    targetPressurePsi: zone.targetPressurePsi,
    phLevel: zone.phLevel,
    turbidityNtu: zone.turbidityNtu,
  });

  try {
    await updateDoc(doc(db, 'zones', zone.id), {
      valveState,
      valveOpenPct: clampedPct,
      flowRateLpm: valveState === 'closed' ? 0 : nextFlow,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteZoneCascade(uid: string, zoneId: string): Promise<void> {
  const path = `zones/${zoneId}`;
  try {
    const batch = writeBatch(db);
    const collectionsToClean = ['readings', 'alerts', 'maintenance'] as const;
    for (const colName of collectionsToClean) {
      const q = query(
        collection(db, colName),
        where('ownerId', '==', uid),
        where('zoneId', '==', zoneId),
        limit(50)
      );
      const snap = await getDocs(q);
      snap.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(doc(db, 'zones', zoneId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logReading(
  uid: string,
  zone: WaterZone,
  metricType: MetricType,
  rawValue: number,
  note: string,
  autoFlagAlert: boolean
): Promise<{ alertCreated: boolean }> {
  const meta = METRIC_META[metricType];
  const value = clamp(rawValue, meta.min, meta.max);
  const readingId = makeScopedId('rdg', uid);
  const path = `readings/${readingId}`;

  const nextMetrics = {
    flowRateLpm: zone.flowRateLpm,
    pressurePsi: zone.pressurePsi,
    currentLevelPct: zone.currentLevelPct,
    phLevel: zone.phLevel,
    turbidityNtu: zone.turbidityNtu,
    chlorineMgL: zone.chlorineMgL,
  };
  nextMetrics[meta.zoneField] = value;

  const status = evaluateZoneStatus({
    valveState: zone.valveState,
    currentLevelPct: nextMetrics.currentLevelPct,
    pressurePsi: nextMetrics.pressurePsi,
    targetPressurePsi: zone.targetPressurePsi,
    phLevel: nextMetrics.phLevel,
    turbidityNtu: nextMetrics.turbidityNtu,
  });

  const outOfRange = value < meta.safeMin || value > meta.safeMax;
  let alertCreated = false;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'readings', readingId), {
      ownerId: uid,
      zoneId: zone.id,
      zoneName: zone.name.slice(0, 100),
      metricType,
      value,
      unit: meta.unit,
      note: sanitizeText(note, 280),
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'zones', zone.id), {
      flowRateLpm: nextMetrics.flowRateLpm,
      pressurePsi: nextMetrics.pressurePsi,
      currentLevelPct: nextMetrics.currentLevelPct,
      phLevel: nextMetrics.phLevel,
      turbidityNtu: nextMetrics.turbidityNtu,
      chlorineMgL: nextMetrics.chlorineMgL,
      status,
      updatedAt: serverTimestamp(),
    });

    if (autoFlagAlert && outOfRange) {
      const alertId = makeScopedId('alt', uid);
      const isHigh = value > meta.safeMax;
      const severity: AlertSeverity =
        status === 'critical' ? 'critical' : isHigh || metricType === 'pressure' ? 'high' : 'medium';
      const category: AlertCategory =
        metricType === 'pressure'
          ? 'pressure'
          : metricType === 'level'
          ? 'capacity'
          : metricType === 'flow'
          ? 'leak'
          : 'quality';

      batch.set(doc(db, 'alerts', alertId), {
        ownerId: uid,
        zoneId: zone.id,
        zoneName: zone.name.slice(0, 100),
        title: `${meta.label} ${isHigh ? 'above' : 'below'} threshold`.slice(0, 120),
        description: `Logged reading of ${value} ${meta.unit} at ${zone.name} exceeded safe range (${meta.safeMin}–${meta.safeMax} ${meta.unit}).`.slice(
          0,
          500
        ),
        severity,
        category,
        status: 'open',
        thresholdValue: `${meta.safeMin}-${meta.safeMax} ${meta.unit}`.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      alertCreated = true;
    }

    await batch.commit();
    return { alertCreated };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteReading(readingId: string): Promise<void> {
  const path = `readings/${readingId}`;
  try {
    await deleteDoc(doc(db, 'readings', readingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface AlertInput {
  zoneId: string;
  zoneName: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  category: AlertCategory;
  thresholdValue: string;
}

export async function createAlert(uid: string, input: AlertInput): Promise<void> {
  const id = makeScopedId('alt', uid);
  const path = `alerts/${id}`;
  try {
    await setDoc(doc(db, 'alerts', id), {
      ownerId: uid,
      zoneId: input.zoneId,
      zoneName: sanitizeText(input.zoneName, 100),
      title: sanitizeText(input.title, 120),
      description: sanitizeText(input.description, 500),
      severity: input.severity,
      category: input.category,
      status: 'open',
      thresholdValue: sanitizeText(input.thresholdValue, 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setAlertStatus(alertId: string, status: AlertStatus): Promise<void> {
  const path = `alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'alerts', alertId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAlert(alertId: string): Promise<void> {
  const path = `alerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'alerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface MaintenanceInput {
  zoneId: string;
  zoneName: string;
  title: string;
  description: string;
  taskType: MaintenanceTaskType;
  priority: MaintenancePriority;
  status: 'scheduled' | 'in_progress';
  assignee: string;
  scheduledDate: string;
  estimatedMinutes: number;
}

export async function createMaintenanceTask(
  uid: string,
  input: MaintenanceInput
): Promise<void> {
  const id = makeScopedId('mnt', uid);
  const path = `maintenance/${id}`;
  try {
    await setDoc(doc(db, 'maintenance', id), {
      ownerId: uid,
      zoneId: input.zoneId,
      zoneName: sanitizeText(input.zoneName, 100),
      title: sanitizeText(input.title, 120),
      description: sanitizeText(input.description, 500),
      taskType: input.taskType,
      priority: input.priority,
      status: input.status,
      assignee: sanitizeText(input.assignee, 80) || 'Field Crew',
      scheduledDate: input.scheduledDate || todayIsoDate(),
      estimatedMinutes: clamp(Math.round(input.estimatedMinutes), 5, 10080),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setMaintenanceStatus(
  taskId: string,
  status: MaintenanceStatus
): Promise<void> {
  const path = `maintenance/${taskId}`;
  try {
    await updateDoc(doc(db, 'maintenance', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMaintenanceTask(taskId: string): Promise<void> {
  const path = `maintenance/${taskId}`;
  try {
    await deleteDoc(doc(db, 'maintenance', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Seeds a realistic 10-document district network in a single atomic batch.
 * Called strictly by explicit user click when the workspace is empty.
 */
export async function seedSampleNetwork(uid: string): Promise<void> {
  const safeUid = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'op';
  const zWtp = `zone-${safeUid}-wtp1`;
  const zRes = `zone-${safeUid}-res1`;
  const zPmp = `zone-${safeUid}-pmp1`;
  const zDstA = `zone-${safeUid}-dsta`;
  const zDstB = `zone-${safeUid}-dstb`;

  try {
    const batch = writeBatch(db);

    // 5 Zones
    batch.set(doc(db, 'zones', zWtp), {
      ownerId: uid,
      name: 'North Ridge Treatment Plant',
      code: 'WTP-01',
      kind: 'treatment',
      status: 'nominal',
      valveState: 'open',
      valveOpenPct: 92,
      capacityLiters: 4200000,
      currentLevelPct: 86,
      flowRateLpm: 3840,
      pressurePsi: 68,
      targetPressurePsi: 65,
      phLevel: 7.2,
      turbidityNtu: 0.24,
      chlorineMgL: 1.15,
      location: 'North Ridge Intake Road',
      parentZoneId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'zones', zRes), {
      ownerId: uid,
      name: 'Oakwood Main Reservoir',
      code: 'RES-02',
      kind: 'reservoir',
      status: 'nominal',
      valveState: 'open',
      valveOpenPct: 88,
      capacityLiters: 6800000,
      currentLevelPct: 79,
      flowRateLpm: 2950,
      pressurePsi: 58,
      targetPressurePsi: 60,
      phLevel: 7.3,
      turbidityNtu: 0.31,
      chlorineMgL: 0.95,
      location: 'Oakwood Heights Basin',
      parentZoneId: zWtp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'zones', zPmp), {
      ownerId: uid,
      name: 'Riverside Booster Station',
      code: 'PMP-03',
      kind: 'pump_station',
      status: 'warning',
      valveState: 'throttled',
      valveOpenPct: 64,
      capacityLiters: 950000,
      currentLevelPct: 62,
      flowRateLpm: 1620,
      pressurePsi: 47,
      targetPressurePsi: 60,
      phLevel: 7.1,
      turbidityNtu: 0.42,
      chlorineMgL: 0.85,
      location: 'Lower River Embankment',
      parentZoneId: zRes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'zones', zDstA), {
      ownerId: uid,
      name: 'Central Market District',
      code: 'DST-A1',
      kind: 'distribution',
      status: 'nominal',
      valveState: 'open',
      valveOpenPct: 90,
      capacityLiters: 1450000,
      currentLevelPct: 74,
      flowRateLpm: 1180,
      pressurePsi: 56,
      targetPressurePsi: 58,
      phLevel: 7.25,
      turbidityNtu: 0.28,
      chlorineMgL: 0.9,
      location: 'Downtown Trunk Main',
      parentZoneId: zPmp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'zones', zDstB), {
      ownerId: uid,
      name: 'Westside Industrial Park',
      code: 'DST-B2',
      kind: 'distribution',
      status: 'nominal',
      valveState: 'throttled',
      valveOpenPct: 72,
      capacityLiters: 2100000,
      currentLevelPct: 68,
      flowRateLpm: 1430,
      pressurePsi: 61,
      targetPressurePsi: 62,
      phLevel: 7.15,
      turbidityNtu: 0.36,
      chlorineMgL: 0.8,
      location: 'West Corridor Feedline',
      parentZoneId: zRes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 3 Readings
    batch.set(doc(db, 'readings', `rdg-${safeUid}-1`), {
      ownerId: uid,
      zoneId: zWtp,
      zoneName: 'North Ridge Treatment Plant',
      metricType: 'flow',
      value: 3840,
      unit: 'L/min',
      note: 'Morning peak discharge check',
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'readings', `rdg-${safeUid}-2`), {
      ownerId: uid,
      zoneId: zPmp,
      zoneName: 'Riverside Booster Station',
      metricType: 'pressure',
      value: 47,
      unit: 'PSI',
      note: 'Pressure dip observed on suction manifold',
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'readings', `rdg-${safeUid}-3`), {
      ownerId: uid,
      zoneId: zRes,
      zoneName: 'Oakwood Main Reservoir',
      metricType: 'turbidity',
      value: 0.31,
      unit: 'NTU',
      note: 'Routine turbidity verification passed',
      createdAt: serverTimestamp(),
    });

    // 1 Alert
    batch.set(doc(db, 'alerts', `alt-${safeUid}-1`), {
      ownerId: uid,
      zoneId: zPmp,
      zoneName: 'Riverside Booster Station',
      title: 'Booster suction pressure below target',
      description:
        'Station outlet is reading 47 PSI against a 60 PSI target while throttled to 64%. Inspect intake strainer and bypass valve.',
      severity: 'high',
      category: 'pressure',
      status: 'open',
      thresholdValue: '50-70 PSI',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 1 Maintenance Task
    batch.set(doc(db, 'maintenance', `mnt-${safeUid}-1`), {
      ownerId: uid,
      zoneId: zPmp,
      zoneName: 'Riverside Booster Station',
      title: 'Inspect impeller seal and pressure transducer',
      description:
        'Perform acoustic check on pump #2 bearing housing and recalibrate upstream differential pressure sensor.',
      taskType: 'inspection',
      priority: 'high',
      status: 'scheduled',
      assignee: 'Field Hydraulics Team',
      scheduledDate: todayIsoDate(),
      estimatedMinutes: 90,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'zones/seed');
  }
}
