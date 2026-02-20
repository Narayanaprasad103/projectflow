import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  type ReactNode,
} from 'react';
import type { Project, Task, Subtask, TaskAttachment, TaskActivity } from '../data/mockData';
import { apiFetch, apiUpload, isRetryableApiError, withRetry } from '../lib/api';
import type { User } from '../data/mockData';
import { useFeedback } from './FeedbackContext';

interface DataContextType {
  users: User[];
  projects: Project[];
  tasks: Task[];
  isInitialLoading: boolean;
  isMutating: boolean;
  loadError: string | null;
  reloadAll: () => Promise<void>;
  addProject: (project: Omit<Project, 'id'>) => Promise<Project>;
  deleteProject: (projectId: string) => Promise<void>;
  updateProject: (projectId: string, updates: Partial<Omit<Project, 'id'>>) => Promise<Project>;
  addTask: (task: Omit<Task, 'id' | 'key'>) => Promise<Task>;
  updateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  addSubtask: (taskId: string, subtask: Omit<Subtask, 'id' | 'done'>) => Promise<Subtask>;
  updateSubtask: (subtaskId: string, updates: Partial<Subtask>) => Promise<Subtask>;
  deleteSubtask: (subtaskId: string) => Promise<void>;
  addAttachment: (taskId: string, file: File) => Promise<TaskAttachment>;
  deleteAttachment: (attachmentId: string) => Promise<void>;
  addActivity: (taskId: string, activity: Omit<TaskActivity, 'id' | 'timestamp'>) => Promise<TaskActivity>;
}

