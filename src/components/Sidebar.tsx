import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { Logo } from './Logo';
import { AddProjectModal } from './AddProjectModal';
import './Sidebar.css';

interface SidebarProps {
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ selectedProjectId, onSelectProject, isCollapsed, onToggleCollapse }: SidebarProps) {
  const { user, logout } = useAuth();
  const { projects, addProject } = useData();
  const navigate = useNavigate();
  const [showAddProject, setShowAddProject] = useState(false);

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const handleAddProject = async (project: { name: string; key: string; tagColor: string; attachment?: { name: string; type: string; dataUrl: string } }) => {
    const newProject = await addProject(project);
    onSelectProject(newProject.id);
    setShowAddProject(false);
  };

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        <Logo size={28} showText={!isCollapsed} />
        <button
          type="button"
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span className="sidebar-toggle-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {isCollapsed ? (
                <path d="M9 18l6-6-6-6" />
              ) : (
                <path d="M15 18l-6-6 6-6" />
              )}
            </svg>
          </span>
        </button>
      </div>

      <div className="sidebar-projects">
        {!isCollapsed && (
          <div className="projects-header">
            <span className="projects-title">PROJECTS</span>
            <button type="button" className="btn-add-project" aria-label="Add project" onClick={() => setShowAddProject(true)}>
              +
            </button>
          </div>
        )}
        {isCollapsed && (
          <button
            type="button"
            className="btn-add-project-icon"
            aria-label="Add project"
            onClick={() => setShowAddProject(true)}
            title="Add Project"
          >
            +
          </button>
        )}
        <ul className="projects-list">
          {projects.map((project) => (
            <li key={project.id}>
              <button
                type="button"
                className={`project-item ${project.id === selectedProjectId ? 'active' : ''}`}
                onClick={() => onSelectProject(project.id)}
                title={isCollapsed ? project.name : undefined}
              >
                <span className="project-tag" style={{ backgroundColor: project.tagColor }}>
                  {project.key}
                </span>
                {!isCollapsed && (
                  <span className="project-name">
                    {project.name}
                    {project.attachment && (
                      <a
                        className="project-attachment"
                        href={project.attachment.dataUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={`Open attachment: ${project.attachment.name}`}
                        aria-label={`Open attachment: ${project.attachment.name}`}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.19 9.19a2 2 0 0 1-2.83-2.83l8.48-8.48" />
                        </svg>
                      </a>
                    )}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="sidebar-user">
        <div className="user-header">
          <button
            type="button"
            className="avatar avatar-button"
            aria-label="Open profile page"
            title="Open Profile"
            onClick={() => navigate('/profile')}
          >
            {user?.avatarLetter ?? '?'}
          </button>
          <div className="user-meta">
            <p className="user-name">{user?.name ?? 'User'}</p>
            <p className="user-email">{user?.email ?? ''}</p>
          </div>
        </div>
        {isCollapsed ? (
          <button type="button" className="btn-sign-out-icon" onClick={handleSignOut} aria-label="Sign out">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        ) : (
          <button type="button" className="btn-sign-out" onClick={handleSignOut}>
            <span>Sign Out</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        )}
      </div>
      {showAddProject && (
        <AddProjectModal
          onClose={() => setShowAddProject(false)}
          onAdd={handleAddProject}
        />
      )}
    </aside>
  );
}
