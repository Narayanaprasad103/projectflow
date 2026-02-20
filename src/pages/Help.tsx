import { Layout } from '../components/Layout';
import { useNavigate } from 'react-router-dom';
import './Help.css';

export function Help() {
  const navigate = useNavigate();
  return (
    <Layout selectedProjectId="" onSelectProject={(id) => navigate(`/projects/${id}`)}>
      <div className="help-page">
        <h1>Help and Support</h1>
        <p className="help-subtitle">Quick guidance for onboarding and day-to-day usage.</p>

        <section className="help-card">
          <h2>Getting Started</h2>
          <ol>
            <li>Create or select a project from the left sidebar.</li>
            <li>Use the board to create tasks and assign owners.</li>
            <li>Switch to Gantt for timeline planning.</li>
            <li>Open a task to add comments, work logs, and attachments.</li>
          </ol>
        </section>

        <section className="help-card">
          <h2>Collaboration</h2>
          <p>
            Project owners/admins can manage members and roles (admin/member/viewer) via project membership APIs.
          </p>
        </section>

        <section className="help-card">
          <h2>Support</h2>
          <p>For help requests, contact: <a href="mailto:support@projectflow.local">support@projectflow.local</a></p>
          <p>Include project key, task key, and a short repro when reporting issues.</p>
        </section>
      </div>
    </Layout>
  );
}

