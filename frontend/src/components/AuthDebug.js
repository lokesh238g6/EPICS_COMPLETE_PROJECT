import React from 'react';
import { useAuth } from '../hooks/useAuth';

const AuthDebug = () => {
  const { user, isAuthenticated, login, logout, loading } = useAuth();

  return (
    <div className="p-4 rounded border bg-gray-50 text-sm">
      <div className="font-semibold mb-2">Auth Debug</div>
      <div>Authenticated: {isAuthenticated ? 'Yes' : 'No'}</div>
      <div>User: {user ? (user.username || user.email) : 'None'}</div>
      <div className="mt-2 flex gap-2">
        <button onClick={login} className="btn btn-outline" disabled={loading}>Mock Login</button>
        <button onClick={logout} className="btn btn-outline" disabled={loading}>Logout</button>
      </div>
    </div>
  );
};

export default AuthDebug;
