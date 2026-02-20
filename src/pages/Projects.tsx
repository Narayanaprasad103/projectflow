import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useData } from '../context/DataContext';
import './Projects.css';

export function Projects() {
  const { projects } = useData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      return localStorage.getItem('projectflow-onboarding-seen') !== '1';
    } catch {
      return true;
    }
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) =>
      [project.name, project.key].some((value) => value.toLowerCase().includes(q))
    );
  }, [projects, query]);

  return (
    <Layout selectedProjectId="" onSelectProject={(id) => navigate(`/projects/${id}`)}>
      <div className="projects-page">
        {showOnboarding && (
          <div className="projects-onboarding">
            <div>
              <h2>Welcome to ProjectFlow</h2>
              <p>Create projects, track tasks, and collaborate with your team.</p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setShowOnboarding(false);
                try {
                  localStorage.setItem('projectflow-onboarding-seen', '1');
                } catch {
                  // ignore
                }
              }}
            >
              Got it
            </button>
          </div>
        )}
        <header className="projects-hero">
          <div>
            <h1>Planning Projects</h1>
            <p>Select a project to view and manage its tasks.</p>
          </div>
          <div className="projects-search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="search"
              placeholder="Search projects by name or key..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </header>

        <div className="projects-grid">
          {filtered.map((project) => (
            <button
              type="button"
              key={project.id}
              className="project-card"
              onClick={() => navigate(`/projects/${project.id}`)}
            >
              <div className="project-card-top">
                <div className="project-card-icon" style={{ backgroundColor: project.tagColor }}>
                  {project.key}
                </div>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </div>
              <h3>{project.name}</h3>
              <p>Project key: {project.key}</p>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="projects-empty">
              <p>No projects match your search.</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
