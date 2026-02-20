import { useState } from 'react';
import type { Project } from '../data/mockData';
import { ModalPortal } from './ModalPortal';
import './Modal.css';

const TAG_COLORS = [
  '#0366d6',
  '#28a745',
  '#f9826c',
  '#6f42c1',
  '#ffc107',
  '#17a2b8',
  '#e83e8c',
  '#6c757d',
];

interface AddProjectModalProps {
  onClose: () => void;
  onAdd: (project: Omit<Project, 'id'>, invites?: ProjectInviteDraft[]) => Promise<void> | void;
  existingKeys: string[];
  project?: Project;
  onUpdate?: (projectId: string, updates: Omit<Project, 'id'>) => Promise<void> | void;
}

type ProjectInviteDraft = {
  email: string;
  role: 'admin' | 'member' | 'viewer';
};

function normalizeKey(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function deriveProjectKey(projectName: string, existingKeys: string[]) {
  const existing = new Set(existingKeys.map((key) => normalizeKey(key)));
  const words = projectName
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ''))
    .filter(Boolean);

  const initials = words.map((word) => word[0]).join('');
  const compact = words.join('');
  let seed = normalizeKey(`${initials}${compact}`);
  if (!seed) seed = 'PRJ000';
  const base = `${seed}XXXXXX`.slice(0, 6);

  if (!existing.has(base)) return base;

  const prefix = base.slice(0, 4);
  for (let i = 0; i < 36 * 36; i += 1) {
    const suffix = i.toString(36).toUpperCase().padStart(2, '0');
    const candidate = `${prefix}${suffix}`;
    if (!existing.has(candidate)) return candidate;
  }

  return base;
}

