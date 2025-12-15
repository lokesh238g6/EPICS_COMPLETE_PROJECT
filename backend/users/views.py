from rest_framework import status, generics, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from django.contrib.auth import login, logout
from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
import logging

logger = logging.getLogger(__name__)

from .models import User, CompanyProfile
from .serializers import (
    UserRegistrationSerializer,
    UserLoginSerializer,
    UserProfileSerializer,
    CompanyProfileSerializer,
    PasswordChangeSerializer
)
from .serializers import SettingsSerializer, SettingsAuditSerializer
from .models import UserSettings, SettingsAudit
from django.utils import timezone
import json


class UserRegistrationView(APIView):
    """View for user registration."""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        try:
            logger.info('UserRegistrationView POST received: remote=%s, origin=%s, content_type=%s, content_length=%s',
                        request.META.get('REMOTE_ADDR'), request.META.get('HTTP_ORIGIN'),
                        request.META.get('CONTENT_TYPE'), request.META.get('CONTENT_LENGTH'))
        except Exception:
            logger.exception('Error logging registration request')
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            
            # Generate JWT tokens
            refresh = RefreshToken.for_user(user)
            
            return Response({
                'message': 'User registered successfully',
                'user': UserProfileSerializer(user).data,
                'tokens': {
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            }, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserLoginView(APIView):
    """View for user login."""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        try:
            logger.info('UserLoginView POST received: remote=%s, origin=%s, content_type=%s, content_length=%s, headers=%s',
                        request.META.get('REMOTE_ADDR'), request.META.get('HTTP_ORIGIN'),
                        request.META.get('CONTENT_TYPE'), request.META.get('CONTENT_LENGTH'),
                        {k: request.META.get(k) for k in ['HTTP_AUTHORIZATION','HTTP_X_CSRFTOKEN','HTTP_REFERER']})
        except Exception:
            logger.exception('Error logging login request')
        serializer = UserLoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            
            # Generate JWT tokens
            refresh = RefreshToken.for_user(user)
            
            # Optional: Create session for web interface
            login(request, user)
            
            return Response({
                'message': 'Login successful',
                'user': UserProfileSerializer(user).data,
                'tokens': {
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserLogoutView(APIView):
    """View for user logout."""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        try:
            logger.info('UserLogoutView POST received: remote=%s, origin=%s, content_type=%s',
                        request.META.get('REMOTE_ADDR'), request.META.get('HTTP_ORIGIN'), request.META.get('CONTENT_TYPE'))
        except Exception:
            logger.exception('Error logging logout request')
        try:
            # Get refresh token from request
            refresh_token = request.data.get('refresh_token')
            if refresh_token:
                # Blacklist the refresh token
                token = RefreshToken(refresh_token)
                token.blacklist()
            
            # Logout from session if user is authenticated
            if request.user.is_authenticated:
                logout(request)

            # Build response and expire session cookie on client
            resp = Response({
                'message': 'Logout successful',
                'clearClientData': True,
                'clientKeys': [
                    'whatif_tempSpecs', 'whatif_tempSpecs_ts', 'lastMachineSpecs', 'whatif_lastState',
                    'user_settings_cache', 'notifications_cache', 'auth_token', 'access_token', 'refresh_token',
                    'app_settings', 'machinePresets'
                ]
            }, status=status.HTTP_200_OK)

            # Expire session cookie (Django default 'sessionid') and optionally csrf cookie
            try:
                resp.delete_cookie('sessionid', path='/')
                resp.delete_cookie('csrftoken', path='/')
            except Exception:
                logger.exception('Failed to delete cookies on logout response')

            return resp
        except TokenError:
            return Response({
                'error': 'Invalid token'
            }, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            return Response({
                'error': 'Logout failed'
            }, status=status.HTTP_400_BAD_REQUEST)


class UserProfileView(generics.RetrieveUpdateAPIView):
    """View for user profile management."""
    
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        return self.request.user


class CompanyProfileView(generics.RetrieveUpdateAPIView):
    """View for company profile management."""
    
    serializer_class = CompanyProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        # Get or create company profile
        profile, created = CompanyProfile.objects.get_or_create(user=self.request.user)
        return profile


class PasswordChangeView(APIView):
    """View for password change."""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            user = request.user
            user.set_password(serializer.validated_data['new_password'])
            user.save()
            
            return Response({
                'message': 'Password changed successfully'
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def user_dashboard_data(request):
    """Get user dashboard data."""
    user = request.user
    
    # Get basic user info
    user_data = UserProfileSerializer(user).data
    
    # Get company profile if exists
    try:
        company_profile = CompanyProfileSerializer(user.company_profile).data
    except CompanyProfile.DoesNotExist:
        company_profile = None
    
    return Response({
        'user': user_data,
        'company_profile': company_profile,
    }, status=status.HTTP_200_OK) 


class UserSettingsView(APIView):
    """Get and update user settings."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Try to get user settings, fallback to defaults
        try:
            settings_obj, created = UserSettings.objects.get_or_create(user=request.user)
            # include latest 5 audit entries
            audits = SettingsAudit.objects.filter(user=request.user).order_by('-changed_at')[:5]
            from .serializers import SettingsAuditSerializer
            audits_ser = SettingsAuditSerializer(audits, many=True).data
            return Response({'settings': settings_obj.settings_json, 'audits': audits_ser}, status=status.HTTP_200_OK)
        except Exception:
            return Response({'error': 'Failed to load settings'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def post(self, request):
        serializer = SettingsSerializer(data=request.data.get('settings') or request.data)
        if not serializer.is_valid():
            return Response({'error': serializer.errors, 'code': 400}, status=status.HTTP_400_BAD_REQUEST)

        validated = serializer.validated_data
        try:
            settings_obj, created = UserSettings.objects.get_or_create(user=request.user)
            # Compute a simple diff for audit (previous vs new)
            prev = settings_obj.settings_json or {}
            new = validated
            # store
            settings_obj.settings_json = new
            settings_obj.save()

            diff = {
                'previous': prev,
                'new': new,
            }
            audit = SettingsAudit.objects.create(
                user=request.user,
                diff_json=diff,
                changed_by=str(request.user.username),
            )

            return Response({'settings': settings_obj.settings_json, 'audit': {'id': audit.id, 'changed_at': audit.changed_at}}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({'error': 'Failed to save settings', 'details': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ExportSettingsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            settings_obj, created = UserSettings.objects.get_or_create(user=request.user)
            return Response({'settings': settings_obj.settings_json}, status=status.HTTP_200_OK)
        except Exception:
            return Response({'error': 'Failed to export settings'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ImportSettingsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        payload = request.data.get('settings') or request.data
        # validate
        serializer = SettingsSerializer(data=payload)
        if not serializer.is_valid():
            return Response({'error': serializer.errors, 'code': 400}, status=status.HTTP_400_BAD_REQUEST)
        try:
            settings_obj, created = UserSettings.objects.get_or_create(user=request.user)
            prev = settings_obj.settings_json or {}
            settings_obj.settings_json = serializer.validated_data
            settings_obj.save()
            diff = {'previous': prev, 'new': serializer.validated_data}
            audit = SettingsAudit.objects.create(user=request.user, diff_json=diff, changed_by=str(request.user.username))
            return Response({'settings': settings_obj.settings_json, 'audit': {'id': audit.id, 'changed_at': audit.changed_at}}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({'error': 'Failed to import settings', 'details': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class UserStatusView(APIView):
    """Return authentication status and user info if authenticated."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if request.user and request.user.is_authenticated:
            return Response({'authenticated': True, 'user': UserProfileSerializer(request.user).data}, status=status.HTTP_200_OK)
        return Response({'authenticated': False}, status=status.HTTP_200_OK)