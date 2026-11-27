import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { BaselineSheetPage } from './pages/BaselineSheetPage';
import { CoreLabPage } from './pages/CoreLabPage';
import { FieldLogPage } from './pages/FieldLogPage';
import { HomePage } from './pages/HomePage';
import { RefereeDeskPage } from './pages/RefereeDeskPage';
import { TeamRackPage } from './pages/TeamRackPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell immersive><HomePage /></AppShell>} />
      <Route path="/log" element={<AppShell><FieldLogPage /></AppShell>} />
      <Route path="/lab" element={<AppShell><CoreLabPage /></AppShell>} />
      <Route path="/referee" element={<AppShell><RefereeDeskPage /></AppShell>} />
      <Route path="/teams" element={<AppShell><TeamRackPage /></AppShell>} />
      <Route path="/sheet" element={<AppShell><BaselineSheetPage /></AppShell>} />
      <Route path="/about" element={<AppShell><AboutPage /></AppShell>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
