import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';
import type { Project, Task, Subtask, TaskAttachment, TaskActivity } from '../data/mockData';
import { apiFetch, apiUpload } from '../lib/api';

interface DataContextType {
  projects: Project[];
  tasks: Task[];
  addProject: (project: Omit<Project, 'id'>) => Promise<Project>;
  addTask: (task: Omit<Task, 'id' | 'key'>) => Promise<Task>;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  deleteTask: (taskId: string) => void;
  addSubtask: (taskId: string, subtask: Omit<Subtask, 'id' | 'done'>) => Promise<Subtask>;
  updateSubtask: (subtaskId: string, updates: Partial<Subtask>) => Promise<Subtask>;
  deleteSubtask: (subtaskId: string) => Promise<void>;
  addAttachment: (taskId: string, file: File) => Promise<TaskAttachment>;
  deleteAttachment: (attachmentId: string) => Promise<void>;
  addActivity: (taskId: string, activity: Omit<TaskActivity, 'id' | 'timestamp'>) => Promise<TaskActivity>;
}

const DataContext = createContext<DataContextType | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    apiFetch<Project[]>('/projects', { auth: true })
      .then(setProjects)
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => {
    if (projects.length === 0) return;
    Promise.all(
      projects.map((project) =>
        apiFetch<Task[]>(`/projects/${project.id}/tasks`, { auth: true })
      )
    )
      .then((results) => setTasks(results.flat()))
      .catch(() => setTasks([]));
  }, [projects]);

  const addProject = useCallback(async (input: Omit<Project, 'id'>) => {
    const project = await apiFetch<Project>('/projects', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({
        key: input.key,
        name: input.name,
        tagColor: input.tagColor,
      }),
    });
    setProjects((prev) => [...prev, project]);
    return project;
  }, []);

  const addTask = useCallback(async (input: Omit<Task, 'id' | 'key'>) => {
    const task = await apiFetch<Task>(`/projects/${input.projectId}/tasks`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(input),
    });
    setTasks((prev) => [...prev, task]);
    return task;
  }, []);

  const updateTask = useCallback((taskId: string, updates: Partial<Task>) => {
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, ...updates } : task))
    );
    apiFetch(`/tasks/${taskId}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(updates),
    }).catch(() => {});
  }, []);

  const deleteTask = useCallback((taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    apiFetch(`/tasks/${taskId}`, { method: 'DELETE', auth: true }).catch(() => {});
  }, []);

  const addSubtask = useCallback(async (taskId: string, subtask: Omit<Subtask, 'id' | 'done'>) => {
    const created = await apiFetch<Subtask>(`/tasks/${taskId}/subtasks`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(subtask),
    });
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, subtasks: [...(task.subtasks ?? []), created] }
          : task
      )
    );
    return created;
  }, []);

  const updateSubtask = useCallback(async (subtaskId: string, updates: Partial<Subtask>) => {
    const updated = await apiFetch<Subtask>(`/subtasks/${subtaskId}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(updates),
    });
    setTasks((prev) =>
      prev.map((task) => ({
        ...task,
        subtasks: task.subtasks?.map((st) => (st.id === subtaskId ? { ...st, ...updated } : st)),
      }))
    );
    return updated;
  }, []);

  const deleteSubtask = useCallback(async (subtaskId: string) => {
    await apiFetch(`/subtasks/${subtaskId}`, { method: 'DELETE', auth: true });
    setTasks((prev) =>
      prev.map((task) => ({
        ...task,
        subtasks: task.subtasks?.filter((st) => st.id !== subtaskId),
      }))
    );
  }, []);

  const addAttachment = useCallback(async (taskId: string, file: File) => {
    const created = await apiUpload<TaskAttachment>(`/tasks/${taskId}/attachments`, file);
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, attachments: [...(task.attachments ?? []), created] }
          : task
      )
    );
    return created;
  }, []);

  const deleteAttachment = useCallback(async (attachmentId: string) => {
    await apiFetch(`/attachments/${attachmentId}`, { method: 'DELETE', auth: true });
    setTasks((prev) =>
      prev.map((task) => ({
        ...task,
        attachments: task.attachments?.filter((att) => att.id !== attachmentId),
      }))
    );
  }, []);

  const addActivity = useCallback(async (taskId: string, activity: Omit<TaskActivity, 'id' | 'timestamp'>) => {
    const created = await apiFetch<TaskActivity>(`/tasks/${taskId}/activity`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(activity),
    });
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, activity: [created, ...(task.activity ?? [])] }
          : task
      )
    );
    return created;
  }, []);

  return (
    <DataContext.Provider
      value={{
        projects,
        tasks,
        addProject,
        addTask,
        updateTask,
        deleteTask,
        addSubtask,
        updateSubtask,
        deleteSubtask,
        addAttachment,
        deleteAttachment,
        addActivity,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
