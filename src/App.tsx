import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './hooks/useTheme.tsx';
import { WorkspaceLayout } from './layouts/WorkspaceLayout.tsx';
import { ChatPage } from './pages/ChatPage.tsx';
import { ComparePage } from './pages/ComparePage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DocumentsPage } from './pages/DocumentsPage.tsx';
import { EvaluationPage } from './pages/EvaluationPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { SummarizePage } from './pages/SummarizePage.tsx';

export default function App() {
  return (
    <ThemeProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/dashboard"
            element={
              <WorkspaceLayout>
                <DashboardPage />
              </WorkspaceLayout>
            }
          />
          <Route
            path="/documents"
            element={
              <WorkspaceLayout>
                <DocumentsPage />
              </WorkspaceLayout>
            }
          />
          <Route
            path="/chat"
            element={
              <WorkspaceLayout>
                <ChatPage />
              </WorkspaceLayout>
            }
          />
          <Route
            path="/compare"
            element={
              <WorkspaceLayout>
                <ComparePage />
              </WorkspaceLayout>
            }
          />
          <Route
            path="/summarize"
            element={
              <WorkspaceLayout>
                <SummarizePage />
              </WorkspaceLayout>
            }
          />
          <Route
            path="/evaluation"
            element={
              <WorkspaceLayout>
                <EvaluationPage />
              </WorkspaceLayout>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </ThemeProvider>
  );
}
