// editor/src/App.jsx

import {
  Navigate,
  Outlet,
  Route,
  RouterProvider,
  createBrowserRouter,
  createRoutesFromElements,
} from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthProvider';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoginPage from '@/pages/LoginPage';
import EditorLayout from '@/pages/EditorLayout';
import PagesSection from '@/pages/PagesSection';
import LayoutsSection from '@/pages/LayoutsSection';

// A data router, because useUnsavedGuard relies on useBlocker.
const router = createBrowserRouter(
  createRoutesFromElements(
    <Route
      element={
        <AuthProvider>
          <Outlet />
        </AuthProvider>
      }
    >
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <EditorLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="pages" replace />} />
        <Route path="pages" element={<PagesSection />} />
        <Route path="pages/:id" element={<PagesSection />} />
        <Route path="layouts" element={<LayoutsSection />} />
        <Route path="layouts/:id" element={<LayoutsSection />} />
        <Route path="settings" element={<p>Settings</p>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>,
  ),
);

export default function App() {
  return <RouterProvider router={router} />;
}
