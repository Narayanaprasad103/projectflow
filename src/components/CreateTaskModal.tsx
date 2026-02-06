import { useMemo, useState } from 'react';
import type { Project, Task, TaskStatus, Priority } from '../data/mockData';
import { users } from '../data/mockData';
import { statusColumns } from '../data/mockData';
import './Modal.css';

interface CreateTaskModalProps {
  projects: Project[];
  defaultProjectId: string;
  task?: Task;
  onClose: () => void;
  onAdd?: (task: {
    title: string;
    description: string;
    projectId: string;
    status: TaskStatus;
    priority: Priority;
    assigneeId?: string;
    startDate?: string;
    dueDate: string;
  }) => void;
  onUpdate?: (taskId: string, updates: Partial<Task>) => void;
  onDelete?: (taskId: string) => void;
}

export function CreateTaskModal({
  projects,
  defaultProjectId,
  task,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
}: CreateTaskModalProps) {
  const isEdit = !!task;
  const initialProjectId = useMemo(() => task?.projectId ?? defaultProjectId, [task, defaultProjectId]);

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [projectId, setProjectId] = useState(initialProjectId);
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'backlog');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [assigneeId, setAssigneeId] = useState<string>(task?.assigneeId ?? '');
  const [startDate, setStartDate] = useState(task?.startDate ?? '');
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    if (isEdit && task && onUpdate) {
      onUpdate(task.id, {
        title: trimmedTitle,
        description: description.trim(),
        projectId,
        status,
        priority,
        assigneeId: assigneeId || undefined,
        startDate: startDate.trim() || undefined,
        dueDate: dueDate.trim(),
      });
    } else if (!isEdit && onAdd) {
      await onAdd({
        title: trimmedTitle,
        description: description.trim(),
        projectId,
        status,
        priority,
        assigneeId: assigneeId || undefined,
        startDate: startDate.trim() || undefined,
        dueDate: dueDate.trim(),
      });
    }
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="create-task-title">
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="create-task-title" className="modal-title">{isEdit ? 'Edit Task' : 'Create Task'}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal-form">
          <label className="modal-label">Title</label>
          <input
            type="text"
            className="modal-input"
            placeholder="Task title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />
          <label className="modal-label">Description</label>
          <textarea
            className="modal-input modal-textarea"
            placeholder="Task description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
          <label className="modal-label">Project</label>
          <select
            className="modal-input modal-select"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.key} – {p.name}
              </option>
            ))}
          </select>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Status</label>
              <select
                className="modal-input modal-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                {statusColumns.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Priority</label>
              <select
                className="modal-input modal-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Assignee</label>
              <select
                className="modal-input modal-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-field">
              <label className="modal-label">Start Date</label>
              <input
                type="text"
                className="modal-input"
                placeholder="e.g. Feb 1"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          </div>
          <div className="modal-row">
            <div className="modal-field">
              <label className="modal-label">Due Date</label>
              <input
                type="text"
                className="modal-input"
                placeholder="e.g. Feb 15"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="modal-field" />
          </div>
          <div className="modal-actions">
            {isEdit && task && onDelete && (
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  onDelete(task.id);
                  onClose();
                }}
              >
                Delete
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {isEdit ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
