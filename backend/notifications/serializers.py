from rest_framework import serializers
from .models import UserNotification, UserPushSubscription, UserNotificationPref

class PushSubscriptionSerializer(serializers.Serializer):
    subscription = serializers.JSONField()
    channels = serializers.DictField(child=serializers.BooleanField(), required=False)

class UserNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserNotification
        fields = ['id','type','title','body','data_json','read','closed_at','created_at']

class UserPushSubscriptionModelSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserPushSubscription
        fields = ['id','user','subscription_json','created_at']

class UserNotificationPrefSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserNotificationPref
        fields = ['push_enabled','email_enabled','email_freq','last_sent_at']
 