import { useState } from 'react';
import type { User } from '../data/mockData';
import { ModalPortal } from './ModalPortal';
import './Modal.css';

interface ProfileModalProps {
  user: User;
  onClose: () => void;
  onSave: (updates: Partial<Pick<User, 'name' | 'email' | 'avatarLetter'>>) => void;
}

export function ProfileModal({ user, onClose, onSave }: ProfileModalProps) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [avatarLetter, setAvatarLetter] = useState(user.avatarLetter);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const normalizedLetter = (avatarLetter.trim().charAt(0) || trimmedName.charAt(0) || 'U').toUpperCase();

    if (!trimmedName || !trimmedEmail) return;

    onSave({
      name: trimmedName,
      email: trimmedEmail,
      avatarLetter: normalizedLetter,
    });
    onClose();
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="profile-title">
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="profile-title" className="modal-title">Edit Profile</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal-form">
          <label className="modal-label">Name</label>
          <input
            type="text"
            className="modal-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />

          <label className="modal-label">Email</label>
          <input
            type="email"
            className="modal-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label className="modal-label">Avatar Letter</label>
          <input
            type="text"
            className="modal-input"
            value={avatarLetter}
            onChange={(e) => setAvatarLetter(e.target.value.toUpperCase().slice(0, 1))}
            maxLength={1}
            placeholder="A"
          />

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Changes
            </button>
          </div>
        </form>
        </div>
      </div>
    </ModalPortal>
  );
}
