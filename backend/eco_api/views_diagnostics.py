from django.http import JsonResponse
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework import status
from django.db import connections, OperationalError


class HealthAPIView(APIView):
    """Public health endpoint returning basic status and server time."""
    permission_classes = [AllowAny]

    def get(self, request):
        import datetime
        return Response({
            'status': 'ok',
            'time': datetime.datetime.utcnow().isoformat() + 'Z',
            'version': getattr(settings, 'APP_VERSION', '0.0.0'),
        })


class AuthStatusAPIView(APIView):
    """Return minimal auth state used by frontend health checks."""
    permission_classes = [AllowAny]

    def get(self, request):
        user = request.user
        if user and user.is_authenticated:
            # minimal safe user info
            return Response({
                'authenticated': True,
                'user': {
                    'id': user.id,
                    'username': getattr(user, 'username', None),
                    'email': getattr(user, 'email', None),
                }
            })

        return Response({'authenticated': False})


class DebugInfoAPIView(APIView):
    """Dev-only debug info: server config and DB health. Protected by admin permission.

    Do NOT expose secrets here. This is intended for local/dev troubleshooting only.
    """
    permission_classes = [IsAdminUser]

    def get(self, request):
        # Basic server info
        info = {
            'host': getattr(settings, 'ALLOWED_HOSTS', []),
            'debug': bool(getattr(settings, 'DEBUG', False)),
            'env': 'development' if getattr(settings, 'DEBUG', False) else 'production',
            'app_version': getattr(settings, 'APP_VERSION', '0.0.0'),
        }

        # Database connection health
        db_ok = False
        db_error = None
        try:
            conn = connections['default']
            c = conn.cursor()
            c.execute('SELECT 1')
            _ = c.fetchone()
            db_ok = True
        except OperationalError as e:
            db_error = str(e)

        info['db'] = {
            'engine': settings.DATABASES.get('default', {}).get('ENGINE'),
            'name': settings.DATABASES.get('default', {}).get('NAME'),
            'healthy': db_ok,
            'error': db_error,
        }

        # Do not include any secret keys, tokens, or passwords
        return Response(info)


class EchoRequestAPIView(APIView):
    """Dev helper: echo back request headers/meta for debugging CORS/CSRF.

    Do NOT enable in production. Returns a small, sanitized view of request META.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        # Collect a few headers and meta fields helpful for debugging
        meta = {}
        for k, v in request.META.items():
            if k.startswith('HTTP_') or k in ('CONTENT_TYPE', 'CONTENT_LENGTH', 'REMOTE_ADDR'):
                # normalize header names (remove HTTP_ prefix)
                name = k[5:] if k.startswith('HTTP_') else k
                meta[name] = v

        # Also include cookies keys (names only)
        cookies = list(request.COOKIES.keys())

        return Response({
            'path': request.path,
            'method': request.method,
            'meta': meta,
            'cookies': cookies,
        })


@method_decorator(ensure_csrf_cookie, name='dispatch')
class CSRFCookieView(APIView):
    """Minimal endpoint to set the CSRF cookie for SPA clients.

    Frontend performs a GET to /api/auth/csrf/ early (e.g. app init) so that
    subsequent POST/PUT/PATCH/DELETE requests can include the X-CSRFToken header.
    Returns 204 to keep payload minimal.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({'detail': 'csrf cookie set'}, status=204)
