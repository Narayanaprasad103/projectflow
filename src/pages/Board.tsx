import { useMemo, useState, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { ProjectHeader } from '../components/ProjectHeader';
import { KanbanBoard } from '../components/KanbanBoard';
import { CreateTaskModal } from '../components/CreateTaskModal';
import { ModalPortal } from '../components/ModalPortal';
import { useData } from '../context/DataContext';
import type { Task, TaskStatus, Priority } from '../data/mockData';
import './Board.css';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_WIDTH = 36;

type ScheduledTask = {
  task: Task;
  start: Date;
  end: Date;
};

function atStartOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toDateOrNull(value?: string) {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return atStartOfDay(parsed);

  const parsedWithYear = new Date(`${raw} ${new Date().getFullYear()}`);
  if (!Number.isNaN(parsedWithYear.getTime())) return atStartOfDay(parsedWithYear);

  return null;
}

function diffInDays(start: Date, end: Date) {
  return Math.round((atStartOfDay(end).getTime() - atStartOfDay(start).getTime()) / DAY_MS);
}

function formatAxisDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
}

function formatMonth(date: Date) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date);
}

function statusClass(status: TaskStatus) {
  if (status === 'in_progress') return 'status-progress';
  return `status-${status}`;
}

function GanttView({
  tasks,
  onTaskClick,
  onRequestDeleteTask,
}: {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onRequestDeleteTask: (task: Task) => void;
}) {
  const { scheduled, unscheduled, timelineStart, totalDays } = useMemo(() => {
    const scheduledTasks: ScheduledTask[] = [];
    const unscheduledTasks: Task[] = [];

    for (const task of tasks) {
      const parsedStart = toDateOrNull(task.startDate);
      const parsedEnd = toDateOrNull(task.dueDate);

      if (!parsedStart && !parsedEnd) {
        unscheduledTasks.push(task);
        continue;
      }

      const start = parsedStart ?? parsedEnd!;
      const end = parsedEnd ?? start;
      const normalized = start.getTime() <= end.getTime()
        ? { task, start, end }
        : { task, start: end, end: start };
      scheduledTasks.push(normalized);
    }

    scheduledTasks.sort((a, b) => a.start.getTime() - b.start.getTime());

    if (scheduledTasks.length === 0) {
      return {
        scheduled: scheduledTasks,
        unscheduled: unscheduledTasks,
        timelineStart: null as Date | null,
        totalDays: 0,
      };
    }

    const minDate = scheduledTasks.reduce(
      (min, item) => (item.start.getTime() < min.getTime() ? item.start : min),
      scheduledTasks[0].start,
    );
    const maxDate = scheduledTasks.reduce(
      (max, item) => (item.end.getTime() > max.getTime() ? item.end : max),
      scheduledTasks[0].end,
    );
    const paddedStart = new Date(minDate.getTime() - (2 * DAY_MS));
    const paddedEnd = new Date(maxDate.getTime() + (2 * DAY_MS));
    const days = Math.max(1, diffInDays(paddedStart, paddedEnd) + 1);

    return {
      scheduled: scheduledTasks,
      unscheduled: unscheduledTasks,
      timelineStart: paddedStart,
      totalDays: days,
    };
  }, [tasks]);

  if (scheduled.length === 0 && unscheduled.length === 0) {
    return (
      <div className="gantt-empty">
        <p>No tasks in this project yet.</p>
      </div>
    );
  }

  const timelineWidth = totalDays * DAY_WIDTH;
  const gridStyle: CSSProperties = { '--timeline-width': `${timelineWidth}px` } as CSSProperties;
  const dayTicks = timelineStart
    ? Array.from({ length: totalDays }, (_, index) => {
      const date = new Date(timelineStart.getTime() + (index * DAY_MS));
      return {
        key: date.toISOString(),
        day: date.getDate(),
      };
    })
    : [];

  const months = dayTicks.reduce<Array<{ label: string; start: number; span: number }>>((acc, _tick, idx) => {
    const labelDate = new Date(timelineStart!.getTime() + (idx * DAY_MS));
    const monthKey = `${labelDate.getFullYear()}-${labelDate.getMonth()}`;
    const previous = acc[acc.length - 1];
    if (!previous || previous.label !== monthKey) {
      acc.push({ label: monthKey, start: idx, span: 1 });
      return acc;
    }
    previous.span += 1;
    return acc;
  }, []).map((entry) => {
    const [year, month] = entry.label.split('-').map((value) => Number.parseInt(value, 10));
    return {
      ...entry,
      label: formatMonth(new Date(year, month, 1)),
    };
  });

  return (
    <div className="gantt-view">
      <div className="gantt-meta">
        <p>{scheduled.length} scheduled task(s)</p>
        {unscheduled.length > 0 && <p>{unscheduled.length} unscheduled task(s)</p>}
      </div>

      {scheduled.length > 0 && timelineStart && (
        <div className="gantt-scroll">
          <div className="gantt-grid" style={gridStyle}>
            <div className="gantt-header-row">
              <div className="gantt-task-col">Task</div>
              <div className="gantt-axis">
                <div className="gantt-months">
                  {months.map((month) => (
                    <div
                      key={`${month.label}-${month.start}`}
                      className="gantt-month"
                      style={{ width: `${month.span * DAY_WIDTH}px` }}
                    >
                      {month.label}
                    </div>
                  ))}
                </div>
                <div className="gantt-days">
                  {dayTicks.map((tick, idx) => (
                    <div key={`${tick.key}-${idx}`} className={`gantt-day ${tick.day === 1 ? 'month-start' : ''}`}>
                      {tick.day}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {scheduled.map(({ task, start, end }) => {
              const startOffsetDays = diffInDays(timelineStart, start);
              const durationDays = Math.max(1, diffInDays(start, end) + 1);
              return (
                <div key={task.id} className="gantt-row">
                  <div className="gantt-task-col gantt-task-cell">
                    <button
                      type="button"
                      className="gantt-open-btn"
                      onClick={() => onTaskClick(task)}
                      title={`${task.title} (${formatAxisDate(start)} - ${formatAxisDate(end)})`}
                    >
                      <strong>{task.title}</strong>
                      <span>{task.key} | {task.status.replace('_', ' ')}</span>
                    </button>
                    <button
                      type="button"
                      className="gantt-delete-btn"
                      onClick={() => onRequestDeleteTask(task)}
                    >
                      Delete
                    </button>
                  </div>
                  <div className="gantt-track">
                    <button
                      type="button"
                      className="gantt-track-hit"
                      aria-label={`Open task ${task.title}`}
                      onClick={() => onTaskClick(task)}
                    />
                    <div className="gantt-track-grid">
                      {dayTicks.map((tick, idx) => (
                        <span key={`${task.id}-${tick.key}-${idx}`} className={`gantt-grid-line ${tick.day === 1 ? 'month-start' : ''}`} />
                      ))}
                    </div>
                    <div
                      className={`gantt-bar ${statusClass(task.status)}`}
                      style={{
                        left: `${startOffsetDays * DAY_WIDTH}px`,
                        width: `${durationDays * DAY_WIDTH}px`,
                      }}
                    >
                      <span>{task.priority}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {unscheduled.length > 0 && (
        <div className="gantt-unscheduled">
          <h3>Unscheduled Tasks</h3>
          <ul>
            {unscheduled.map((task) => (
              <li key={task.id}>
                <div className="gantt-unscheduled-row">
                  <button type="button" className="gantt-unscheduled-open" onClick={() => onTaskClick(task)}>
                    <span>{task.title}</span>
                    <small>{task.key}</small>
                  </button>
                  <button
                    type="button"
                    className="gantt-delete-btn"
                    onClick={() => onRequestDeleteTask(task)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Board() {
  const { users, projects, tasks, addTask, deleteTask } = useData();
  const navigate = useNavigate();
  const { projectId } = useParams();
  const [selectedProjectId, setSelectedProjectId] = useState(projectId ?? '');
  const [view, setView] = useState<'board' | 'gantt'>('board');
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [pendingDeleteTask, setPendingDeleteTask] = useState<Task | null>(null);
  const [isDeletingTask, setIsDeletingTask] = useState(false);

  useEffect(() => {
    if (projectId && projectId !== selectedProjectId) {
      setSelectedProjectId(projectId);
      return;
    }
    if (!projectId && projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
    if (selectedProjectId && !projects.find((p) => p.id === selectedProjectId)) {
      setSelectedProjectId(projects[0]?.id ?? '');
    }
  }, [projects, selectedProjectId, projectId]);

  const project = projects.find((p) => p.id === selectedProjectId) ?? projects[0];

  const handleCreateTask = () => setShowCreateTask(true);
  const handleTaskOpen = (task: Task) => {
    navigate(`/projects/${task.projectId}/tasks/${task.id}`);
  };

  const handleAddTask = async (task: {
    title: string;
    description: string;
    projectId: string;
    status: TaskStatus;
    priority: Priority;
    assigneeId?: string;
    startDate?: string;
    dueDate: string;
  }) => {
    await addTask(task);
    setShowCreateTask(false);
  };

  if (projects.length === 0) {
    return (
      <Layout selectedProjectId="" onSelectProject={() => {}}>
        <div className="board-page">
          <div className="gantt-empty">
            <p>No projects yet. Use the + button in the sidebar to create one.</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      selectedProjectId={selectedProjectId}
      onSelectProject={(id) => {
        setSelectedProjectId(id);
        navigate(`/projects/${id}`);
      }}
    >
      <div className="board-page">
        <ProjectHeader
          project={project}
          view={view}
          onViewChange={setView}
          onCreateTask={handleCreateTask}
        />
        {view === 'board' ? (
          <KanbanBoard tasks={tasks} projectId={selectedProjectId} onTaskClick={handleTaskOpen} />
        ) : (
          <GanttView
            tasks={tasks.filter((task) => task.projectId === selectedProjectId)}
            onTaskClick={handleTaskOpen}
            onRequestDeleteTask={setPendingDeleteTask}
          />
        )}
      </div>
      {showCreateTask && (
        <CreateTaskModal
          projects={projects}
          users={users}
          defaultProjectId={selectedProjectId}
          onClose={() => setShowCreateTask(false)}
          onAdd={handleAddTask}
        />
      )}
      {pendingDeleteTask && (
        <ModalPortal>
          <div className="confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-task-title">
            <div className="confirm-modal">
              <h3 id="delete-task-title">Delete Task</h3>
              <p>Do you want to delete the task "{pendingDeleteTask.title}"?</p>
              <p className="confirm-warning">This action cannot be undone.</p>
              <div className="confirm-actions">
                <button type="button" className="btn-secondary" onClick={() => setPendingDeleteTask(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={isDeletingTask}
                  onClick={async () => {
                    if (isDeletingTask) return;
                    setIsDeletingTask(true);
                    try {
                      await deleteTask(pendingDeleteTask.id);
                      setPendingDeleteTask(null);
                    } finally {
                      setIsDeletingTask(false);
                    }
                  }}
                >
                  {isDeletingTask ? 'Deleting...' : 'Delete Task'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </Layout>
  );
}
