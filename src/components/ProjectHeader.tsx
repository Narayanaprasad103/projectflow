import { useState } from 'react';
import type { Project } from '../data/mockData';
import './ProjectHeader.css';

interface ProjectHeaderProps {
  project: Project;
  view: 'board' | 'gantt';
  onViewChange: (view: 'board' | 'gantt') => void;
  onCreateTask: () => void;
}

export function ProjectHeader({ project, view, onViewChange, onCreateTask }: ProjectHeaderProps) {
  const [search, setSearch] = useState('');

  return (
    <header className="project-header">
      <div className="header-top">
        <div className="project-info">
          <h1 className="project-title">{project.name}</h1>
          <p className="project-key">Project Key: {project.key}</p>
        </div>
        <div className="header-actions">
          <div className="view-toggle">
            <button
              type="button"
              className={`view-btn ${view === 'board' ? 'active' : ''}`}
              onClick={() => onViewChange('board')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
              Board
            </button>
            <button
              type="button"
              className={`view-btn ${view === 'gantt' ? 'active' : ''}`}
              onClick={() => onViewChange('gantt')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="4" y1="8" x2="20" y2="8" />
                <line x1="4" y1="16" x2="14" y2="16" />
                <rect x="6" y="6" width="4" height="4" rx="1" />
                <rect x="6" y="14" width="8" height="4" rx="1" />
              </svg>
              Gantt
            </button>
          </div>
          <button type="button" className="btn-create-task" onClick={onCreateTask}>
            + Create Task
          </button>
        </div>
      </div>

      <div className="header-filters">
        <div className="search-wrap">
          <svg className="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="search"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="filter-group">
          <button type="button" className="filter-btn" aria-label="Filter">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
          </button>
          <select className="filter-select" aria-label="Priority">
            <option>All Priorities</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
          <select className="filter-select" aria-label="Assignee">
            <option>All Assignees</option>
          </select>
        </div>
      </div>
    </header>
  );
}
