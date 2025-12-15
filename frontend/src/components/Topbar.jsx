import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_EVENT_NAME, updateAuthUI, logout as authLogout } from '../utils/auth';

export default function Topbar({ onToggleNotifications, unreadCount, user: initialUser }) {
  const [authState, setAuthState] = useState({ authenticated: !!initialUser, user: initialUser });

  useEffect(() => {
    const handler = (e) => setAuthState({ authenticated: !!e.detail.authenticated, user: e.detail.user });
    window.addEventListener(AUTH_EVENT_NAME, handler);
    return () => window.removeEventListener(AUTH_EVENT_NAME, handler);
  }, []);

  const { authenticated, user } = authState;

  return (
    <header className="w-full bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-2 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button className="md:hidden p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700" aria-hidden>☰</button>
        <div className="text-sm text-gray-600 dark:text-gray-300">{authenticated ? `Welcome, ${user?.username || user?.email || 'User'}` : ''}</div>
      </div>
      <div className="flex items-center gap-3">
        {authenticated ? (
          <>
            <button onClick={onToggleNotifications} aria-label="Open notifications" className="relative p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700">
              <span className="text-xl">🔔</span>
              {unreadCount > 0 && <span id="notifBellCount" className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full text-xs px-1">{unreadCount}</span>}
            </button>
            <div className="relative">
              <button className="p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-700">{user?.username || 'User'}</button>
            </div>
            <button onClick={() => { authLogout(); }} className="btn-ghost">Logout</button>
          </>
        ) : (
          <Link to="/login" className="btn btn-brand">Login</Link>
        )}
      </div>
    </header>
  );
}
