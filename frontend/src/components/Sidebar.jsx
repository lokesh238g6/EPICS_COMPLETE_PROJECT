import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { AUTH_EVENT_NAME, logout as authLogout } from '../utils/auth';

const NavItem = ({ to, icon, label, collapsed }) => (
  <NavLink to={to} className={({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800 ${isActive ? 'bg-gray-100 dark:bg-gray-800' : ''}`}>
    <span className="text-lg">{icon}</span>
    {!collapsed && <span className="text-sm font-medium">{label}</span>}
  </NavLink>
);

export default function Sidebar({ collapsed, onToggle }) {
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    const handler = (e) => setAuthenticated(!!e.detail.authenticated);
    window.addEventListener(AUTH_EVENT_NAME, handler);
    // initial state: check if session token exists
    try { setAuthenticated(!!sessionStorage.getItem('access_token')); } catch (e) {}
    return () => window.removeEventListener(AUTH_EVENT_NAME, handler);
  }, []);

  return (
    <aside className={`h-screen fixed left-0 top-0 z-40 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 transition-all duration-200 ${collapsed ? 'w-16' : 'w-64'}`} aria-label="Sidebar">
      <div className="h-full flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 px-4 py-4">
            <div className="text-2xl">🌱</div>
            {!collapsed && <div className="text-lg font-bold">ECOPULSE</div>}
            <button onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="ml-auto text-gray-500 hover:text-gray-900 dark:text-gray-300">
              {collapsed ? '›' : '‹'}
            </button>
          </div>
          <nav className="mt-4 px-2 flex flex-col gap-1">
            <NavItem to="/" icon="🏠" label="Home" collapsed={collapsed} />
            {authenticated ? (
              <>
                <NavItem to="/dashboard" icon="📊" label="Dashboard" collapsed={collapsed} />
                <NavItem to="/carbon-score" icon="⚖️" label="Carbon Score" collapsed={collapsed} />
                <NavItem to="/ai-suggestions" icon="🤖" label="AI Suggestions" collapsed={collapsed} />
                <NavItem to="/what-if" icon="🧮" label="What-If Simulator" collapsed={collapsed} />
                <NavItem to="/settings" icon="⚙️" label="Settings" collapsed={collapsed} />
              </>
            ) : (
              <NavItem to="/login" icon="🔐" label="Login" collapsed={collapsed} />
            )}
          </nav>
        </div>
        <div className="px-3 py-4">
          {authenticated ? (
            <button onClick={() => authLogout()} className="w-full flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
              <span>🔓</span>
              {!collapsed && <span className="font-medium">Logout</span>}
            </button>
          ) : (
            <NavLink to="/login" className="w-full flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
              <span>🔐</span>
              {!collapsed && <span className="font-medium">Login</span>}
            </NavLink>
          )}
        </div>
      </div>
    </aside>
  );
}
