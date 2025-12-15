import logging

logger = logging.getLogger('middleware_debug')

class Api403LoggerMiddleware:
    """Middleware to log request details when a response is 403 for /api/ paths.

    Useful for diagnosing CORS/CSRF/permission issues in development.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        try:
            if request.path.startswith('/api/') and response.status_code == 403:
                # Log request meta headers and basic info for diagnosis
                meta = {k: v for k, v in request.META.items() if k.startswith('HTTP_')}
                # Include a few important non-HTTP meta keys
                for key in ('CONTENT_TYPE', 'CONTENT_LENGTH', 'REMOTE_ADDR', 'REQUEST_METHOD'):
                    if key in request.META:
                        meta[key] = request.META[key]
                logger.warning('403 detected on %s; status=%s; meta=%s', request.path, response.status_code, meta)
        except Exception:
            logger.exception('Error while logging 403 for path %s', request.path)
        return response
