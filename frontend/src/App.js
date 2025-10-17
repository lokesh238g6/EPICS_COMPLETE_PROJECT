import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import CarbonScorePage from './pages/CarbonScorePage';
import AISuggestionsPage from './pages/AISuggestionsPage';
import WhatIfSimulatorPage from './pages/WhatIfSimulatorPage';
import SettingsPage from './pages/SettingsPage';
import ApiTest from './components/ApiTest';
// Removed LoginPage and SignupPage imports as they're no longer needed

// Simple wrapper component that always allows access
const DirectAccessRoute = ({ children }) => {
  return children;
};

function App() {
  return (
    <div className="App">
      <Routes>
        {/* All routes are now directly accessible without login */}
        <Route path="/" element={
          <DirectAccessRoute>
            <Layout>
              <DashboardPage />
            </Layout>
          </DirectAccessRoute>
        } />
        
        <Route path="/dashboard" element={
          <DirectAccessRoute>
            <Layout>
              <DashboardPage />
            </Layout>
          </DirectAccessRoute>
        } />
        
        <Route path="/carbon-score" element={
          <DirectAccessRoute>
            <Layout>
              <CarbonScorePage />
            </Layout>
          </DirectAccessRoute>
        } />
        
        <Route path="/ai-suggestions" element={
          <DirectAccessRoute>
            <Layout>
              <AISuggestionsPage />
            </Layout>
          </DirectAccessRoute>
        } />
        
        <Route path="/what-if" element={
          <DirectAccessRoute>
            <Layout>
              <WhatIfSimulatorPage />
            </Layout>
          </DirectAccessRoute>
        } />
        
        <Route path="/settings" element={
          <DirectAccessRoute>
            <Layout>
              <SettingsPage />
            </Layout>
          </DirectAccessRoute>
        } />
        
        <Route path="/api-test" element={<ApiTest />} />

        {/* Catch all route - redirect to dashboard */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </div>
  );
}

export default App;