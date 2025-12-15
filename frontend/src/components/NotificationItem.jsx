import React from 'react';
import '../styles/notifications.css';

export default function NotificationItem({ id, title, body, onClose }) {
  return (
    <li className="notification-item" role="listitem" aria-labelledby={`notif-${id}`}>
      <div className="notif-body">
        <div id={`notif-${id}`} className="notif-title">{title}</div>
        <div className="notif-text">{body}</div>
      </div>
      <div className="notif-actions">
        <button type="button" className="notif-close" data-action="notif-close" data-id={id} aria-label="Close notification">×</button>
      </div>
    </li>
  );
}
