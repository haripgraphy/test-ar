import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ClientShowcasePage } from './pages/ClientShowcasePage';
import { ClientProductPage } from './pages/ClientProductPage';
import { AdminLibraryPage } from './pages/AdminLibraryPage';
import { AdminProductFormPage } from './pages/AdminProductFormPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';

export function App() {
  return (
    <HashRouter>
      <Routes>
        {/* Client-Facing Presentation & AR Experience (No Admin UI Exposed) */}
        <Route path="/" element={<ClientShowcasePage />} />
        <Route path="/product/:productId" element={<ClientProductPage />} />

        {/* Secret Studio Admin Portal */}
        <Route path="/studio-admin" element={<AdminLibraryPage />} />
        <Route path="/studio-admin/upload" element={<AdminProductFormPage />} />
        <Route path="/studio-admin/edit/:productId" element={<AdminProductFormPage />} />
        <Route path="/studio-admin/settings" element={<AdminSettingsPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
