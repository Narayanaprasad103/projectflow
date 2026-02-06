import { useState } from 'react';
import type { Project } from '../data/mockData';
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
  onAdd: (project: Omit<Project, 'id'>) => void;
}

export function AddProjectModal({ onClose, onAdd }: AddProjectModalProps) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [tagColor, setTagColor] = useState(TAG_COLORS[0]);
  const [attachment, setAttachment] = useState<Project['attachment'] | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!key || key === name.slice(0, 3).toUpperCase()) {
      setKey(value.slice(0, 4).toUpperCase().replace(/\s/g, '') || '');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedKey = key.trim().toUpperCase() || trimmedName.slice(0, 3).toUpperCase();
    if (!trimmedName) return;
    onAdd({ name: trimmedName, key: trimmedKey, tagColor, attachment: attachment ?? undefined });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="add-project-title">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="add-project-title" className="modal-title">New Project</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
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
            autoFocus
            required
          />
          <label className="modal-label">Project Key</label>
          <input
            type="text"
            className="modal-input"
            placeholder="e.g. WEB"
            value={key}
            onChange={(e) => setKey(e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 6))}
            maxLength={6}
          />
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
            <p className="file-input-hint">PNG, JPG, PDF, DOC, TXT · Max 2MB</p>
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
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
