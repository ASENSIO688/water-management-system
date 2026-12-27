import type { AlertSeverity, AlertStatus, MaintenancePriority, MaintenanceStatus, ZoneStatus } from '../types/water';

const ZONE_STATUS_STYLES: Record<ZoneStatus, { color: string; label: string }> = {
  nominal: { color: 'text-[#15803D]', label: 'Nominal' },
  warning: { color: 'text-[#B45309]', label: 'Warning' },
  critical: { color: 'text-[#B91C1C]', label: 'Critical' },
  offline: { color: 'text-slate-500', label: 'Offline' },
};

const ALERT_SEVERITY_STYLES: Record<AlertSeverity, { color: string; label: string }> = {
  low: { color: 'text-slate-600', label: 'Low' },
  medium: { color: 'text-[#B45309]', label: 'Medium' },
  high: { color: 'text-[#C2410C]', label: 'High' },
  critical: { color: 'text-[#B91C1C]', label: 'Critical' },
};

const ALERT_STATUS_STYLES: Record<AlertStatus, { color: string; label: string }> = {
  open: { color: 'text-[#B91C1C]', label: 'Open' },
  acknowledged: { color: 'text-[#B45309]', label: 'Acknowledged' },
  resolved: { color: 'text-[#15803D]', label: 'Resolved' },
};

const TASK_PRIORITY_STYLES: Record<MaintenancePriority, { color: string; label: string }> = {
  low: { color: 'text-slate-600', label: 'Low' },
  medium: { color: 'text-[#B45309]', label: 'Medium' },
  high: { color: 'text-[#B91C1C]', label: 'High' },
};

const TASK_STATUS_STYLES: Record<MaintenanceStatus, { color: string; label: string }> = {
  scheduled: { color: 'text-[#0B5CAD]', label: 'Scheduled' },
  in_progress: { color: 'text-[#B45309]', label: 'In progress' },
  completed: { color: 'text-[#15803D]', label: 'Completed' },
  cancelled: { color: 'text-slate-500', label: 'Cancelled' },
};

export function ZoneStatusLabel({ status }: { status: ZoneStatus }) {
  const s = ZONE_STATUS_STYLES[status];
  return <span className={`text-xs font-medium whitespace-nowrap ${s.color}`}>{s.label}</span>;
}

export function AlertSeverityLabel({ severity }: { severity: AlertSeverity }) {
  const s = ALERT_SEVERITY_STYLES[severity];
  return <span className={`text-xs font-medium whitespace-nowrap ${s.color}`}>{s.label}</span>;
}

export function AlertStatusLabel({ status }: { status: AlertStatus }) {
  const s = ALERT_STATUS_STYLES[status];
  return <span className={`text-xs font-medium whitespace-nowrap ${s.color}`}>{s.label}</span>;
}

export function TaskPriorityLabel({ priority }: { priority: MaintenancePriority }) {
  const s = TASK_PRIORITY_STYLES[priority];
  return <span className={`text-xs font-medium whitespace-nowrap ${s.color}`}>{s.label}</span>;
}

export function TaskStatusLabel({ status }: { status: MaintenanceStatus }) {
  const s = TASK_STATUS_STYLES[status];
  return <span className={`text-xs font-medium whitespace-nowrap ${s.color}`}>{s.label}</span>;
}
