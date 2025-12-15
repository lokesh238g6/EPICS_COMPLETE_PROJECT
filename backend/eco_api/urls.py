"""
URL configuration for eco_api project.
"""
from django.http import HttpResponse
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from django.http import JsonResponse
from .views_diagnostics import HealthAPIView, AuthStatusAPIView, DebugInfoAPIView
from .views_diagnostics import EchoRequestAPIView, CSRFCookieView

urlpatterns = [
    # Root path - welcome message
    path('', lambda request: HttpResponse("Welcome to the EPICS Project API! 🚀<br><br>Available endpoints:<br>- /admin/ - Django admin<br>- /api/auth/ - Authentication endpoints<br>- /api/invoices/ - Invoice management<br>- /api/analytics/ - Analytics data<br>- /api/recommendations/ - Recommendations<br>- /api/simulations/ - Simulations", content_type="text/html"), name='home'),
    
    path('admin/', admin.site.urls),
    
    # JWT Authentication
    path('api/auth/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    # Lightweight auth status endpoint used by frontend health checks
    path('api/auth/status/', AuthStatusAPIView.as_view(), name='auth-status'),
    # Health endpoint
    path('api/health/', HealthAPIView.as_view(), name='health'),
    # Dev-only debug info (admin only)
    path('api/debug/info/', DebugInfoAPIView.as_view(), name='debug-info'),
    # Dev echo endpoint to inspect request headers (safe for local debugging)
    path('api/debug/echo/', EchoRequestAPIView.as_view(), name='debug-echo'),
    # CSRF cookie fetch endpoint for SPA
    path('api/auth/csrf/', CSRFCookieView.as_view(), name='auth-csrf'),
    
    # API root endpoint
    path('api/', lambda request: HttpResponse("EPICS Project API 🚀<br><br>Available endpoints:<br>- /api/auth/ - Authentication<br>- /api/invoices/ - Invoice management<br>- /api/analytics/ - Analytics data<br>- /api/recommendations/ - AI recommendations<br>- /api/simulations/ - What-if simulations", content_type="text/html"), name='api_root'),
    
    # API endpoints
    path('api/auth/', include('users.urls')),
    path('api/invoices/', include('invoices.urls')),
    path('api/analytics/', include('analytics.urls')),
    path('api/recommendations/', include('recommendations.urls')),
    path('api/simulations/', include('simulations.urls')),
    path('api/notifications/', include('notifications.urls')),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT) 