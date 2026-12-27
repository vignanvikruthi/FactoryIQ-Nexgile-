import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import IntroSplash3D from './components/IntroSplash3D';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProjectsPage from './pages/ProjectsPage';
import ProductionPage from './pages/ProductionPage';
import QualityPage from './pages/QualityPage';
import SupplyChainPage from './pages/SupplyChainPage';
import AfterSalesPage from './pages/AfterSalesPage';
import DocumentsPage from './pages/DocumentsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import NotificationsPage from './pages/NotificationsPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return sessionStorage.getItem('nexgile_intro_seen') !== '1';
    } catch {
      return true;
    }
  });

  const handleCloseIntro = useCallback(() => {
    setShowIntro(false);
    try {
      sessionStorage.setItem('nexgile_intro_seen', '1');
    } catch {}
  }, []);

  useEffect(() => {
    const onReplay = () => setShowIntro(true);
    window.addEventListener('nexgile:replay-intro', onReplay);
    return () => window.removeEventListener('nexgile:replay-intro', onReplay);
  }, []);

  return (
    <>
      <IntroSplash3D open={showIntro} onClose={handleCloseIntro} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="production" element={<ProductionPage />} />
          <Route path="quality" element={<QualityPage />} />
          <Route path="supply-chain" element={<SupplyChainPage />} />
          <Route path="after-sales" element={<AfterSalesPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route
            path="users"
            element={
              <ProtectedRoute allowedLevels={['Administrator', 'Manager']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
