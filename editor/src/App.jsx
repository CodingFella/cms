// editor/src/App.jsx

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import LoginPage from '@/pages/LoginPage';
import EditorLayout from '@/pages/EditorLayout';
import PagesSection from '@/pages/PagesSection';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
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
            <Route path="layouts" element={<p>Layouts section</p>} />
            <Route path="layouts/:id" element={<p>Layout editor</p>} />
            <Route path="settings" element={<p>Settings</p>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
