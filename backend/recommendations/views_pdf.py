from rest_framework import status, permissions
from rest_framework.authentication import SessionAuthentication
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
import os
import json

from .pdf_analyzer import PDFAnalyzer
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
import logging

logger = logging.getLogger(__name__)

class CsrfExemptSessionAuthentication(SessionAuthentication):
    """Session auth subclass that skips CSRF enforcement.
    Needed because DRF's SessionAuthentication enforces CSRF inside the auth flow
    even if the view is marked csrf_exempt. For anonymous, public file uploads we
    disable CSRF here and rely on other security controls (size limits, content-type checks).
    In production prefer JWT-only auth or add explicit CSRF header from frontend."""
    def enforce_csrf(self, request):
        return  # do nothing to bypass CSRF check

@method_decorator(csrf_exempt, name='dispatch')
class PDFAnalysisView(APIView):
    """
    API endpoint for PDF upload and analysis.
    """
    parser_classes = (MultiPartParser, FormParser)
    permission_classes = [permissions.AllowAny]  # Allow unauthenticated access
    # Disable SessionAuthentication CSRF enforcement for this public endpoint.
    authentication_classes = [CsrfExemptSessionAuthentication]
    
    def post(self, request, *args, **kwargs):
        # Diagnostic logging to help debug 403/Forbidden issues when uploads fail
        try:
            logger.info("PDFAnalysisView request received: method=%s, remote=%s, origin=%s, content_length=%s, content_type=%s",
                        request.method,
                        request.META.get('REMOTE_ADDR'),
                        request.META.get('HTTP_ORIGIN'),
                        request.META.get('CONTENT_LENGTH'),
                        request.META.get('CONTENT_TYPE'))
            # Log presence of CSRF and auth headers
            logger.debug("Headers: X-CSRFToken=%s, Authorization=%s",
                         request.META.get('HTTP_X_CSRFTOKEN'),
                         request.META.get('HTTP_AUTHORIZATION'))
        except Exception:
            logger.exception('Error logging incoming PDFAnalysisView request')
        pdf_file = request.FILES.get('file')
        
        if not pdf_file:
            return Response(
                {'error': 'No file provided'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Check if file is a PDF
        if not pdf_file.name.lower().endswith('.pdf'):
            return Response(
                {'error': 'File must be a PDF'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Analyze the PDF
            analyzer = PDFAnalyzer()
            analysis_result = analyzer.analyze_pdf(pdf_file)
            
            # Convert Decimal objects to float for JSON serialization
            for category, value in analysis_result['carbon_footprint'].items():
                if isinstance(value, (int, float)) or hasattr(value, '__float__'):
                    analysis_result['carbon_footprint'][category] = float(value)
            
            # Only convert numeric specifications to float (skip boolean flags like 'unrelated_file')
            for key, value in list(analysis_result['specifications'].items()):
                if isinstance(value, (int, float)) or (hasattr(value, '__float__') and not isinstance(value, bool)):
                    try:
                        analysis_result['specifications'][key] = float(value)
                    except (ValueError, TypeError):
                        pass  # Keep non-numeric values as is
            
            return Response(analysis_result, status=status.HTTP_200_OK)
            
        except Exception as e:
            return Response(
                {'error': f'Error analyzing PDF: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def options(self, request, *args, **kwargs):
        # Respond to preflight OPTIONS explicitly to aid debugging and CORS
        try:
            logger.info('PDFAnalysisView OPTIONS preflight received: origin=%s, method=%s, headers=%s',
                        request.META.get('HTTP_ORIGIN'),
                        request.META.get('HTTP_ACCESS_CONTROL_REQUEST_METHOD'),
                        request.META.get('HTTP_ACCESS_CONTROL_REQUEST_HEADERS'))
        except Exception:
            logger.exception('Error logging OPTIONS preflight')
        return Response(status=status.HTTP_200_OK)