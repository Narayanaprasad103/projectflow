import { useRef, useState } from 'react';
import type { Task, Priority } from '../data/mockData';
import type { User } from '../data/mockData';
import './TaskCard.css';

interface TaskCardProps {
  task: Task;
  users: User[];
  isDragging?: boolean;
  onClick?: (task: Task) => void;
}

const priorityColors: Record<Priority, string> = {
  high: 'var(--color-priority-high)',
  medium: 'var(--color-priority-medium)',
  low: 'var(--color-priority-low)',
};

export function TaskCard({ task, users, isDragging = false, onClick }: TaskCardProps) {
  const assignee = task.assigneeId ? users.find((u) => u.id === task.assigneeId) : null;
  const isOverdue = task.dueDate === 'Feb 1'; // Could derive from actual date
  const cardRef = useRef<HTMLElement>(null);
  const [isDraggingLocal, setIsDraggingLocal] = useState(false);

  return (
    <article
      ref={cardRef}
      className={`task-card ${isDragging || isDraggingLocal ? 'dragging' : ''}`}
      data-task-id={task.id}
      draggable
      onDragStart={(e) => {
        setIsDraggingLocal(true);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
      }}
      onDragEnd={() => {
        setIsDraggingLocal(false);
      }}
      onClick={() => {
        if (isDraggingLocal) return;
        onClick?.(task);
      }}
    >
      <span className="task-key">{task.key}</span>
      <h3 className="task-title">{task.title}</h3>
      <p className="task-description">{task.description}</p>
      <div className="task-meta">
        <span
          className="task-priority"
          style={{ backgroundColor: priorityColors[task.priority] }}
        >
          {task.priority}
        </span>
        {assignee && (
          <span className="task-assignee">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            {assignee.name}
          </span>
        )}
        <span className={`task-due ${isOverdue ? 'overdue' : ''}`}>
          {isOverdue && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="due-icon">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          )}
          {!isOverdue && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="due-icon">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          )}
          {task.dueDate}
        </span>
      </div>
    </article>
  );
}
