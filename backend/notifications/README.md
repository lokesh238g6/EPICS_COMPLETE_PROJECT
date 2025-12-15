Notifications app
=================

Endpoints:
- `GET /api/notifications/vapid-public/` - returns public vapid key (auth required)
- `POST /api/notifications/subscribe/` - save a push subscription JSON (auth required)
- `POST /api/notifications/unsubscribe/` - remove subscription; accepts `{ subscription }` or `{ endpoint }` (auth required)
- `POST /api/notifications/<id>/close/` - mark a notification closed/read (auth required)
- `GET /api/notifications/history/` - list recent notifications (auth required)

Behavior:
- Closing a notification is idempotent and sets `read=true` and `closed_at` timestamp.
- Unsubscribe accepts endpoint and will remove matching subscriptions for the authenticated user.

Notes for developers:
- After model changes run `python manage.py makemigrations notifications` and `python manage.py migrate`.
- The server uses `pywebpush` to send push messages when VAPID keys are configured.
