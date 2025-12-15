from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from django.shortcuts import get_object_or_404
from .models import UserPushSubscription, UserNotification, UserNotificationPref
from .serializers import PushSubscriptionSerializer, UserNotificationSerializer, UserNotificationPrefSerializer
from django.conf import settings
from django.contrib.auth import get_user_model
import json

User = get_user_model()

# For sending web push
try:
    from pywebpush import webpush, WebPushException
except Exception:
    webpush = None
    WebPushException = Exception

class VapidPublicView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        return Response({'publicKey': getattr(settings, 'VAPID_PUBLIC_KEY', '')})

class SubscribeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PushSubscriptionSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({'error': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        sub = serializer.validated_data['subscription']
        # save
        obj = UserPushSubscription.objects.create(user=request.user, subscription_json=sub)
        # enable user pref
        pref, _ = UserNotificationPref.objects.get_or_create(user=request.user)
        pref.push_enabled = True
        pref.save()
        return Response({'status':'subscribed'}, status=status.HTTP_201_CREATED)

class UnsubscribeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        # Accept either full subscription JSON or an endpoint string
        sub = request.data.get('subscription')
        endpoint = request.data.get('endpoint')
        if not sub and not endpoint:
            return Response({'error':'no subscription or endpoint provided'}, status=status.HTTP_400_BAD_REQUEST)
        qs = UserPushSubscription.objects.filter(user=request.user)
        if sub:
            qs = qs.filter(subscription_json=sub)
        elif endpoint:
            qs = qs.filter(subscription_json__icontains=endpoint)
        deleted, _ = qs.delete()
        return Response({'status':'unsubscribed', 'deleted': deleted}, status=status.HTTP_200_OK)

class SendNotificationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        payload = request.data
        user_id = payload.get('user_id')
        channels = payload.get('channels', {})
        title = payload.get('title') or 'Notification'
        body = payload.get('body') or ''
        data = payload.get('data') or {}

        # dispatch based on channels
        targets = []
        if user_id:
            user = get_object_or_404(User, pk=user_id)
            # create in-app record
            if channels.get('in_app', True):
                UserNotification.objects.create(user=user, title=title, body=body, data_json=data)
            # push
            if channels.get('push', False):
                subs = UserPushSubscription.objects.filter(user=user)
                for s in subs:
                    try:
                        if webpush and settings.VAPID_PRIVATE_KEY and settings.VAPID_PUBLIC_KEY:
                            webpush(subscription_info=s.subscription_json, data=json.dumps({'title':title,'body':body,'data':data}), vapid_private_key=settings.VAPID_PRIVATE_KEY, vapid_claims={"sub": "mailto:" + settings.DEFAULT_FROM_EMAIL})
                        else:
                            # fallback: just log or skip
                            pass
                    except WebPushException as e:
                        # if expired or gone, delete
                        try:
                            if e.response and e.response.status_code == 410:
                                s.delete()
                        except Exception:
                            pass
            return Response({'status':'dispatched'})
        else:
            return Response({'error':'user_id required'}, status=status.HTTP_400_BAD_REQUEST)

class SendTestEmailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        # Simplified: queue or send an email to request.user.email
        # Real impl should use Celery or email backend
        try:
            # create a simple notification record
            UserNotification.objects.create(user=request.user, title='Test Email Sent', body='A test email was requested. Please check your inbox.')
            return Response({'status':'ok'})
        except Exception as e:
            return Response({'error':str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class HistoryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        items = UserNotification.objects.filter(user=request.user).order_by('-created_at')[:50]
        ser = UserNotificationSerializer(items, many=True).data
        return Response({'notifications': ser})

class CloseNotificationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk=None):
        # allow id from URL or body
        notif_id = pk or request.data.get('id')
        if not notif_id:
            return Response({'error':'id required'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            notif = UserNotification.objects.get(pk=notif_id)
        except UserNotification.DoesNotExist:
            return Response({'error':'not found'}, status=status.HTTP_404_NOT_FOUND)
        if notif.user != request.user:
            return Response({'error':'forbidden'}, status=status.HTTP_403_FORBIDDEN)
        # Idempotent: set read and closed_at if not already
        changed = False
        from django.utils import timezone
        if not notif.read:
            notif.read = True
            changed = True
        if not getattr(notif, 'closed_at', None):
            notif.closed_at = timezone.now()
            changed = True
        if changed:
            notif.save()
        return Response({'success': True})