const DataContext = createContext<DataContextType | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { pushApiError, pushToast, isOnline } = useFeedback();
  const [users, setUsers] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingMutations, setPendingMutations] = useState(0);
  const hasBootstrappedRef = useRef(false);
  const wasOnlineRef = useRef(isOnline);

  const runMutation = useCallback(async <T,>(action: () => Promise<T>) => {
    setPendingMutations((count) => count + 1);
    try {
      return await withRetry(action, { retries: 1, shouldRetry: isRetryableApiError });
    } catch (error) {
      pushApiError(error);
      throw error;
    } finally {
      setPendingMutations((count) => Math.max(0, count - 1));
    }
  }, [pushApiError]);

  const reloadAll = useCallback(async () => {
    setIsInitialLoading(true);
    setLoadError(null);
    try {
      const [loadedUsers, loadedProjects] = await withRetry(
        () => Promise.all([
          apiFetch<User[]>('/users', { auth: true }),
          apiFetch<Project[]>('/projects', { auth: true }),
        ]),
        { retries: 1, shouldRetry: isRetryableApiError },
      );

      const loadedTaskGroups = loadedProjects.length > 0
        ? await withRetry(
          () =>
            Promise.all(
              loadedProjects.map((project) => apiFetch<Task[]>(`/projects/${project.id}/tasks`, { auth: true })),
            ),
          { retries: 1, shouldRetry: isRetryableApiError },
        )
        : [];

      setUsers(loadedUsers);
      setProjects(loadedProjects);
      setTasks(loadedTaskGroups.flat());
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load data');
      pushApiError(error, () => reloadAll());
      setUsers([]);
      setProjects([]);
      setTasks([]);
    } finally {
      setIsInitialLoading(false);
    }
  }, [pushApiError]);

  useEffect(() => {
    if (hasBootstrappedRef.current) return;
    hasBootstrappedRef.current = true;
    void reloadAll();
  }, [reloadAll]);

  useEffect(() => {
    // Reload only when connectivity transitions from offline to online.
    if (isOnline && !wasOnlineRef.current) {
      void reloadAll();
    }
    wasOnlineRef.current = isOnline;
  }, [isOnline, reloadAll]);

  const addProject = useCallback(async (input: Omit<Project, 'id'>) => {
    const action = () =>
      apiFetch<Project>('/projects', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          key: input.key,
          name: input.name,
          tagColor: input.tagColor,
        }),
      });
    const project = await runMutation(action);
    setProjects((prev) => [...prev, project]);
    pushToast({ tone: 'success', message: 'Project created.' });
    return project;
  }, [pushToast, runMutation]);

  const deleteProject = useCallback(async (projectId: string) => {
    const previousProjects = projects;
    const previousTasks = tasks;
    setProjects((prev) => prev.filter((project) => project.id !== projectId));
    setTasks((prev) => prev.filter((task) => task.projectId !== projectId));

    const action = () => apiFetch(`/projects/${projectId}`, { method: 'DELETE', auth: true });
    try {
      await runMutation(action);
      pushToast({ tone: 'success', message: 'Project deleted.' });
    } catch {
      setProjects(previousProjects);
      setTasks(previousTasks);
      throw new Error('Failed to delete project');
    }
  }, [projects, pushToast, runMutation, tasks]);

  const updateProject = useCallback(async (projectId: string, updates: Partial<Omit<Project, 'id'>>) => {
    const action = () =>
      apiFetch<Project>(`/projects/${projectId}`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({
          key: updates.key,
          name: updates.name,
          tagColor: updates.tagColor,
        }),
      });
    const updated = await runMutation(action);
    setProjects((prev) => prev.map((project) => (project.id === projectId ? { ...project, ...updated } : project)));
    pushToast({ tone: 'success', message: 'Project updated.' });
    return updated;
  }, [pushToast, runMutation]);

  const addTask = useCallback(async (input: Omit<Task, 'id' | 'key'>) => {
    const action = () =>
      apiFetch<Task>(`/projects/${input.projectId}/tasks`, {
        method: 'POST',
        auth: true,
        body: JSON.stringify(input),
      });
    const task = await runMutation(action);
    setTasks((prev) => [...prev, task]);
    pushToast({ tone: 'success', message: 'Task created.' });
    return task;
  }, [pushToast, runMutation]);

  const updateTask = useCallback(async (taskId: string, updates: Partial<Task>) => {
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((task) => (task.id === taskId ? { ...task, ...updates } : task))
    );
    const action = () =>
      apiFetch(`/tasks/${taskId}`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify(updates),
      });
    try {
      await runMutation(action);
    } catch {
      setTasks(previousTasks);
      throw new Error('Failed to update task');
    }
  }, [runMutation, tasks]);

  const deleteTask = useCallback(async (taskId: string) => {
    const previousTasks = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    const action = () => apiFetch(`/tasks/${taskId}`, { method: 'DELETE', auth: true });
    try {
      await runMutation(action);
      pushToast({ tone: 'success', message: 'Task deleted.' });
    } catch {
      setTasks(previousTasks);
      throw new Error('Failed to delete task');
    }
  }, [pushToast, runMutation, tasks]);

  const addSubtask = useCallback(async (taskId: string, subtask: Omit<Subtask, 'id' | 'done'>) => {
    const action = () =>
      apiFetch<Subtask>(`/tasks/${taskId}/subtasks`, {
        method: 'POST',
        auth: true,
        body: JSON.stringify(subtask),
      });
    const created = await runMutation(action);
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, subtasks: [...(task.subtasks ?? []), created] }
          : task
      )
    );
    return created;
  }, [runMutation]);

  const updateSubtask = useCallback(async (subtaskId: string, updates: Partial<Subtask>) => {
    const action = () =>
      apiFetch<Subtask>(`/subtasks/${subtaskId}`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify(updates),
      });
    const updated = await runMutation(action);
    setTasks((prev) =>
      prev.map((task) => ({
        ...task,
        subtasks: task.subtasks?.map((st) => (st.id === subtaskId ? { ...st, ...updated } : st)),
      }))
    );
    return updated;
  }, [runMutation]);

  const deleteSubtask = useCallback(async (subtaskId: string) => {
    const action = () => apiFetch(`/subtasks/${subtaskId}`, { method: 'DELETE', auth: true });
    await runMutation(action);
    setTasks((prev) =>
      prev.map((task) => ({
        ...task,
        subtasks: task.subtasks?.filter((st) => st.id !== subtaskId),
      }))
    );
  }, [runMutation]);

  const addAttachment = useCallback(async (taskId: string, file: File) => {
    const action = () => apiUpload<TaskAttachment>(`/tasks/${taskId}/attachments`, file);
    const created = await runMutation(action);
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, attachments: [...(task.attachments ?? []), created] }
          : task
      )
    );
    return created;
  }, [runMutation]);

  const deleteAttachment = useCallback(async (attachmentId: string) => {
    const action = () => apiFetch(`/attachments/${attachmentId}`, { method: 'DELETE', auth: true });
    await runMutation(action);
    setTasks((prev) =>
      prev.map((task) => ({
        ...task,
        attachments: task.attachments?.filter((att) => att.id !== attachmentId),
      }))
    );
  }, [runMutation]);

  const addActivity = useCallback(async (taskId: string, activity: Omit<TaskActivity, 'id' | 'timestamp'>) => {
    const action = () =>
      apiFetch<TaskActivity>(`/tasks/${taskId}/activity`, {
        method: 'POST',
        auth: true,
        body: JSON.stringify(activity),
      });
    const created = await runMutation(action);
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, activity: [created, ...(task.activity ?? [])] }
          : task
      )
    );
    return created;
  }, [runMutation]);

  const value = useMemo<DataContextType>(() => ({
    users,
    projects,
    tasks,
    isInitialLoading,
    isMutating: pendingMutations > 0,
    loadError,
    reloadAll,
    addProject,
    deleteProject,
    updateProject,
    addTask,
    updateTask,
    deleteTask,
    addSubtask,
    updateSubtask,
    deleteSubtask,
    addAttachment,
    deleteAttachment,
    addActivity,
  }), [
    users,
    projects,
    tasks,
    isInitialLoading,
    pendingMutations,
    loadError,
    reloadAll,
    addProject,
    deleteProject,
    updateProject,
    addTask,
    updateTask,
    deleteTask,
    addSubtask,
    updateSubtask,
    deleteSubtask,
    addAttachment,
    deleteAttachment,
    addActivity,
  ]);

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
