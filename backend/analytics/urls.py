from django.urls import path
from . import views

app_name = 'analytics'

urlpatterns = [
    path('', views.AnalyticsDashboardView.as_view(), name='dashboard'),
    path('carbon-score/', views.CarbonScoreView.as_view(), name='carbon-score'),
    path('breakdown/', views.BreakdownView.as_view(), name='breakdown'),
    path('timeline/', views.TimelineView.as_view(), name='timeline'),
    path('material-breakdown/', views.MaterialBreakdownView.as_view(), name='material-breakdown'),
    path('supplier-breakdown/', views.SupplierBreakdownView.as_view(), name='supplier-breakdown'),
    path('trends/', views.TrendsView.as_view(), name='trends'),
    path('reports/', views.ReportsView.as_view(), name='reports'),
] 