from django.urls import path
from . import views

app_name = 'notifications'

urlpatterns = [
    path('vapid-public/', views.VapidPublicView.as_view(), name='vapid-public'),
    path('subscribe/', views.SubscribeView.as_view(), name='subscribe'),
    path('unsubscribe/', views.UnsubscribeView.as_view(), name='unsubscribe'),
    path('send/', views.SendNotificationView.as_view(), name='send'),
    path('send-test-email/', views.SendTestEmailView.as_view(), name='send-test-email'),
    path('history/', views.HistoryView.as_view(), name='history'),
    path('<int:pk>/close/', views.CloseNotificationView.as_view(), name='close'),
]
