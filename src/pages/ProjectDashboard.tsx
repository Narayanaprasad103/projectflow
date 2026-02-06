import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useData } from '../context/DataContext';
import './ProjectDashboard.css';

export function ProjectDashboard() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { projects, tasks } = useData();

  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const projectTasks = tasks.filter((t) => t.projectId === project?.id);

  const stats = useMemo(() => {
    const now = new Date();
    const isDelayed = (dueDate?: string) => {
      if (!dueDate) return false;
      const parsed = new Date(`${dueDate} ${now.getFullYear()}`);
      if (Number.isNaN(parsed.getTime())) return false;
      return parsed < new Date(now.getFullYear(), now.getMonth(), now.getDate());
    };

    const completed = projectTasks.filter((t) => t.status === 'done').length;
    const delayed = projectTasks.filter((t) => t.status !== 'done' && isDelayed(t.dueDate)).length;
    const pending = projectTasks.filter((t) => t.status !== 'done' && !isDelayed(t.dueDate)).length;

    return { completed, pending, delayed };
  }, [projectTasks]);

  if (!project) {
    return (
      <Layout selectedProjectId="" onSelectProject={(id) => navigate(`/projects/${id}`)}>
        <div className="project-dashboard">
          <p>Project not found.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      selectedProjectId={project.id}
      onSelectProject={(id) => navigate(`/projects/${id}`)}
    >
      <div className="project-dashboard">
        <header className="dashboard-header">
          <div>
            <h1>{project.name}</h1>
            <p>Project dashboard overview</p>
          </div>
          <div className="dashboard-actions">
            <button type="button" className="btn-secondary" onClick={() => navigate(`/projects/${project.id}/tasks`)}>
              View Tasks
            </button>
            <button type="button" className="btn-primary" onClick={() => navigate(`/projects/${project.id}/tasks`)}>
              Open Board
            </button>
          </div>
        </header>

        <div className="dashboard-cards">
          <div className="dashboard-card">
            <div className="card-dot" style={{ backgroundColor: 'var(--color-done)' }} />
            <div>
              <p>Completed</p>
              <h3>{stats.completed}</h3>
            </div>
          </div>
          <div className="dashboard-card">
            <div className="card-dot" style={{ backgroundColor: 'var(--color-progress)' }} />
            <div>
              <p>Pending</p>
              <h3>{stats.pending}</h3>
            </div>
          </div>
          <div className="dashboard-card">
            <div className="card-dot" style={{ backgroundColor: 'var(--color-priority-high)' }} />
            <div>
              <p>Delayed</p>
              <h3>{stats.delayed}</h3>
            </div>
          </div>
        </div>

        <div className="dashboard-grid">
          <section className="dashboard-panel">
            <h2>Task Progress</h2>
            <div className="progress-list">
              <div className="progress-row">
                <span>Completed</span>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: projectTasks.length ? `${(stats.completed / projectTasks.length) * 100}%` : '0%', backgroundColor: 'var(--color-done)' }}
                  />
                </div>
                <span>{stats.completed}</span>
              </div>
              <div className="progress-row">
                <span>Pending</span>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: projectTasks.length ? `${(stats.pending / projectTasks.length) * 100}%` : '0%', backgroundColor: 'var(--color-progress)' }}
                  />
                </div>
                <span>{stats.pending}</span>
              </div>
              <div className="progress-row">
                <span>Delayed</span>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: projectTasks.length ? `${(stats.delayed / projectTasks.length) * 100}%` : '0%', backgroundColor: 'var(--color-priority-high)' }}
                  />
                </div>
                <span>{stats.delayed}</span>
              </div>
            </div>
          </section>

          <section className="dashboard-panel">
            <h2>Gantt Preview</h2>
            <div className="gantt-preview">
              <p>Gantt view for this project will render here.</p>
            </div>
          </section>
        </div>
      </div>
    </Layout>
  );
}
