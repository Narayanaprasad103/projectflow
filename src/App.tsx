import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { FeedbackProvider } from './context/FeedbackContext';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { DataStatusBanner } from './components/DataStatusBanner';
import { HomeButton } from './components/HomeButton';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { Projects } from './pages/Projects';
import { ProjectDashboard } from './pages/ProjectDashboard';
import { Board } from './pages/Board';
import { TaskDetail } from './pages/TaskDetail';
import { Profile } from './pages/Profile';
import { Help } from './pages/Help';

function ProtectedRoutes() {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <DataProvider>
      <DataStatusBanner />
      <Routes>
        <Route path="/" element={<Projects />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/help" element={<Help />} />
        <Route path="/projects/:projectId" element={<ProjectDashboard />} />
        <Route path="/projects/:projectId/tasks" element={<Board />} />
        <Route path="/projects/:projectId/tasks/:taskId" element={<TaskDetail />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </DataProvider>
  );
}

function PublicRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        path="/signup"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Signup />}
      />
      <Route path="*" element={<ProtectedRoutes />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <FeedbackProvider>
        <AuthProvider>
          <BrowserRouter>
            <HomeButton />
            <PublicRoutes />
          </BrowserRouter>
        </AuthProvider>
      </FeedbackProvider>
    </AppErrorBoundary>
  );
}