export function AddProjectModal({ onClose, onAdd, existingKeys, project, onUpdate }: AddProjectModalProps) {
  const isEdit = !!project;
  const [name, setName] = useState(project?.name ?? '');
  const [key, setKey] = useState(project?.key ?? '');
  const [isKeyManuallyEdited, setIsKeyManuallyEdited] = useState(!!project);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tagColor, setTagColor] = useState(project?.tagColor ?? TAG_COLORS[0]);
  const [attachment, setAttachment] = useState<Project['attachment'] | null>(project?.attachment ?? null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<ProjectInviteDraft['role']>('member');
  const [inviteDrafts, setInviteDrafts] = useState<ProjectInviteDraft[]>([]);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const handleAddInviteDraft = () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!email) {
      setInviteError('Enter an email address to add invite.');
      return;
    }

    const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!isEmailValid) {
      setInviteError('Enter a valid email address.');
      return;
    }

    if (inviteDrafts.some((draft) => draft.email === email)) {
      setInviteError('This email is already added.');
      return;
    }

    setInviteError(null);
    setInviteDrafts((prev) => [...prev, { email, role: inviteRole }]);
    setInviteEmail('');
    setInviteRole('member');
  };

  const handleNameChange = (value: string) => {
    setName(value);
    setKeyError(null);
    if (!isKeyManuallyEdited) {
      setKey(deriveProjectKey(value, existingKeys));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);
    setKeyError(null);

    const trimmedName = name.trim();
    const autoKey = deriveProjectKey(trimmedName, existingKeys);
    const manualKey = normalizeKey(key.trim()).slice(0, 6);
    const trimmedKey = isKeyManuallyEdited ? manualKey : autoKey;
    if (!trimmedName) return;

    if (!/^[A-Z0-9]{6}$/.test(trimmedKey)) {
      setKeyError('Project key must be exactly 6 alphanumeric characters.');
      return;
    }

    if (isKeyManuallyEdited && existingKeys.some((existing) => normalizeKey(existing) === trimmedKey)) {
      setKeyError('Project key already exists. Please use a unique key.');
      return;
    }

    try {
      setIsSubmitting(true);
      if (isEdit && project && onUpdate) {
        await onUpdate(project.id, { name: trimmedName, key: trimmedKey, tagColor, attachment: attachment ?? undefined });
      } else {
        await onAdd({ name: trimmedName, key: trimmedKey, tagColor, attachment: attachment ?? undefined }, inviteDrafts);
      }
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : (isEdit ? 'Failed to update project' : 'Failed to create project');
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="add-project-title">
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="add-project-title" className="modal-title">{isEdit ? 'Edit Project' : 'New Project'}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close" disabled={isSubmitting}>
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal-form">
          <label className="modal-label">Project Name</label>
          <input
            type="text"
            className="modal-input"
            placeholder="e.g. Website Redesign"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            onBlur={() => {
              if (!isKeyManuallyEdited) {
                setKey(deriveProjectKey(name, existingKeys));
              }
            }}
            autoFocus
            required
          />
          <label className="modal-label">Project Key</label>
          <input
            type="text"
            className="modal-input"
            placeholder="e.g. WEB001"
            value={key}
            onChange={(e) => {
              setIsKeyManuallyEdited(true);
              setKeyError(null);
              setKey(normalizeKey(e.target.value).slice(0, 6));
            }}
            maxLength={6}
          />
          {keyError && (
            <div style={{ fontSize: 13, color: 'var(--color-priority-high)' }}>
              {keyError}
            </div>
          )}
          <label className="modal-label">Tag Color</label>
          <div className="color-picker">
            {TAG_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={`color-swatch ${tagColor === color ? 'active' : ''}`}
                style={{ backgroundColor: color }}
                onClick={() => setTagColor(color)}
                aria-label={`Color ${color}`}
              />
            ))}
          </div>
          <label className="modal-label">Attachment (optional)</label>
          <div className="file-input">
            <input
              id="project-attachment"
              type="file"
              className="file-input-native"
              accept="image/*,application/pdf,.doc,.docx,.txt"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setAttachmentError(null);
                if (!file) {
                  setAttachment(null);
                  return;
                }
                // Keep it lightweight for localStorage
                const maxBytes = 2 * 1024 * 1024; // 2MB
                if (file.size > maxBytes) {
                  setAttachment(null);
                  setAttachmentError('File is too large (max 2MB).');
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                  if (!dataUrl) {
                    setAttachment(null);
                    setAttachmentError('Could not read file.');
                    return;
                  }
                  setAttachment({ name: file.name, type: file.type || 'application/octet-stream', dataUrl });
                };
                reader.onerror = () => {
                  setAttachment(null);
                  setAttachmentError('Could not read file.');
                };
                reader.readAsDataURL(file);
              }}
            />
            <label htmlFor="project-attachment" className="file-input-label">
              <span className="file-input-button">Choose File</span>
              <span className="file-input-name">
                {attachment ? attachment.name : 'No file selected'}
              </span>
            </label>
            <p className="file-input-hint">PNG, JPG, PDF, DOC, TXT - Max 2MB</p>
          </div>
          {attachment && (
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              Attached: <strong>{attachment.name}</strong>
            </div>
          )}
          {attachmentError && (
            <div style={{ fontSize: 13, color: 'var(--color-priority-high)' }}>
              {attachmentError}
            </div>
          )}
          {!isEdit && (
            <div className="team-access-block">
              <h3 className="modal-subtitle">Team Access</h3>
              <div className="invite-inline-row">
                <input
                  type="email"
                  className="modal-input"
                  placeholder="teammate@company.com"
                  value={inviteEmail}
                  onChange={(e) => {
                    setInviteError(null);
                    setInviteEmail(e.target.value);
                  }}
                />
                <select
                  className="modal-input modal-select invite-role-select"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as ProjectInviteDraft['role'])}
                >
                  <option value="member">Member</option>
                  <option value="viewer">Viewer</option>
                  <option value="admin">Admin</option>
                </select>
                <button type="button" className="btn-secondary" onClick={handleAddInviteDraft}>
                  Add
                </button>
              </div>
              {inviteError && <div className="inline-error">{inviteError}</div>}
              <p className="inline-note">Invites will be sent automatically after project creation.</p>
              {inviteDrafts.length > 0 && (
                <ul className="invite-draft-list">
                  {inviteDrafts.map((draft) => (
                    <li key={`${draft.email}-${draft.role}`} className="invite-draft-item">
                      <span>{draft.email}</span>
                      <span className="invite-role-badge">{draft.role}</span>
                      <button
                        type="button"
                        className="invite-remove"
                        onClick={() => setInviteDrafts((prev) => prev.filter((item) => item.email !== draft.email))}
                        aria-label={`Remove invite for ${draft.email}`}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {submitError && (
            <div style={{ fontSize: 13, color: 'var(--color-priority-high)' }}>
              {submitError}
            </div>
          )}
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
        </div>
      </div>
    </ModalPortal>
  );
}


