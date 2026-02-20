import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Project, User } from '../data/mockData';
import { CreateTaskModal } from './CreateTaskModal';

const projects: Project[] = [
  { id: 'p1', key: 'PRJ001', name: 'Project One', tagColor: '#0366d6' },
];

const users: User[] = [
  { id: 'u1', name: 'Alex', email: 'alex@test.local', avatarLetter: 'A' },
];

describe('CreateTaskModal flow', () => {
  it('creates a task from modal', async () => {
    const onAdd = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <CreateTaskModal
        projects={projects}
        users={users}
        defaultProjectId="p1"
        onClose={onClose}
        onAdd={onAdd}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Task title'), { target: { value: 'New Task' } });
    const dueDateInput = document.querySelectorAll<HTMLInputElement>('input[type="date"]')[1];
    if (dueDateInput) {
      fireEvent.change(dueDateInput, { target: { value: '2026-12-31' } });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));

    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalled();
  });

  it('deletes in edit mode', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <CreateTaskModal
        projects={projects}
        users={users}
        defaultProjectId="p1"
        task={{
          id: 't1',
          key: 'PRJ001-1',
          title: 'Existing Task',
          description: '',
          status: 'todo',
          priority: 'medium',
          dueDate: '2026-12-31',
          projectId: 'p1',
        }}
        onClose={onClose}
        onDelete={onDelete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith('t1'));
    expect(onClose).toHaveBeenCalled();
  });
});
