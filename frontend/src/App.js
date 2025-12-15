import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import CarbonScorePage from './pages/CarbonScorePage';
import AISuggestionsPage from './pages/AISuggestionsPage';
import WhatIfSimulatorPage from './pages/WhatIfSimulatorPage';
import SettingsPage from './pages/SettingsPage';
import ApiTest from './components/ApiTest';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <div className="App">
      <Routes>
        <Route path="/" element={<Layout><DashboardPage /></Layout>} />
        <Route path="/dashboard" element={<Layout><ProtectedRoute><DashboardPage /></ProtectedRoute></Layout>} />
        <Route path="/carbon-score" element={<Layout><CarbonScorePage /></Layout>} />
        <Route path="/ai-suggestions" element={<Layout><AISuggestionsPage /></Layout>} />
        <Route path="/what-if" element={<Layout><ProtectedRoute><WhatIfSimulatorPage /></ProtectedRoute></Layout>} />
        <Route path="/what-if-simulator" element={<Layout><WhatIfSimulatorPage /></Layout>} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/settings" element={<Layout><SettingsPage /></Layout>} />
        <Route path="/api-test" element={<Layout><ApiTest /></Layout>} />
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes>
    </div>
  );
}

export default App;