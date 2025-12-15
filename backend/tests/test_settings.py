import json
from django.urls import reverse
from rest_framework.test import APITestCase
from users.models import User

class SettingsApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='tester', password='pass123')
        self.client.login(username='tester', password='pass123')

    def test_get_settings_unauthenticated(self):
        self.client.logout()
        url = reverse('users:settings')
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, 403)

    def test_get_and_post_settings(self):
        url = reverse('users:settings')
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, 200)
        payload = {
            'machineDefaults': {'powerRating_kW': 25, 'runtime_hours': 100}
        }
        resp2 = self.client.post(url, data={'settings': payload}, format='json')
        self.assertEqual(resp2.status_code, 200)
        data = resp2.json()
        self.assertIn('settings', data)
