import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useFeedback } from '../context/FeedbackContext';
import { apiFetch } from '../lib/api';
import './ProjectDashboard.css';

type ProjectRole = 'owner' | 'admin' | 'member' | 'viewer';

interface ProjectMember {
  id: string;
  name: string;
  email: string;
  avatarLetter: string;
  role: ProjectRole;
}

interface PendingInvite {
  id: string;
  email: string;
  role: Exclude<ProjectRole, 'owner'>;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  createdAt: string;
  expiresAt: string;
}

interface InviteApiResult {
  type: 'member_added' | 'invite_created';
  member?: ProjectMember;
  invite?: PendingInvite & { inviteLink?: string };
  emailDraft?: {
    to: string;
    subject: string;
    body: string;
    mailtoUrl: string;
  };
  emailDelivery?: {
    sent: boolean;
    provider: 'gmail' | 'mailto';
    error?: string;
  };
}

export function ProjectDashboard() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pushApiError, pushToast } = useFeedback();
  const { projects, tasks } = useData();
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [isLoadingAccess, setIsLoadingAccess] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<ProjectRole, 'owner'>>('member');
  const [inviteError, setInviteError] = useState('');

  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const projectTasks = tasks.filter((t) => t.projectId === project?.id);

  useEffect(() => {
    if (!project?.id) return;
    let cancelled = false;

    const loadAccess = async () => {
      setIsLoadingAccess(true);
      try {
        const [membersResponse, invitesResponse] = await Promise.all([
          apiFetch<ProjectMember[]>(`/projects/${project.id}/members`, { auth: true }),
          apiFetch<PendingInvite[]>(`/projects/${project.id}/invites`, { auth: true }),
        ]);
        if (cancelled) return;
        setMembers(membersResponse);
        setPendingInvites(invitesResponse);
      } catch (error) {
        if (!cancelled) {
          pushApiError(error);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingAccess(false);
        }
      }
    };

    void loadAccess();
    return () => {
      cancelled = true;
    };
  }, [project?.id, pushApiError]);

  const currentRole = members.find((member) => member.id === user?.id)?.role ?? null;
  const canInvite = currentRole === 'owner' || currentRole === 'admin';
  const roleHint = isLoadingAccess ? 'Checking access...' : (currentRole ? `Your role: ${currentRole}` : 'Role not resolved');

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project?.id) return;

    const email = inviteEmail.trim().toLowerCase();
    if (!email) {
      setInviteError('Enter an email address.');
      return;
    }

    setInviteError('');
    setIsInviting(true);
    try {
      const result = await apiFetch<InviteApiResult>(`/projects/${project.id}/invites`, {
        method: 'POST',
        auth: true,
        body: JSON.stringify({ email, role: inviteRole }),
      });

      if (result.type === 'member_added' && result.member) {
        const addedMember = result.member;
        setMembers((prev) => {
          const existing = prev.some((member) => member.id === addedMember.id);
          if (existing) {
            return prev.map((member) => (member.id === addedMember.id ? addedMember : member));
          }
          return [...prev, addedMember];
        });
        setPendingInvites((prev) => prev.filter((invite) => invite.email.toLowerCase() !== email));
        pushToast({ tone: 'success', message: 'User added to project and email draft prepared.' });
      }

      if (result.type === 'invite_created' && result.invite) {
        setPendingInvites((prev) => {
          const next = prev.filter((invite) => invite.id !== result.invite?.id && invite.email.toLowerCase() !== email);
          return [result.invite as PendingInvite, ...next];
        });
        pushToast({ tone: 'success', message: 'Invite created and email draft prepared.' });
      }

      if (result.emailDelivery?.provider === 'mailto' && result.emailDraft?.mailtoUrl) {
        window.location.href = result.emailDraft.mailtoUrl;
      } else if (result.emailDelivery?.provider === 'gmail' && result.emailDelivery.sent) {
        pushToast({ tone: 'success', message: 'Invite email sent through Gmail.' });
      } else if (result.emailDelivery?.error) {
        pushToast({ tone: 'warning', message: `Gmail send failed: ${result.emailDelivery.error}` });
      }

      setInviteEmail('');
      setInviteRole('member');
    } catch (error) {
      setInviteError(error instanceof Error ? error.message : 'Failed to send invite');
      pushApiError(error);
    } finally {
      setIsInviting(false);
    }
  };

  const stats = useMemo(() => {
    const now = new Date();
    const isDelayed = (dueDate?: string) => {
      if (!dueDate) return false;
      const parsed = new Date(dueDate);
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

          <section className="dashboard-panel access-panel">
            <h2>Team Access</h2>
            <form className="invite-form" onSubmit={handleInvite}>
              <input
                type="email"
                className="invite-input"
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                required
                disabled={!canInvite}
              />
              <select
                className="invite-select"
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value as Exclude<ProjectRole, 'owner'>)}
                disabled={!canInvite}
              >
                {currentRole === 'owner' && <option value="admin">Admin</option>}
                <option value="member">Member</option>
                <option value="viewer">Viewer</option>
              </select>
              <button type="submit" className="btn-primary" disabled={isInviting || !canInvite}>
                {isInviting ? 'Preparing...' : 'Invite by Email'}
              </button>
            </form>
            {!canInvite && (
              <p className="access-note">Only owner/admin can invite members by email.</p>
            )}
            <p className="access-note">{roleHint}</p>
            {inviteError && <p className="access-error">{inviteError}</p>}

            <div className="access-columns">
              <div>
                <h3>Members</h3>
                {isLoadingAccess && <p className="access-note">Loading access list...</p>}
                {!isLoadingAccess && members.length === 0 && <p className="access-note">No members yet.</p>}
                <ul className="access-list">
                  {members.map((member) => (
                    <li key={member.id} className="access-item">
                      <span>{member.name} ({member.email})</span>
                      <span className={`role-badge role-${member.role}`}>{member.role}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Pending Invites</h3>
                {!isLoadingAccess && pendingInvites.length === 0 && <p className="access-note">No pending invites.</p>}
                <ul className="access-list">
                  {pendingInvites.map((invite) => (
                    <li key={invite.id} className="access-item">
                      <span>{invite.email}</span>
                      <span className={`role-badge role-${invite.role}`}>{invite.role}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </Layout>
  );
}
