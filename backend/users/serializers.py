from rest_framework import serializers
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from .models import User, CompanyProfile
from .models import UserSettings, SettingsAudit
import datetime
from django.utils import timezone


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for user registration."""
    
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True)
    
    class Meta:
        model = User
        fields = [
            'username', 'email', 'password', 'password_confirm',
            'first_name', 'last_name', 'company_name', 'company_size',
            'industry_sector', 'phone_number', 'country', 'language'
        ]
        extra_kwargs = {
            'password': {'write_only': True},
            'password_confirm': {'write_only': True},
        }
    
    def validate(self, attrs):
        """Validate that passwords match."""
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError("Passwords don't match")
        return attrs
    
    def create(self, validated_data):
        """Create a new user."""
        validated_data.pop('password_confirm')
        user = User.objects.create_user(**validated_data)
        return user


class UserLoginSerializer(serializers.Serializer):
    """Serializer for user login."""
    
    username = serializers.CharField()
    password = serializers.CharField()
    
    def validate(self, attrs):
        """Validate user credentials."""
        username = attrs.get('username')
        password = attrs.get('password')
        
        if username and password:
            user = authenticate(username=username, password=password)
            if not user:
                raise serializers.ValidationError('Invalid credentials')
            if not user.is_active:
                raise serializers.ValidationError('User account is disabled')
            attrs['user'] = user
        else:
            raise serializers.ValidationError('Must include username and password')
        
        return attrs


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer for user profile."""
    
    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'company_name', 'company_size', 'industry_sector',
            'phone_number', 'address', 'country', 'language',
            'timezone', 'carbon_reduction_target', 'target_year',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class CompanyProfileSerializer(serializers.ModelSerializer):
    """Serializer for company profile."""
    
    class Meta:
        model = CompanyProfile
        fields = [
            'id', 'registration_number', 'tax_id', 'website',
            'sustainability_officer', 'sustainability_contact_email',
            'iso_14001_certified', 'iso_9001_certified', 'other_certifications',
            'has_environmental_policy', 'environmental_policy_date',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class PasswordChangeSerializer(serializers.Serializer):
    """Serializer for password change."""
    
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, validators=[validate_password])
    new_password_confirm = serializers.CharField(required=True)
    
    def validate(self, attrs):
        """Validate password change."""
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError("New passwords don't match")
        return attrs
    
    def validate_old_password(self, value):
        """Validate old password."""
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Old password is incorrect')
        return value 


class SettingsSerializer(serializers.Serializer):
    """Serializer for user settings payload with server-side validation."""

    preferences = serializers.DictField(child=serializers.CharField(), required=False)
    units = serializers.DictField(child=serializers.CharField(), required=False)
    machineDefaults = serializers.DictField(required=False)
    behavior = serializers.DictField(required=False)

    def validate(self, attrs):
        # Basic structural validation
        md = attrs.get('machineDefaults') or {}
        # powerRating_kW > 0 if present
        pr = md.get('powerRating_kW')
        if pr is not None:
            try:
                prv = float(pr)
                if prv <= 0:
                    raise serializers.ValidationError({'machineDefaults': {'powerRating_kW': 'Must be > 0'}})
            except ValueError:
                raise serializers.ValidationError({'machineDefaults': {'powerRating_kW': 'Must be a number'}})

        # efficiency_pct 0-100
        eff = md.get('efficiency_pct')
        if eff is not None:
            try:
                ev = float(eff)
                if ev < 0 or ev > 100:
                    raise serializers.ValidationError({'machineDefaults': {'efficiency_pct': 'Must be between 0 and 100'}})
            except ValueError:
                raise serializers.ValidationError({'machineDefaults': {'efficiency_pct': 'Must be a number'}})

        # runtime_hours integer >= 0
        rt = md.get('runtime_hours')
        if rt is not None:
            try:
                rtv = int(rt)
                if rtv < 0:
                    raise serializers.ValidationError({'machineDefaults': {'runtime_hours': 'Must be >= 0'}})
            except ValueError:
                raise serializers.ValidationError({'machineDefaults': {'runtime_hours': 'Must be integer'}})

        # units.system must be metric or imperial
        units = attrs.get('units') or {}
        if 'system' in units:
            if units['system'] not in ('metric', 'imperial'):
                raise serializers.ValidationError({'units': {'system': 'Must be "metric" or "imperial"'}})

        return attrs


class SettingsAuditSerializer(serializers.ModelSerializer):
    class Meta:
        model = SettingsAudit
        fields = ['id', 'user', 'diff_json', 'changed_by', 'changed_at']