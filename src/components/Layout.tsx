import type { ReactNode } from 'react';
import { useState } from 'react';
import { Sidebar } from './Sidebar';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
  selectedProjectId: string;
  onSelectProject: (id: string) => void;
}

export function Layout({ children, selectedProjectId, onSelectProject }: LayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('projectflow-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });

  return (
    <div className="app-layout">
      <Sidebar
        selectedProjectId={selectedProjectId}
        onSelectProject={onSelectProject}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => {
          const next = !isCollapsed;
          setIsCollapsed(next);
          try {
            localStorage.setItem('projectflow-sidebar-collapsed', next ? '1' : '0');
          } catch {
            // ignore
          }
        }}
      />
      <main className="app-main">{children}</main>
    </div>
  );
}
