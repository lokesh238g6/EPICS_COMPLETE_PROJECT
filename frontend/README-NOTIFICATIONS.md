Frontend notification close integration
=====================================

Usage:

1. Import the helper and attach to your notification list container after rendering notifications:

```js
import { attachDelegatedClose } from './utils/notifications_close';

// call once after NotificationCenter mounts
attachDelegatedClose('.notification-list');
```

2. Ensure your notification list uses `.notification-list` as container and each item uses `.notification-item` and contains a close button with `data-action="notif-close"` and `data-id` (the notification id).

3. CSS is in `src/styles/notifications.css` — import it in your Notification components or global CSS.

4. The helper will queue close requests locally when offline and flush when the browser goes online.
