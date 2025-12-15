from django.db import models
from django.conf import settings

class UserNotification(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    type = models.CharField(max_length=50, default='info')
    title = models.CharField(max_length=255)
    body = models.TextField()
    data_json = models.JSONField(default=dict, blank=True)
    read = models.BooleanField(default=False)
    closed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Notification {self.id} to {self.user}"

class UserPushSubscription(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='push_subscriptions')
    subscription_json = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"PushSubscription {self.id} for {self.user}"

class UserNotificationPref(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notification_pref')
    push_enabled = models.BooleanField(default=True)
    email_enabled = models.BooleanField(default=False)
    email_freq = models.CharField(max_length=20, default='weekly')
    last_sent_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"NotificationPref for {self.user}"