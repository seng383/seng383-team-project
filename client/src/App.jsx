import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, START_PATHS, useAuth } from './AuthContext.jsx';
import AiSummaryPanel from './AiSummaryPanel.jsx';
import ChildArea from './ChildArea.jsx';
import ChildTasksPage from './ChildTasksPage.jsx';
import DocumentsPage from './DocumentsPage.jsx';
import EntriesPage from './EntriesPage.jsx';
import LoginPage from './LoginPage.jsx';
import ParentDashboard from './ParentDashboard.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import SpecialistChildrenPage from './SpecialistChildrenPage.jsx';
import StatisticsPage from './StatisticsPage.jsx';
import TasksPage from './TasksPage.jsx';
import WeeklySchedulePage, { ChildSchedulePage } from './WeeklySchedulePage.jsx';

function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return <p>Yükleniyor…</p>;
  }
  return <Navigate to={user ? START_PATHS[user.role] : '/login'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path={START_PATHS.parent}
            element={
              <ProtectedRoute role="parent">
                <ParentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path={START_PATHS.specialist}
            element={
              <ProtectedRoute role="specialist">
                <SpecialistChildrenPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={START_PATHS.child}
            element={
              <ProtectedRoute role="child">
                <ChildTasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/child/schedule"
            element={
              <ProtectedRoute role="child">
                <ChildSchedulePage />
              </ProtectedRoute>
            }
          />
          {/* The pages about one child: one route here for each tab in ChildTabs.jsx. */}
          <Route
            path="/children/:childId"
            element={
              <ProtectedRoute role={['parent', 'specialist']}>
                <ChildArea />
              </ProtectedRoute>
            }
          >
            <Route path="schedule" element={<WeeklySchedulePage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="entries" element={<EntriesPage />} />
            <Route path="statistics" element={<StatisticsPage />} />
            <Route path="summary" element={<AiSummaryPanel />} />
          </Route>
          <Route path="*" element={<Home />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
