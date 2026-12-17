import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ClientShowcasePage } from './pages/ClientShowcasePage';
import { ClientProductPage } from './pages/ClientProductPage';
import { AdminLibraryPage } from './pages/AdminLibraryPage';
import { AdminProductFormPage } from './pages/AdminProductFormPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { AdminGate } from './components/AdminLayout';

export function App() {
  return (
    <HashRouter>
      <Routes>
        {/* Client-Facing Presentation & AR Experience (No Admin UI Exposed) */}
        <Route path="/" element={<ClientShowcasePage />} />
        <Route path="/product/:productId" element={<ClientProductPage />} />

        {/* Admin Portal: passkey + GitHub token required */}
        <Route path="/studio-admin" element={<AdminGate><AdminLibraryPage /></AdminGate>} />
        <Route path="/studio-admin/upload" element={<AdminGate><AdminProductFormPage /></AdminGate>} />
        <Route path="/studio-admin/edit/:productId" element={<AdminGate><AdminProductFormPage /></AdminGate>} />
        <Route path="/studio-admin/settings" element={<AdminGate><AdminSettingsPage /></AdminGate>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
