export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarLetter: string;
}

export interface Task {
  id: string;
  key: string;
  title: string;
  description: string;
  details?: string;
  status: TaskStatus;
  priority: Priority;
  assigneeId?: string;
  startDate?: string;
  dueDate: string;
  projectId: string;
  subtasks?: Subtask[];
  attachments?: TaskAttachment[];
  activity?: TaskActivity[];
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
  description?: string;
  dueDate?: string;
}

export interface TaskAttachment {
  id: string;
  name: string;
  type: string;
  dataUrl?: string;
  url?: string;
}

export type ActivityType = 'history' | 'comment' | 'worklog';

export interface TaskActivity {
  id: string;
  type: ActivityType;
  authorId: string;
  message: string;
  timestamp: string;
}

export interface Project {
  id: string;
  key: string;
  name: string;
  tagColor: string;
  attachment?: {
    name: string;
    type: string;
    dataUrl: string;
  };
}

export const demoUser: User = {
  id: '1',
  name: 'demo',
  email: 'demo@projectflow.com',
  avatarLetter: 'D',
};

export const users: User[] = [
  demoUser,
  { id: '2', name: 'John Doe', email: 'john@example.com', avatarLetter: 'J' },
  { id: '3', name: 'Sarah Chen', email: 'sarah@example.com', avatarLetter: 'S' },
];

export const projects: Project[] = [
  { id: '1', key: 'WEB', name: 'Website Redesign', tagColor: '#0366d6' },
  { id: '2', key: 'MOB', name: 'Mobile App', tagColor: '#28a745' },
  { id: '3', key: 'MKT', name: 'Marketing Campaign', tagColor: '#f9826c' },
];

export const tasks: Task[] = [
  {
    id: 't1',
    key: 'WEB-1',
    title: 'Design new landing page',
    description: 'Create mockups for the new landing page with modern design',
    status: 'in_progress',
    priority: 'high',
    assigneeId: '3',
    dueDate: 'Feb 1',
    projectId: '1',
  },
  {
    id: 't2',
    key: 'WEB-2',
    title: 'Implement authentication',
    description: 'Set up user authentication with OAuth providers',
    status: 'todo',
    priority: 'high',
    assigneeId: '2',
    dueDate: 'Feb 10',
    projectId: '1',
  },
  {
    id: 't3',
    key: 'WEB-3',
    title: 'Setup CI/CD pipeline',
    description: 'Configure automated testing and deployment',
    status: 'backlog',
    priority: 'medium',
    dueDate: 'Feb 15',
    projectId: '1',
  },
];

export const statusColumns: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'backlog', label: 'Backlog', color: 'var(--color-backlog)' },
  { id: 'todo', label: 'To Do', color: 'var(--color-todo)' },
  { id: 'in_progress', label: 'In Progress', color: 'var(--color-progress)' },
  { id: 'done', label: 'Done', color: 'var(--color-done)' },
];
