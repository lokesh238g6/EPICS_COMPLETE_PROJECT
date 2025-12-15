from django.urls import reverse
from rest_framework.test import APITestCase
from users.models import User
from notifications.models import UserNotification
from django.utils import timezone

class NotificationsTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='notifuser', password='pass')
        self.client.login(username='notifuser', password='pass')

    def test_subscribe_requires_data(self):
        url = reverse('notifications:subscribe')
        resp = self.client.post(url, data={}, format='json')
        self.assertEqual(resp.status_code, 400)

    def test_history_requires_auth(self):
        self.client.logout()
        url = reverse('notifications:history')
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, 403)

    def test_close_notification_idempotent(self):
        # create a notification
        notif = UserNotification.objects.create(user=self.user, title='Hi', body='Test')
        url = reverse('notifications:close', kwargs={'pk': notif.id})
        resp = self.client.post(url, data={}, format='json')
        self.assertEqual(resp.status_code, 200)
        notif.refresh_from_db()
        self.assertTrue(notif.read)
        self.assertIsNotNone(notif.closed_at)
        # second call should still return 200 and not fail
        resp2 = self.client.post(url, data={}, format='json')
        self.assertEqual(resp2.status_code, 200)
        notif.refresh_from_db()
        self.assertTrue(notif.read)
