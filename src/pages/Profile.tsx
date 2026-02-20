import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import './Profile.css';

type SectionKey = 'profile' | 'settings' | 'tasks' | 'security' | 'activity' | 'help';

export function Profile() {
  const { user, logout, updateProfile } = useAuth();
  const { projects, tasks } = useData();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState<SectionKey>('profile');
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [avatarLetter, setAvatarLetter] = useState(user?.avatarLetter ?? '');
  const [saveError, setSaveError] = useState('');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [boardHints, setBoardHints] = useState(true);

  useEffect(() => {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setAvatarLetter(user?.avatarLetter ?? '');
  }, [user]);

  const myTasksCount = useMemo(() => {
    if (!user) return 0;
    return tasks.filter((task) => task.assigneeId === user.id).length;
  }, [tasks, user]);

  const myTasks = useMemo(() => {
    if (!user) return [];
    return tasks.filter((task) => task.assigneeId === user.id).slice(0, 8);
  }, [tasks, user]);

  const activityItems = useMemo(() => {
    if (!user) return [];
    const fromTaskActivity = tasks
      .flatMap((task) =>
        (task.activity ?? [])
          .filter((entry) => entry.authorId === user.id)
          .map((entry) => ({
            id: `${task.id}-${entry.id}`,
            label: entry.message,
            meta: `${task.key} | ${entry.timestamp}`,
          }))
      )
      .slice(0, 6);

    if (fromTaskActivity.length > 0) return fromTaskActivity;

    return myTasks.slice(0, 6).map((task) => ({
      id: `assigned-${task.id}`,
      label: `Assigned to task: ${task.title}`,
      meta: `${task.key} | ${task.status.replace('_', ' ')}`,
    }));
  }, [myTasks, tasks, user]);

  const openTasks = () => {
    if (projects.length === 0) {
      navigate('/');
      return;
    }
    navigate(`/projects/${projects[0].id}/tasks`);
  };

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const normalizedLetter = (avatarLetter.trim().charAt(0) || trimmedName.charAt(0) || 'U').toUpperCase();
    if (!trimmedName || !trimmedEmail) return;
    try {
      await updateProfile({
        name: trimmedName,
        email: trimmedEmail,
        avatarLetter: normalizedLetter,
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Failed to update profile');
    }
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'profile':
        return (
          <section className="profile-content-card">
            <h2>Profile</h2>
            <p className="profile-content-subtitle">Update your personal details.</p>
            <form className="profile-form" onSubmit={handleSaveProfile}>
              <label className="profile-label">Name</label>
              <input className="profile-input" value={name} onChange={(e) => setName(e.target.value)} required />

              <label className="profile-label">Email</label>
              <input className="profile-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />

              <label className="profile-label">Avatar Letter</label>
              <input
                className="profile-input"
                value={avatarLetter}
                onChange={(e) => setAvatarLetter(e.target.value.toUpperCase().slice(0, 1))}
                maxLength={1}
              />

              <div className="profile-actions">
                <button type="submit" className="btn-primary">Save Profile</button>
              </div>
              {saveError && <p className="task-empty">{saveError}</p>}
            </form>
          </section>
        );
      case 'settings':
        return (
          <section className="profile-content-card">
            <h2>Settings</h2>
            <p className="profile-content-subtitle">Preference options for your workspace.</p>
            <div className="setting-row">
              <div>
                <h3>Email Notifications</h3>
                <p>Receive updates for assigned tasks and comments.</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => setEmailNotifications((prev) => !prev)}>
                {emailNotifications ? 'Enabled' : 'Disabled'}
              </button>
            </div>
            <div className="setting-row">
              <div>
                <h3>Board Tips</h3>
                <p>Show helper hints while using the Kanban board.</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => setBoardHints((prev) => !prev)}>
                {boardHints ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </section>
        );
      case 'tasks':
        return (
          <section className="profile-content-card">
            <h2>My Tasks</h2>
            <p className="profile-content-subtitle">Tasks currently assigned to you.</p>
            <div className="profile-actions">
              <button type="button" className="btn-primary" onClick={openTasks}>Open Tasks Board</button>
            </div>
            <ul className="task-list">
              {myTasks.map((task) => (
                <li key={task.id} className="task-item">
                  <div>
                    <strong>{task.key}</strong> {task.title}
                  </div>
                  <span className="task-meta">{task.status.replace('_', ' ')} | {task.priority}</span>
                </li>
              ))}
              {myTasks.length === 0 && <li className="task-empty">No assigned tasks yet.</li>}
            </ul>
          </section>
        );
      case 'security':
        return (
          <section className="profile-content-card">
            <h2>Security</h2>
            <p className="profile-content-subtitle">Session and account protection details.</p>
            <div className="security-row">
              <span>Current Session</span>
              <strong>{sessionStorage.getItem('projectflow-token') ? 'Active' : 'Missing token'}</strong>
            </div>
            <div className="security-row">
              <span>Email Verification</span>
              <strong>Configured</strong>
            </div>
            <div className="profile-actions">
              <button type="button" className="btn-secondary" onClick={handleSignOut}>Sign Out of This Session</button>
            </div>
          </section>
        );
      case 'activity':
        return (
          <section className="profile-content-card">
            <h2>Activity Log</h2>
            <p className="profile-content-subtitle">Recent actions related to your account and tasks.</p>
            <ul className="activity-list">
              {activityItems.map((item) => (
                <li key={item.id} className="activity-item">
                  <p>{item.label}</p>
                  <span>{item.meta}</span>
                </li>
              ))}
              {activityItems.length === 0 && <li className="task-empty">No recent activity.</li>}
            </ul>
          </section>
        );
      case 'help':
        return (
          <section className="profile-content-card">
            <h2>Help</h2>
            <p className="profile-content-subtitle">Support and quick guidance.</p>
            <div className="help-item">
              <h3>How do I create a project?</h3>
              <p>Use the + button in the sidebar under PROJECTS.</p>
            </div>
            <div className="help-item">
              <h3>How do I move tasks?</h3>
              <p>Open the board and drag tasks between columns.</p>
            </div>
            <div className="help-item">
              <h3>Need direct support?</h3>
              <p>Email: support@projectflow.local</p>
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <Layout selectedProjectId="" onSelectProject={(id) => navigate(`/projects/${id}`)}>
      <div className="profile-page">
        <section className="profile-shell">
          <aside className="profile-card">
            <div className="profile-head">
              <div className="profile-avatar" aria-hidden>
                {user?.avatarLetter ?? '?'}
              </div>
              <div className="profile-user-meta">
                <h1>{user?.name ?? 'User'}</h1>
                <p>{user?.email ?? ''}</p>
              </div>
            </div>

            <div className="profile-divider" />

            <div className="profile-menu">
              <button type="button" className={`profile-item ${activeSection === 'profile' ? 'profile-item-active' : ''}`} onClick={() => setActiveSection('profile')}>
                <span className="profile-icon">P</span>
                <span>Profile</span>
              </button>
              <button type="button" className={`profile-item ${activeSection === 'settings' ? 'profile-item-active' : ''}`} onClick={() => setActiveSection('settings')}>
                <span className="profile-icon">S</span>
                <span>Settings</span>
              </button>
              <button type="button" className={`profile-item ${activeSection === 'tasks' ? 'profile-item-active' : ''}`} onClick={() => setActiveSection('tasks')}>
                <span className="profile-icon">T</span>
                <span>My Tasks</span>
                <span className="profile-badge">{myTasksCount}</span>
              </button>
            </div>

            <div className="profile-divider" />

            <div className="profile-menu">
              <button type="button" className={`profile-item ${activeSection === 'security' ? 'profile-item-active' : ''}`} onClick={() => setActiveSection('security')}>
                <span className="profile-icon">K</span>
                <span>Security</span>
              </button>
              <button type="button" className={`profile-item ${activeSection === 'activity' ? 'profile-item-active' : ''}`} onClick={() => setActiveSection('activity')}>
                <span className="profile-icon">L</span>
                <span>Activity Log</span>
              </button>
            </div>

            <div className="profile-divider" />

            <div className="profile-menu">
              <button type="button" className={`profile-item ${activeSection === 'help' ? 'profile-item-active' : ''}`} onClick={() => setActiveSection('help')}>
                <span className="profile-icon">H</span>
                <span>Help</span>
              </button>
            </div>

            <div className="profile-divider" />

            <div className="profile-menu">
              <button type="button" className="profile-item profile-signout" onClick={handleSignOut}>
                <span className="profile-icon">O</span>
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
          <div className="profile-content">{renderSection()}</div>
        </section>
      </div>
    </Layout>
  );
}
