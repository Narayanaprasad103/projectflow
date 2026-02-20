import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useFeedback } from '../context/FeedbackContext';
import { apiFetch } from '../lib/api';
import { Logo } from './Logo';
import { AddProjectModal } from './AddProjectModal';
import { ModalPortal } from './ModalPortal';
import './Sidebar.css';

interface SidebarProps {
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ selectedProjectId, onSelectProject, isCollapsed, onToggleCollapse }: SidebarProps) {
  const { user, logout } = useAuth();
  const { projects, addProject, deleteProject, updateProject } = useData();
  const { pushToast } = useFeedback();
  const navigate = useNavigate();
  const [showAddProject, setShowAddProject] = useState(false);
  const [editingProject, setEditingProject] = useState<import('../data/mockData').Project | null>(null);
  const [openMenuProjectId, setOpenMenuProjectId] = useState<string | null>(null);
  const [pendingDeleteProject, setPendingDeleteProject] = useState<import('../data/mockData').Project | null>(null);
  const [deleteProjectError, setDeleteProjectError] = useState('');
  const [isDeletingProject, setIsDeletingProject] = useState(false);

  useEffect(() => {
    const onDocClick = () => setOpenMenuProjectId(null);
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const handleAddProject = async (
    project: { name: string; key: string; tagColor: string; attachment?: { name: string; type: string; dataUrl: string } },
    invites: Array<{ email: string; role: 'admin' | 'member' | 'viewer' }> = [],
  ) => {
    const newProject = await addProject(project);
    const inviteFailures: string[] = [];

    if (invites.length > 0) {
      await Promise.all(
        invites.map(async (invite) => {
          try {
            await apiFetch(`/projects/${newProject.id}/invites`, {
              method: 'POST',
              auth: true,
              body: JSON.stringify(invite),
            });
          } catch {
            inviteFailures.push(invite.email);
          }
        }),
      );

      if (inviteFailures.length > 0) {
        pushToast({
          tone: 'warning',
          message: `Project created, but failed to invite: ${inviteFailures.join(', ')}`,
        });
      } else {
        pushToast({
          tone: 'success',
          message: `Project created and ${invites.length} invite(s) sent.`,
        });
      }
    }

    onSelectProject(newProject.id);
    setShowAddProject(false);
  };

  const handleUpdateProject = async (projectId: string, updates: { name: string; key: string; tagColor: string; attachment?: { name: string; type: string; dataUrl: string } }) => {
    await updateProject(projectId, updates);
    setEditingProject(null);
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      setIsDeletingProject(true);
      setDeleteProjectError('');
      const remaining = projects.filter((project) => project.id !== projectId);
      await deleteProject(projectId);
      if (projectId === selectedProjectId) {
        if (remaining[0]) {
          onSelectProject(remaining[0].id);
        } else {
          navigate('/projects');
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete project';
      setDeleteProjectError(message);
    } finally {
      setIsDeletingProject(false);
    }
  };

  return (
    <aside className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        {isCollapsed ? (
          <button
            type="button"
            className="sidebar-logo-button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <Logo size={40} showText={false} />
          </button>
        ) : (
          <>
            <Logo size={28} showText />
            <button
              type="button"
              className="sidebar-toggle"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
            >
              <span className="sidebar-toggle-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </span>
            </button>
          </>
        )}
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
              <div
                className={`project-row ${project.id === selectedProjectId ? 'active' : ''} ${openMenuProjectId === project.id ? 'menu-open' : ''}`}
              >
                <button
                  type="button"
                  className={`project-item ${project.id === selectedProjectId ? 'active' : ''}`}
                  onClick={() => onSelectProject(project.id)}
                  title={isCollapsed ? project.name : undefined}
                >
                  <span className="project-tag" style={{ backgroundColor: project.tagColor }}>
                    {isCollapsed ? project.key.slice(0, 3) : project.key}
                  </span>
                  {!isCollapsed && (
                    <span className="project-name">
                      <span className="project-name-text">{project.name}</span>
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
                {!isCollapsed && (
                  <div className="project-menu-wrap">
                    <button
                      type="button"
                      className="project-menu-btn"
                      aria-label={`Project options for ${project.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuProjectId((prev) => (prev === project.id ? null : project.id));
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <circle cx="12" cy="5" r="1.8" />
                        <circle cx="12" cy="12" r="1.8" />
                        <circle cx="12" cy="19" r="1.8" />
                      </svg>
                    </button>
                    {openMenuProjectId === project.id && (
                      <div className="project-menu" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="project-menu-edit"
                          onClick={() => {
                            setOpenMenuProjectId(null);
                            setEditingProject(project);
                          }}
                        >
                          Edit Project
                        </button>
                        <button
                          type="button"
                          className="project-menu-delete"
                          onClick={() => {
                            setOpenMenuProjectId(null);
                            setDeleteProjectError('');
                            setPendingDeleteProject(project);
                          }}
                        >
                          Delete Project
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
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
          <>
            <button type="button" className="btn-sign-out" onClick={() => navigate('/help')}>
              <span>Help</span>
            </button>
            <button type="button" className="btn-sign-out" onClick={handleSignOut}>
              <span>Sign Out</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </>
        )}
      </div>
      {showAddProject && (
        <AddProjectModal
          onClose={() => setShowAddProject(false)}
          onAdd={handleAddProject}
          existingKeys={projects.map((project) => project.key)}
        />
      )}
      {editingProject && (
        <AddProjectModal
          onClose={() => setEditingProject(null)}
          onAdd={handleAddProject}
          onUpdate={handleUpdateProject}
          project={editingProject}
          existingKeys={projects.filter((project) => project.id !== editingProject.id).map((project) => project.key)}
        />
      )}
      {pendingDeleteProject && (
        <ModalPortal>
          <div className="confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-project-title">
            <div className="confirm-modal">
              <h3 id="delete-project-title">Delete Project</h3>
              <p>Do you want to delete the project "{pendingDeleteProject.name}"?</p>
              <p className="confirm-warning">This will permanently delete all tasks in this project.</p>
              {deleteProjectError && <p className="confirm-warning">{deleteProjectError}</p>}
              <div className="confirm-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={isDeletingProject}
                  onClick={() => {
                    setDeleteProjectError('');
                    setPendingDeleteProject(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={isDeletingProject}
                  onClick={async () => {
                    const toDelete = pendingDeleteProject;
                    setPendingDeleteProject(null);
                    await handleDeleteProject(toDelete.id);
                  }}
                >
                  {isDeletingProject ? 'Deleting...' : 'Delete Project'}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </aside>
  );
}
