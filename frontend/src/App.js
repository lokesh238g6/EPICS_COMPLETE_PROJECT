import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import CarbonScorePage from './pages/CarbonScorePage';
import AISuggestionsPage from './pages/AISuggestionsPage';
import WhatIfSimulatorPage from './pages/WhatIfSimulatorPage';
import SettingsPage from './pages/SettingsPage';
import ApiTest from './components/ApiTest';

function App() {
  return (
    <div className="App">
      <Routes>
        {/* Direct dashboard access - no authentication required */}
        <Route path="/" element={
          <Layout>
            <DashboardPage />
          </Layout>
        } />
        
        <Route path="/dashboard" element={
          <Layout>
            <DashboardPage />
          </Layout>
        } />
        
        <Route path="/carbon-score" element={
          <Layout>
            <CarbonScorePage />
          </Layout>
        } />
        
        <Route path="/ai-suggestions" element={
          <Layout>
            <AISuggestionsPage />
          </Layout>
        } />
        
        <Route path="/what-if" element={
          <Layout>
            <WhatIfSimulatorPage />
          </Layout>
        } />
        
        <Route path="/settings" element={
          <Layout>
            <SettingsPage />
          </Layout>
        } />
        
        <Route path="/api-test" element={<ApiTest />} />

        {/* Catch all route - redirect to dashboard */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </div>
  );
}

export default App; 