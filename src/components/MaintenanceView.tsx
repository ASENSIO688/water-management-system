import { useMemo, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type {
  MaintenancePriority,
  MaintenanceStatus,
  MaintenanceTask,
  MaintenanceTaskType,
  WaterZone,
} from '../types/water';
import type { MaintenanceInput } from '../lib/waterService';
import { todayIsoDate } from '../lib/validation';
import { TaskPriorityLabel, TaskStatusLabel } from './StatusText';

interface MaintenanceViewProps {
  zones: WaterZone[];
  tasks: MaintenanceTask[];
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onCreateTask: (input: MaintenanceInput) => Promise<void>;
  onUpdateStatus: (taskId: string, status: MaintenanceStatus) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

export function MaintenanceView({
  zones,
  tasks,
  showCreateModal,
  onCloseCreateModal,
  onCreateTask,
  onUpdateStatus,
  onDeleteTask,
}: MaintenanceViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | MaintenanceStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | MaintenancePriority>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [zoneId, setZoneId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState<MaintenanceTaskType>('inspection');
  const [priority, setPriority] = useState<MaintenancePriority>('medium');
  const [assignee, setAssignee] = useState('Field Hydraulics Team');
  const [scheduledDate, setScheduledDate] = useState(todayIsoDate());
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      return true;
    });
  }, [tasks, statusFilter, priorityFilter]);

  const handleStatus = async (id: string, next: MaintenanceStatus) => {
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
      await onDeleteTask(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetZone = zones.find((z) => z.id === zoneId) || zones[0];
    if (!targetZone) {
      setFormError('Create a zone before scheduling maintenance.');
      return;
    }
    if (title.trim().length < 3) {
      setFormError('Task title must be at least 3 characters.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateTask({
        zoneId: targetZone.id,
        zoneName: targetZone.name,
        title,
        description,
        taskType,
        priority,
        status: 'scheduled',
        assignee,
        scheduledDate,
        estimatedMinutes,
      });
      setTitle('');
      setDescription('');
      setTaskType('inspection');
      setPriority('medium');
      setScheduledDate(todayIsoDate());
      setEstimatedMinutes(60);
      onCloseCreateModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to schedule task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(['all', 'scheduled', 'in_progress', 'completed', 'cancelled'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === s
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s === 'in_progress'
                ? 'In progress'
                : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'all' | MaintenancePriority)}
          className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
        >
          <option value="all">All Priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Tasks Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {tasks.length === 0
              ? 'No maintenance tasks scheduled yet.'
              : 'No maintenance tasks match the current filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Work Order</th>
                  <th className="px-4 py-3">Zone</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Scheduled</th>
                  <th className="px-4 py-3 text-right">Est.</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((task) => {
                  const isTerminal =
                    task.status === 'completed' || task.status === 'cancelled';
                  const isBusy = busyId === task.id;
                  return (
                    <tr key={task.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 max-w-sm">
                        <div className="font-medium text-slate-900">{task.title}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="capitalize">{task.taskType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.assignee}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {task.zoneName}
                      </td>
                      <td className="px-4 py-3">
                        <TaskPriorityLabel priority={task.priority} />
                      </td>
                      <td className="px-4 py-3">
                        <TaskStatusLabel status={task.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {task.scheduledDate}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {task.estimatedMinutes} min
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {task.status === 'scheduled' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatus(task.id, 'in_progress')}
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer"
                            >
                              Start
                            </button>
                          )}
                          {!isTerminal && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatus(task.id, 'completed')}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#15803D] hover:bg-[#166534] rounded cursor-pointer"
                            >
                              Complete
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(task.id)}
                            aria-label={`Delete task ${task.title}`}
                            className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Task Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 id="task-modal-title" className="font-display text-base font-semibold text-slate-900">
                Schedule Maintenance Task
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Flush distribution hydrant line"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Work Type</label>
                  <select
                    value={taskType}
                    onChange={(e) => setTaskType(e.target.value as MaintenanceTaskType)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                  >
                    <option value="inspection">Inspection</option>
                    <option value="repair">Repair</option>
                    <option value="calibration">Calibration</option>
                    <option value="cleaning">Cleaning</option>
                    <option value="replacement">Replacement</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as MaintenancePriority)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Scheduled Date</label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Est. Minutes</label>
                  <input
                    type="number"
                    min={5}
                    max={10080}
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Assignee</label>
                <input
                  type="text"
                  maxLength={80}
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional tools, valve shutoff sequence, or safety notes"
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
                  {submitting ? 'Scheduling...' : 'Schedule Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
