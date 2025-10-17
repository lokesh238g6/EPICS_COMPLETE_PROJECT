from rest_framework import status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
import os
import json

from .pdf_analyzer import PDFAnalyzer

class PDFAnalysisView(APIView):
    """
    API endpoint for PDF upload and analysis.
    """
    parser_classes = (MultiPartParser, FormParser)
    permission_classes = [permissions.AllowAny]  # Allow unauthenticated access
    
    def post(self, request, *args, **kwargs):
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
                analysis_result['carbon_footprint'][category] = float(value)
            
            for key, value in analysis_result['specifications'].items():
                analysis_result['specifications'][key] = float(value)
            
            return Response(analysis_result, status=status.HTTP_200_OK)
            
        except Exception as e:
            return Response(
                {'error': f'Error analyzing PDF: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )