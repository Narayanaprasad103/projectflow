import React, { useState } from 'react';

const LoginPage: React.FC<{ onLogin: (email: string, password: string) => void }> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <div className="flex items-center justify-center h-screen">
      <div className="bg-white p-6 rounded shadow-md w-full max-w-sm">
        <h2 className="text-xl font-semibold mb-4">Sign in</h2>
        <input
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Email"
          className="w-full mb-2 p-2 border rounded"
        />
        <input
          type="password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full mb-4 p-2 border rounded"
        />
        <div className="flex justify-end">
          <button
            onClick={() => onLogin(email, password)}
            className="px-4 py-2 bg-blue-500 text-white rounded"
          >
            Login
          </button>
        </div>
      </div>
    </div>
  );
};

const Header: React.FC<any> = ({
  project,
  onCreateTask,
  searchQuery,
  onSearchChange,
  filterPriority,
  onFilterPriorityChange,
  filterAssignee,
  onFilterAssigneeChange,
  assignees,
  viewMode,
  onViewModeChange,
}) => {
  return (
    <header className="flex items-center justify-between p-4 bg-white border-b">
      <div className="flex items-center space-x-4">
        <div className="text-lg font-semibold">{project?.name}</div>
        <button onClick={onCreateTask} className="px-3 py-1 bg-blue-500 text-white rounded">New Task</button>
      </div>
      <div className="flex items-center space-x-2">
        <input
          value={searchQuery}
          onChange={e => onSearchChange(e.target.value)}
          placeholder="Search"
          className="p-2 border rounded"
        />
        <select
          value={filterPriority}
          onChange={e => onFilterPriorityChange(e.target.value)}
          className="p-2 border rounded"
        >
          <option value="all">All</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <select
          value={filterAssignee}
          onChange={e => onFilterAssigneeChange(e.target.value)}
          className="p-2 border rounded"
        >
          <option value="all">All</option>
          {assignees && assignees.map((a: any) => <option key={a} value={a}>{a}</option>)}
        </select>
        <div className="flex items-center space-x-1">
          <button
            onClick={() => onViewModeChange('board')}
            className={`px-2 py-1 border rounded ${viewMode === 'board' ? 'bg-gray-100' : ''}`}
          >
            Board
          </button>
          <button
            onClick={() => onViewModeChange('gantt')}
            className={`px-2 py-1 border rounded ${viewMode === 'gantt' ? 'bg-gray-100' : ''}`}
          >
            Gantt
          </button>
        </div>
      </div>
    </header>
  );
};

/* Inline GanttView component to avoid missing external module */
const GanttView: React.FC<{
  tasks: Task[];
  onEditTask: (task: Task) => void;
  project: Project;
}> = ({ tasks, onEditTask, project }) => {
  return (
    <main className="flex-1 p-4 overflow-auto">
      <h3 className="text-lg font-semibold mb-2">Gantt View - {project.name}</h3>
      <ul>
        {tasks.map(t => (
          <li key={t.id} className="mb-2 p-2 border rounded">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">{t.title}</div>
                <div className="text-xs text-gray-500">
                  {t.startDate ? t.startDate.toDateString() : 'No start'} — {t.dueDate ? t.dueDate.toDateString() : 'No due'}
                </div>
              </div>
              <div>
                <button onClick={() => onEditTask(t)} className="text-sm text-blue-600">Edit</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
};

const BoardView: React.FC<{
  tasks: Task[];
  onMoveTask: (taskId: string, newStatus: Task['status']) => void;
  onEditTask: (task: Task) => void;
  project: Project;
}> = ({ tasks, onMoveTask, onEditTask, project }) => {
  const statuses: Task['status'][] = ['backlog', 'todo', 'in-progress', 'done'];
  const labels: Record<Task['status'], string> = {
    backlog: 'Backlog',
    todo: 'To Do',
    'in-progress': 'In Progress',
    done: 'Done',
  };

  return (
    <main className="flex-1 p-4 overflow-auto">
      <div className="grid grid-cols-4 gap-4">
        {statuses.map(status => (
          <section key={status} className="bg-white p-3 rounded shadow-sm">
            <h3 className="font-semibold mb-2">{labels[status]}</h3>
            <ul>
              {tasks
                .filter(t => t.status === status && t.projectId === project.id)
                .map(t => (
                  <li key={t.id} className="mb-2 p-2 border rounded">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{t.title}</div>
                        <div className="text-xs text-gray-500">{t.assignee || 'Unassigned'}</div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => onEditTask(t)}
                          className="text-sm text-blue-600"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex space-x-1">
                      {statuses
                        .filter(s => s !== status)
                        .map(s => (
                          <button
                            key={s}
                            onClick={() => onMoveTask(t.id, s)}
                            className="text-xs px-2 py-1 bg-gray-100 rounded"
                          >
                            Move to {labels[s]}
                          </button>
                        ))}
                    </div>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
};

export interface Task {
  id: string;
  title: string;
  description: string;
  status: 'backlog' | 'todo' | 'in-progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  assignee?: string;
  projectId: string;
  createdAt: Date;
  dueDate?: Date;
  startDate?: Date;
}

export interface Project {
  id: string;
  name: string;
  key: string;
  color: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

const TaskModal: React.FC<{
  task: Task | null;
  projectId: string;
  onClose: () => void;
  onSave: (task: Task | Omit<Task, 'id' | 'createdAt'>) => void;
  onDelete?: (taskId: string) => void;
  assignees: string[];
}> = ({ task, projectId, onClose, onSave, onDelete, assignees }) => {
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [status, setStatus] = useState<Task['status']>(task?.status || 'backlog');
  const [priority, setPriority] = useState<Task['priority']>(task?.priority || 'medium');
  const [assignee, setAssignee] = useState<string | undefined>(task?.assignee);
  const [startDate, setStartDate] = useState<string>(task?.startDate ? task.startDate.toISOString().slice(0,10) : '');
  const [dueDate, setDueDate] = useState<string>(task?.dueDate ? task.dueDate.toISOString().slice(0,10) : '');

  const handleSave = () => {
    const payload: any = {
      ...(task || { id: Date.now().toString(), createdAt: new Date(), projectId }),
      title,
      description,
      status,
      priority,
      assignee,
      projectId,
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
    };
    onSave(payload);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-40">
      <div className="bg-white p-4 rounded w-full max-w-md">
        <h3 className="text-lg font-semibold mb-2">{task ? 'Edit Task' : 'Create Task'}</h3>
        <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title" className="w-full mb-2 p-2 border rounded"/>
        <textarea value={description} onChange={e=>setDescription(e.target.value)} placeholder="Description" className="w-full mb-2 p-2 border rounded"/>
        <div className="flex space-x-2 mb-2">
          <select value={status} onChange={e=>setStatus(e.target.value as Task['status'])} className="p-2 border rounded">
            <option value="backlog">Backlog</option>
            <option value="todo">To Do</option>
            <option value="in-progress">In Progress</option>
            <option value="done">Done</option>
          </select>
          <select value={priority} onChange={e=>setPriority(e.target.value as Task['priority'])} className="p-2 border rounded">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
          <select value={assignee || ''} onChange={e=>setAssignee(e.target.value || undefined)} className="p-2 border rounded">
            <option value="">Unassigned</option>
            {assignees.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div className="flex space-x-2 mb-2">
          <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} className="p-2 border rounded"/>
          <input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)} className="p-2 border rounded"/>
        </div>
        <div className="flex justify-end space-x-2">
          {task && onDelete && (
            <button onClick={()=>onDelete(task.id)} className="px-3 py-1 bg-red-500 text-white rounded">Delete</button>
          )}
          <button onClick={onClose} className="px-3 py-1 border rounded">Cancel</button>
          <button onClick={handleSave} className="px-3 py-1 bg-blue-500 text-white rounded">Save</button>
        </div>
      </div>
    </div>
  );
};

const initialProjects: Project[] = [
  { id: '1', name: 'Website Redesign', key: 'WEB', color: '#3b82f6' },
  { id: '2', name: 'Mobile App', key: 'MOB', color: '#10b981' },
  { id: '3', name: 'Marketing Campaign', key: 'MKT', color: '#f59e0b' },
];

const initialTasks: Task[] = [
  {
    id: '1',
    title: 'Design new landing page',
    description: 'Create mockups for the new landing page with modern design',
    status: 'in-progress',
    priority: 'high',
    assignee: 'Sarah Chen',
    projectId: '1',
    createdAt: new Date('2026-01-20'),
    startDate: new Date('2026-01-20'),
    dueDate: new Date('2026-02-01'),
  },
  {
    id: '2',
    title: 'Implement authentication',
    description: 'Set up user authentication with OAuth providers',
    status: 'todo',
    priority: 'high',
    assignee: 'John Doe',
    projectId: '1',
    createdAt: new Date('2026-01-22'),
    startDate: new Date('2026-01-28'),
    dueDate: new Date('2026-02-10'),
  },
  {
    id: '3',
    title: 'Setup CI/CD pipeline',
    description: 'Configure automated testing and deployment',
    status: 'backlog',
    priority: 'medium',
    projectId: '1',
    createdAt: new Date('2026-01-25'),
    startDate: new Date('2026-02-05'),
    dueDate: new Date('2026-02-15'),
  },
  {
    id: '4',
    title: 'Design app navigation',
    description: 'Create the navigation structure for the mobile app',
    status: 'done',
    priority: 'high',
    assignee: 'Sarah Chen',
    projectId: '2',
    createdAt: new Date('2026-01-15'),
    startDate: new Date('2026-01-15'),
    dueDate: new Date('2026-01-25'),
  },
  {
    id: '5',
    title: 'Develop onboarding flow',
    description: 'Build the user onboarding screens',
    status: 'in-progress',
    priority: 'medium',
    assignee: 'Mike Johnson',
    projectId: '2',
    createdAt: new Date('2026-01-18'),
    startDate: new Date('2026-01-18'),
    dueDate: new Date('2026-02-05'),
  },
  {
    id: '6',
    title: 'Social media strategy',
    description: 'Plan content calendar for Q1',
    status: 'todo',
    priority: 'low',
    assignee: 'Emma Wilson',
    projectId: '3',
    createdAt: new Date('2026-01-26'),
    startDate: new Date('2026-01-29'),
    dueDate: new Date('2026-02-12'),
  },
];

export type ViewMode = 'board' | 'gantt';

export const Sidebar: React.FC<{
  projects: Project[];
  selectedProject: Project;
  onSelectProject: (p: Project) => void;
  onCreateProject: (name: string, key: string) => void;
  currentUser: User;
  onLogout: () => void;
}> = ({ projects, selectedProject, onSelectProject, onCreateProject, currentUser, onLogout }) => {
  return (
    <aside className="w-64 bg-white border-r overflow-y-auto p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{currentUser.name}</h2>
        <button onClick={onLogout} className="text-sm text-red-500">Logout</button>
      </div>
      <ul>
        {projects.map(p => (
          <li key={p.id}>
            <button
              onClick={() => onSelectProject(p)}
              className={`w-full text-left py-2 px-2 rounded ${p.id === selectedProject.id ? 'bg-gray-100' : ''}`}
            >
              <span className="inline-block w-3 h-3 mr-2" style={{ background: p.color }} />
              {p.name}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <button
          onClick={() => {
            const name = prompt('Project name') || 'New Project';
            const key = (prompt('Project key') || 'NEW').slice(0, 3).toUpperCase();
            onCreateProject(name, key);
          }}
          className="w-full py-2 px-2 bg-blue-500 text-white rounded"
        >
          New Project
        </button>
      </div>
    </aside>
  );
};

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [selectedProject, setSelectedProject] = useState<Project>(projects[0]);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('board');

  const handleLogin = (email: string) => {
    // Mock authentication - in a real app, this would validate against a backend
    const mockUser: User = {
      id: '1',
      name: email.split('@')[0],
      email: email,
    };
    setCurrentUser(mockUser);
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const handleCreateTask = (task: Omit<Task, 'id' | 'createdAt'>) => {
    const newTask: Task = {
      ...task,
      id: Date.now().toString(),
      createdAt: new Date(),
    };
    setTasks([...tasks, newTask]);
    setIsTaskModalOpen(false);
  };

  const handleUpdateTask = (updatedTask: Task) => {
    setTasks(tasks.map(task => task.id === updatedTask.id ? updatedTask : task));
    setIsTaskModalOpen(false);
    setEditingTask(null);
  };

  const handleDeleteTask = (taskId: string) => {
    setTasks(tasks.filter(task => task.id !== taskId));
    setIsTaskModalOpen(false);
    setEditingTask(null);
  };

  const handleMoveTask = (taskId: string, newStatus: Task['status']) => {
    setTasks(tasks.map(task => 
      task.id === taskId ? { ...task, status: newStatus } : task
    ));
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const handleCreateProject = (name: string, key: string) => {
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
    const newProject: Project = {
      id: Date.now().toString(),
      name,
      key,
      color: colors[Math.floor(Math.random() * colors.length)],
    };
    setProjects([...projects, newProject]);
    setSelectedProject(newProject);
  };

  const filteredTasks = tasks.filter(task => {
    if (task.projectId !== selectedProject.id) return false;
    if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !task.description.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterPriority !== 'all' && task.priority !== filterPriority) return false;
    if (filterAssignee !== 'all' && task.assignee !== filterAssignee) return false;
    return true;
  });

  const allAssignees = Array.from(new Set(tasks.map(t => t.assignee).filter(Boolean))) as string[];

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar
        projects={projects}
        selectedProject={selectedProject}
        onSelectProject={setSelectedProject}
        onCreateProject={handleCreateProject}
        currentUser={currentUser}
        onLogout={handleLogout}
      />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header
          project={selectedProject}
          onCreateTask={() => {
            setEditingTask(null);
            setIsTaskModalOpen(true);
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterPriority={filterPriority}
          onFilterPriorityChange={setFilterPriority}
          filterAssignee={filterAssignee}
          onFilterAssigneeChange={setFilterAssignee}
          assignees={allAssignees}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />
        
        {viewMode === 'board' ? (
          <BoardView
            tasks={filteredTasks}
            onMoveTask={handleMoveTask}
            onEditTask={handleEditTask}
            project={selectedProject}
          />
        ) : (
          <GanttView
            tasks={filteredTasks}
            onEditTask={handleEditTask}
            project={selectedProject}
          />
        )}
      </div>

      {isTaskModalOpen && (
        <TaskModal
          task={editingTask}
          projectId={selectedProject.id}
          onClose={() => {
            setIsTaskModalOpen(false);
            setEditingTask(null);
          }}
          onSave={editingTask ? (handleUpdateTask as (task: Task | Omit<Task, 'id' | 'createdAt'>) => void) : handleCreateTask}
          onDelete={editingTask ? handleDeleteTask : undefined}
          assignees={allAssignees}
        />
      )}
    </div>
  );
}