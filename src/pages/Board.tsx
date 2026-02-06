import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { ProjectHeader } from '../components/ProjectHeader';
import { KanbanBoard } from '../components/KanbanBoard';
import { CreateTaskModal } from '../components/CreateTaskModal';
import { useData } from '../context/DataContext';
import type { TaskStatus, Priority } from '../data/mockData';
import './Board.css';

export function Board() {
  const { projects, tasks, addTask } = useData();
  const navigate = useNavigate();
  const { projectId } = useParams();
  const [selectedProjectId, setSelectedProjectId] = useState(projectId ?? '');
  const [view, setView] = useState<'board' | 'gantt'>('board');
  const [showCreateTask, setShowCreateTask] = useState(false);

  useEffect(() => {
    if (projectId && projectId !== selectedProjectId) {
      setSelectedProjectId(projectId);
      return;
    }
    if (!projectId && projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
    if (selectedProjectId && !projects.find((p) => p.id === selectedProjectId)) {
      setSelectedProjectId(projects[0]?.id ?? '');
    }
  }, [projects, selectedProjectId, projectId]);

  const project = projects.find((p) => p.id === selectedProjectId) ?? projects[0];

  const handleCreateTask = () => setShowCreateTask(true);
  const handleTaskOpen = (task: import('../data/mockData').Task) => {
    navigate(`/projects/${task.projectId}/tasks/${task.id}`);
  };

  const handleAddTask = async (task: {
    title: string;
    description: string;
    projectId: string;
    status: TaskStatus;
    priority: Priority;
    assigneeId?: string;
    startDate?: string;
    dueDate: string;
  }) => {
    await addTask(task);
    setShowCreateTask(false);
  };

  if (projects.length === 0) {
    return (
      <Layout selectedProjectId="" onSelectProject={() => {}}>
        <div className="board-page">
          <div className="gantt-placeholder">
            <p>No projects yet. Use the + button in the sidebar to create one.</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      selectedProjectId={selectedProjectId}
      onSelectProject={(id) => {
        setSelectedProjectId(id);
        navigate(`/projects/${id}`);
      }}
    >
      <div className="board-page">
        <ProjectHeader
          project={project}
          view={view}
          onViewChange={setView}
          onCreateTask={handleCreateTask}
        />
        {view === 'board' ? (
          <KanbanBoard tasks={tasks} projectId={selectedProjectId} onTaskClick={handleTaskOpen} />
        ) : (
          <div className="gantt-placeholder">
            <p>Gantt view – coming soon.</p>
          </div>
        )}
      </div>
      {showCreateTask && (
        <CreateTaskModal
          projects={projects}
          defaultProjectId={selectedProjectId}
          onClose={() => setShowCreateTask(false)}
          onAdd={handleAddTask}
        />
      )}
    </Layout>
  );
}
