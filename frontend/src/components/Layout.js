import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import NotificationCenter from './NotificationCenter';
import { getNotificationHistory } from '../utils/notifications';

const Layout = ({ children }) => {
  const { user, isAuthenticated, logout, loading } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [collapsed, setCollapsed] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sidebar_collapsed')) || false } catch (e) { return false }
  });

  const fetchUnread = async () => {
    try {
      const res = await getNotificationHistory();
      const list = res.notifications || res || [];
      const unread = list.filter(x => !x.read).length;
      setUnreadCount(unread);
    } catch (e) { }
  };

  useEffect(() => { if (isAuthenticated) fetchUnread(); }, [isAuthenticated]);

  const handleToggle = () => { setCollapsed(c => { localStorage.setItem('sidebar_collapsed', JSON.stringify(!c)); return !c }) };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      <Sidebar collapsed={collapsed} onToggle={handleToggle} onLogout={logout} />
      <div className={`flex-1 min-h-screen transition-all duration-200 ${collapsed ? 'pl-16' : 'pl-64'}`} style={{ marginLeft: 0 }}>
        <Topbar onToggleNotifications={() => { setShowNotifications(true); fetchUnread(); }} unreadCount={unreadCount} user={user} />
        <main className="p-6">
          <div className="max-w-full">
            {children}
          </div>
        </main>
      </div>
      {showNotifications && <NotificationCenter onClose={() => setShowNotifications(false)} />}
    </div>
  );
};

export default Layout;