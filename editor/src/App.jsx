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
import NewEntry from '@/pages/NewEntry';
import LinkEditor from '@/pages/LinkEditor';
import LayoutsSection from '@/pages/LayoutsSection';
import TypesSection from '@/pages/TypesSection';
import NewRecord from '@/pages/NewRecord';
import RecordsSection, { RecordEditor } from '@/pages/RecordsSection';
import DeletedSection from '@/pages/DeletedSection';
import MediaSection from '@/pages/MediaSection';
import TaxonomySection from '@/pages/TaxonomySection';
import DocsSection from '@/pages/DocsSection';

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
        <Route path="pages/new" element={<NewEntry />} />
        <Route path="pages/:id" element={<PagesSection />} />
        <Route path="pages/:id/sidebar" element={<PagesSection part="sidebar" />} />
        <Route path="pages/:id/department" element={<PagesSection part="department" />} />
        <Route path="records/:type" element={<RecordsSection />} />
        <Route path="records/:type/new" element={<NewRecord />} />
        <Route path="records/:type/:id" element={<RecordEditor />} />
        <Route path="records/:type/:id/sidebar" element={<RecordEditor part="sidebar" />} />
        <Route path="links/:id" element={<LinkEditor />} />
        <Route path="layouts" element={<LayoutsSection />} />
        <Route path="layouts/:id" element={<LayoutsSection />} />
        <Route path="types" element={<TypesSection />} />
        <Route path="types/new" element={<TypesSection create />} />
        <Route path="types/:name" element={<TypesSection />} />
        <Route path="taxonomies/:name" element={<TaxonomySection />} />
        <Route path="deleted" element={<DeletedSection />} />
        <Route path="media" element={<MediaSection />} />
        <Route path="docs" element={<DocsSection />} />
        <Route path="docs/:slug" element={<DocsSection />} />
        <Route path="settings" element={<p>Settings</p>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>,
  ),
);

export default function App() {
  return <RouterProvider router={router} />;
}
