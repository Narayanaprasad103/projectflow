import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import type { Priority, TaskStatus, Subtask, TaskAttachment, TaskActivity, ActivityType } from '../data/mockData';
import './TaskDetail.css';

const priorities: Priority[] = ['low', 'medium', 'high'];
const statuses: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'done'];
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const QUICK_HOURS = ['0.5', '1', '2', '4', '8'];

function toDateInputValue(value?: string) {
  if (!value) return '';
  const raw = value.trim();
  if (!raw) return '';

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }

  const withYear = new Date(`${raw} ${new Date().getFullYear()}`);
  if (!Number.isNaN(withYear.getTime())) {
    return `${withYear.getFullYear()}-${String(withYear.getMonth() + 1).padStart(2, '0')}-${String(withYear.getDate()).padStart(2, '0')}`;
  }

  return '';
}

export function TaskDetail() {
  const { projectId, taskId } = useParams();
  const navigate = useNavigate();
  const { users, projects, tasks, updateTask, deleteTask, addSubtask, updateSubtask, deleteSubtask, addAttachment, deleteAttachment, addActivity } = useData();
  const { pushToast } = useFeedback();

  const task = tasks.find((t) => t.id === taskId);
  const project = projects.find((p) => p.id === (projectId ?? task?.projectId));

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [details, setDetails] = useState(task?.details ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'todo');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId ?? '');
  const [startDate, setStartDate] = useState(toDateInputValue(task?.startDate));
  const [dueDate, setDueDate] = useState(toDateInputValue(task?.dueDate));
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [attachments, setAttachments] = useState<TaskAttachment[]>(task?.attachments ?? []);
  const [activity, setActivity] = useState<TaskActivity[]>(task?.activity ?? []);
  const [newSubtask, setNewSubtask] = useState('');
  const [activityTab, setActivityTab] = useState<ActivityType | 'all'>('all');
  const [comment, setComment] = useState('');
  const [workLogNote, setWorkLogNote] = useState('');
  const [workLogHours, setWorkLogHours] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingTask, setIsDeletingTask] = useState(false);

  const { user: currentUser } = useAuth();
  const safeUser = currentUser ?? users[0] ?? { id: 'system', name: 'System', email: '', avatarLetter: 'S' };
  const assignee = useMemo(() => users.find((u) => u.id === assigneeId), [assigneeId]);

  if (!task || !project) {
    return (
      <Layout selectedProjectId="" onSelectProject={(id) => navigate(`/projects/${id}`)}>
        <div className="task-detail">
          <p>Task not found.</p>
        </div>
      </Layout>
    );
  }

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    const changes: string[] = [];
    if (task.title !== title.trim()) changes.push(`Title updated`);
    if (task.description !== description.trim()) changes.push(`Summary updated`);
    if ((task.details ?? '') !== details.trim()) changes.push(`Details updated`);
    if (task.status !== status) changes.push(`Status changed to ${status.replace('_', ' ')}`);
    if (task.priority !== priority) changes.push(`Priority changed to ${priority}`);
    if ((task.assigneeId ?? '') !== assigneeId) {
      const nextAssignee = users.find((u) => u.id === assigneeId)?.name ?? 'Unassigned';
      changes.push(`Assignee changed to ${nextAssignee}`);
    }
    if ((task.startDate ?? '') !== startDate.trim()) changes.push(`Start date updated`);
    if ((task.dueDate ?? '') !== dueDate.trim()) changes.push(`Due date updated`);
    if ((task.subtasks ?? []).length !== subtasks.length) changes.push(`Subtasks updated`);
    if ((task.attachments ?? []).length !== attachments.length) changes.push(`Attachments updated`);

    let nextActivity = activity;
    if (changes.length > 0) {
      const now = new Date().toISOString();
      const historyItems = await Promise.all(
        changes.map((message) =>
          addActivity(task.id, {
            type: 'history',
            authorId: safeUser.id,
            message,
          })
        )
      );
      nextActivity = [
        ...historyItems.map((item) => ({ ...item, timestamp: item.timestamp ?? now })),
        ...activity,
      ];
      setActivity(nextActivity);
    }

    try {
      await updateTask(task.id, {
        title: title.trim(),
        description: description.trim(),
        details: details.trim(),
        status,
        priority,
        assigneeId: assigneeId || undefined,
        startDate: startDate.trim() || undefined,
        dueDate: dueDate.trim(),
      });
      pushToast({ tone: 'success', message: 'Task changes saved.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubtask = async () => {
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    const subtask = await addSubtask(task.id, { title: trimmed });
    const next = [...subtasks, subtask];
    setSubtasks(next);
    setNewSubtask('');
  };

  const handleAddAttachment = async (file: File) => {
    const maxBytes = 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      pushToast({ tone: 'warning', message: 'Attachment is too large (max 2MB).' });
      return;
    }
    const created = await addAttachment(task.id, file);
    const nextAttachments = [...attachments, { ...created, dataUrl: created.url ?? created.dataUrl }];
    setAttachments(nextAttachments);
  };

  const handleAddComment = async () => {
    const trimmed = comment.trim();
    if (!trimmed) return;
    const entry = await addActivity(task.id, {
      type: 'comment',
      authorId: safeUser.id,
      message: trimmed,
    });
    const next = [entry, ...activity];
    setActivity(next);
    setComment('');
  };

  const handleAddWorkLog = async () => {
    const trimmed = workLogNote.trim();
    const parsedHours = Number.parseFloat(workLogHours);
    const hoursLabel = Number.isFinite(parsedHours) && parsedHours > 0 ? parsedHours.toString() : '';
    if (!trimmed && !hoursLabel) return;
    const entry = await addActivity(task.id, {
      type: 'worklog',
      authorId: safeUser.id,
      message: `${hoursLabel ? `${hoursLabel}h` : 'Time logged'}${trimmed ? ` - ${trimmed}` : ''}`,
    });
    const next = [entry, ...activity];
    setActivity(next);
    setWorkLogNote('');
    setWorkLogHours('');
  };

  const commentEntries = activity.filter((entry) => entry.type === 'comment');
  const worklogEntries = activity.filter((entry) => entry.type === 'worklog');
  const historyEntries = activity.filter((entry) => entry.type === 'history');

  return (
    <Layout
      selectedProjectId={project.id}
      onSelectProject={(id) => navigate(`/projects/${id}`)}
    >
      <div className="task-detail">
        <header className="task-detail-header">
          <div>
            <button type="button" className="link-button" onClick={() => navigate(`/projects/${project.id}/tasks`)}>
              {'<- Back to tasks'}
            </button>
            <h1>{task.key}</h1>
            <p>{project.name}</p>
          </div>
          <div className="task-detail-actions">
            <button type="button" className="btn-secondary" onClick={() => navigate(`/projects/${project.id}`)}>
              Dashboard
            </button>
            <button type="button" className="btn-primary" onClick={() => void handleSave()} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </header>

        <div className="task-detail-grid">
          <section className="task-panel">
            <h2>Overview</h2>
            <label>Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
            <label>Summary</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            <label>Details</label>
            <textarea rows={5} value={details} onChange={(e) => setDetails(e.target.value)} />
          </section>

          <section className="task-panel">
            <h2>Meta</h2>
            <label>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
            <label>Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {priorities.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <label>Assignee</label>
            <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Unassigned</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            {assignee && (
              <div className="assignee-preview">
                <span className="assignee-avatar">{assignee.avatarLetter}</span>
                <div>
                  <p>{assignee.name}</p>
                  <span>{assignee.email}</span>
                </div>
              </div>
            )}
            <div className="task-dates">
              <div>
                <label>Start Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <label>Due Date</label>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            </div>
          </section>
        </div>

        <div className="task-detail-grid">
          <section className="task-panel">
            <h2>Subtasks</h2>
            <div className="subtask-add">
              <input
                type="text"
                placeholder="Add a subtask..."
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
              />
              <button type="button" className="btn-secondary" onClick={handleAddSubtask}>
                Add
              </button>
            </div>
            <ul className="subtask-list">
              {subtasks.map((subtask) => (
                <li key={subtask.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={subtask.done}
                      onChange={async (e) => {
                        const nextDone = e.target.checked;
                        const updated = await updateSubtask(subtask.id, { done: nextDone });
                        setSubtasks((prev) =>
                          prev.map((st) => (st.id === subtask.id ? { ...st, ...updated } : st))
                        );
                      }}
                    />
                    <span className={subtask.done ? 'done' : ''}>{subtask.title}</span>
                  </label>
                  <button
                    type="button"
                    className="link-button"
                    onClick={async () => {
                      await deleteSubtask(subtask.id);
                      setSubtasks((prev) => prev.filter((st) => st.id !== subtask.id));
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="task-panel">
            <h2>Attachments</h2>
            <div className="attachment-upload">
              <input
                id="task-attachment"
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAddAttachment(file);
                }}
              />
              <label htmlFor="task-attachment">Upload file</label>
              <span>PDF, DOC, images - Max 2MB</span>
            </div>
            <ul className="attachment-list">
              {attachments.map((attachment) => (
                <li key={attachment.id}>
                  <a
                    href={
                      attachment.url
                        ? `${API_BASE}${attachment.url}`
                        : attachment.dataUrl || '#'
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {attachment.name}
                  </a>
                  <button
                    type="button"
                    className="link-button"
                    onClick={async () => {
                      await deleteAttachment(attachment.id);
                      setAttachments((prev) => prev.filter((att) => att.id !== attachment.id));
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
              {attachments.length === 0 && <li className="empty">No attachments yet.</li>}
            </ul>
          </section>
        </div>

        <div className="task-detail-footer">
          <button
            type="button"
            className="btn-danger"
            disabled={isDeletingTask}
            onClick={async () => {
              if (isDeletingTask) return;
              setIsDeletingTask(true);
              try {
                await deleteTask(task.id);
                navigate(`/projects/${project.id}/tasks`);
              } finally {
                setIsDeletingTask(false);
              }
            }}
          >
            {isDeletingTask ? 'Deleting...' : 'Delete Task'}
          </button>
        </div>

        <section className="activity-panel">
          <div className="activity-header">
            <h2>Activity</h2>
            <div className="activity-tabs">
              {(['all', 'comment', 'history', 'worklog'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`activity-tab ${activityTab === tab ? 'active' : ''}`}
                  onClick={() => setActivityTab(tab)}
                >
                  {tab === 'all' ? 'All' : tab === 'comment' ? 'Comments' : tab === 'history' ? 'History' : 'Work log'}
                </button>
              ))}
            </div>
          </div>

          <div className="activity-inputs">
            {(activityTab === 'all' || activityTab === 'comment') && (
              <div className="activity-box">
              <h3>Add Comment</h3>
              <textarea
                rows={3}
                placeholder="Write a comment..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <button type="button" className="btn-secondary" onClick={handleAddComment}>
                Post Comment
              </button>
              <div className="activity-inline-list">
                {commentEntries.length === 0 && <p className="activity-empty">No comments yet.</p>}
                {commentEntries.map((entry) => {
                  const author = users.find((u) => u.id === entry.authorId);
                  return (
                    <div key={entry.id} className="activity-inline-item">
                      <div className="activity-inline-head">
                        <strong>{author?.name ?? 'User'}</strong>
                        <span>{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>
                      <p>{entry.message}</p>
                    </div>
                  );
                })}
              </div>
            </div>
            )}
            {(activityTab === 'all' || activityTab === 'worklog') && (
              <div className="activity-box">
              <h3>Log Work</h3>
              <div className="worklog-row">
                <input
                  type="number"
                  min="0"
                  step="0.25"
                  inputMode="decimal"
                  className="worklog-hours-input"
                  placeholder="Hours"
                  value={workLogHours}
                  onChange={(e) => setWorkLogHours(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="What did you work on?"
                  value={workLogNote}
                  onChange={(e) => setWorkLogNote(e.target.value)}
                />
              </div>
              <div className="worklog-quick-hours">
                {QUICK_HOURS.map((hours) => (
                  <button
                    key={hours}
                    type="button"
                    className="worklog-chip"
                    onClick={() => setWorkLogHours(hours)}
                  >
                    {hours}h
                  </button>
                ))}
              </div>
              <button type="button" className="btn-secondary" onClick={handleAddWorkLog}>
                Add Work Log
              </button>
              <div className="activity-inline-list">
                {worklogEntries.length === 0 && <p className="activity-empty">No work logs yet.</p>}
                {worklogEntries.map((entry) => {
                  const author = users.find((u) => u.id === entry.authorId);
                  return (
                    <div key={entry.id} className="activity-inline-item">
                      <div className="activity-inline-head">
                        <strong>{author?.name ?? 'User'}</strong>
                        <span>{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>
                      <p>{entry.message}</p>
                    </div>
                  );
                })}
              </div>
            </div>
            )}
          </div>

          {(activityTab === 'all' || activityTab === 'history') && (
            <div className="activity-list">
            {historyEntries.length === 0 && (
              <p className="activity-empty">No activity yet.</p>
            )}
            {historyEntries.map((entry) => {
              const author = users.find((u) => u.id === entry.authorId);
              return (
                <div key={entry.id} className="activity-item">
                  <div className="activity-avatar">{author?.avatarLetter ?? '?'}</div>
                  <div className="activity-content">
                    <div className="activity-title">
                      <span>{author?.name ?? 'User'}</span>
                      <span className="activity-time">{new Date(entry.timestamp).toLocaleString()}</span>
                    </div>
                    <span className={`activity-badge ${entry.type}`}>{entry.type}</span>
                    <p>{entry.message}</p>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </section>
      </div>
    </Layout>
  );
}

