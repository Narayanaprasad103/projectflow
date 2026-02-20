import { useState } from 'react';
import { TaskCard } from './TaskCard';
import { statusColumns } from '../data/mockData';
import { useData } from '../context/DataContext';
import type { TaskStatus } from '../data/mockData';
import './KanbanBoard.css';

interface KanbanBoardProps {
  tasks: import('../data/mockData').Task[];
  projectId: string;
  onTaskClick?: (task: import('../data/mockData').Task) => void;
}

export function KanbanBoard({ tasks, projectId, onTaskClick }: KanbanBoardProps) {
  const { users, updateTask } = useData();
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const projectTasks = tasks.filter((t) => t.projectId === projectId);

  const getTasksByStatus = (status: TaskStatus) =>
    projectTasks.filter((t) => t.status === status);

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(status);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) {
      const task = projectTasks.find((t) => t.id === taskId);
      if (task && task.status !== targetStatus) {
        updateTask(taskId, { status: targetStatus });
      }
    }
    setDragOverColumn(null);
  };

  return (
    <div className="kanban-board">
      {statusColumns.map((col) => {
        const columnTasks = getTasksByStatus(col.id);
        const isDragOver = dragOverColumn === col.id;
        return (
          <section
            key={col.id}
            className={`kanban-column ${isDragOver ? 'drag-over' : ''}`}
            onDragOver={(e) => handleDragOver(e, col.id)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, col.id)}
          >
            <div
              className="kanban-column-header"
              style={{ backgroundColor: col.color }}
            >
              <span className="column-title">{col.label}</span>
              <span className="column-count">{columnTasks.length}</span>
            </div>
            <div className="kanban-column-cards">
              {columnTasks.map((task) => (
                <TaskCard key={task.id} task={task} users={users} onClick={onTaskClick} />
              ))}
              {isDragOver && (
                <div className="drop-indicator" />
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
