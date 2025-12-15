import React, { useEffect, useState } from 'react';
import { getNotificationHistory } from '../utils/notifications';
import NotificationItem from './NotificationItem';
import { attachDelegatedClose, flushQueue } from '../utils/notifications_close';
import '../styles/notifications.css';

const NotificationCenter = ({ onClose }) => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const res = await getNotificationHistory();
        if (mounted) setNotifications(res.notifications || res || []);
      } catch (e) {
        console.error(e);
      } finally { if (mounted) setLoading(false); }
    })();
    return () => mounted = false;
  }, []);

  useEffect(() => {
    // attach delegated handler to list after notifications render
    attachDelegatedClose('.notification-list');
    // flush any queued closes when opening
    flushQueue();
  }, [notifications.length]);

  return (
    <div className="fixed right-4 top-16 w-96 bg-white shadow-lg rounded">
      <div className="p-3 border-b flex justify-between items-center">
        <div className="font-semibold">Notifications</div>
        <button onClick={onClose} className="btn-ghost">Close</button>
      </div>
      <div className="p-3 max-h-96 overflow-y-auto">
        {loading && <div>Loading…</div>}
        {!loading && notifications.length === 0 && <div className="text-sm text-gray-500">No notifications</div>}
        <ul className="notification-list" role="list">
          {notifications.map(n => (
            <NotificationItem key={n.id} id={n.id} title={n.title} body={n.body} />
          ))}
        </ul>
      </div>
    </div>
  );
};

export default NotificationCenter;
