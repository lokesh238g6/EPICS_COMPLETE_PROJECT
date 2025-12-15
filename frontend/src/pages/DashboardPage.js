import React, { useState, useEffect } from 'react';
import { analyticsAPI, invoiceAPI, recommendationsAPI } from '../services/api';
import { Link, useLocation, useNavigate } from 'react-router-dom';

const DashboardPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState({
    carbonScore: 0,
    invoicesProcessed: 0,
    recommendations: 0,
    loading: true,
    error: null,
    pdfData: null
  });

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setDashboardData(prev => ({ ...prev, loading: true, error: null }));
        
        // Check for PDF data in sessionStorage (clears when browser closes)
        const pdfDataString = sessionStorage.getItem('pdf_carbon_data');
        const pdfData = pdfDataString ? JSON.parse(pdfDataString) : null;
        
        console.log('Dashboard loading PDF data:', pdfData);
        
        // Fetch all dashboard data in parallel
        const [carbonScoreData, invoicesData, recommendationsData] = await Promise.allSettled([
          analyticsAPI.getCarbonScore(),
          invoiceAPI.getStatistics(),
          recommendationsAPI.getAll()
        ]);

        // Calculate carbon score based on PDF data if available
        let calculatedCarbonScore = carbonScoreData.status === 'fulfilled' ? carbonScoreData.value.score || 85 : 85;
        
        if (pdfData && pdfData.footprint) {
          // For unrelated files, show score as 0
          if (pdfData.isUnrelatedFile) {
            calculatedCarbonScore = 0;
          } else {
            // Calculate score based on total carbon footprint
            // Lower footprint = higher score (scale: 0-1000 kg CO₂e maps to 100-0 score)
            const totalFootprint = pdfData.footprint.total || 0;
            if (totalFootprint === 0) {
              calculatedCarbonScore = 100;
            } else if (totalFootprint < 100) {
              calculatedCarbonScore = Math.max(85, 100 - Math.floor(totalFootprint / 10));
            } else if (totalFootprint < 500) {
              calculatedCarbonScore = Math.max(50, 85 - Math.floor((totalFootprint - 100) / 20));
            } else {
              calculatedCarbonScore = Math.max(20, 50 - Math.floor((totalFootprint - 500) / 50));
            }
          }
        }

        // Calculate recommendations count - prioritize PDF suggestions if available
        let recommendationsCount = 12; // default
        if (pdfData && pdfData.suggestions && Array.isArray(pdfData.suggestions)) {
          recommendationsCount = pdfData.suggestions.length;
          console.log('Dashboard: Using PDF suggestions count:', recommendationsCount);
        } else if (recommendationsData.status === 'fulfilled' && recommendationsData.value) {
          recommendationsCount = recommendationsData.value.length || 12;
          console.log('Dashboard: Using API recommendations count:', recommendationsCount);
        } else {
          console.log('Dashboard: Using default recommendations count:', recommendationsCount);
        }

        const newData = {
          carbonScore: calculatedCarbonScore,
          invoicesProcessed: invoicesData.status === 'fulfilled' ? invoicesData.value.total || 24 : 24,
          recommendations: recommendationsCount,
          loading: false,
          error: null,
          pdfData: pdfData
        };

        console.log('Dashboard: Final data with recommendations:', newData.recommendations);

        setDashboardData(newData);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        setDashboardData(prev => ({
          ...prev,
          loading: false,
          error: 'Failed to load dashboard data'
        }));
      }
    };

    fetchDashboardData();
    
    // Listen for storage changes (when PDF is uploaded in AI Suggestions page from another tab)
    const handleStorageChange = (e) => {
      if (e.key === 'pdf_carbon_data') {
        console.log('PDF data updated from another tab, refreshing dashboard...');
        fetchDashboardData();
      }
    };
    
    // Listen for custom event (when PDF is uploaded in AI Suggestions page in same tab)
    const handlePdfDataUpdate = (e) => {
      console.log('PDF data updated in same tab, refreshing dashboard...', e.detail);
      fetchDashboardData();
    };
    
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('pdfDataUpdated', handlePdfDataUpdate);
    
    // Also check for updates when window regains focus
    const handleFocus = () => {
      fetchDashboardData();
    };
    
    window.addEventListener('focus', handleFocus);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('pdfDataUpdated', handlePdfDataUpdate);
      window.removeEventListener('focus', handleFocus);
    };
  }, [location]); // Refresh when navigating to dashboard

  // Respond to auth events: clear dashboard on logout, refresh on login
  useEffect(() => {
    const handleLoggedOut = () => {
      setDashboardData({
        carbonScore: 0,
        invoicesProcessed: 0,
        recommendations: 0,
        loading: false,
        error: null,
        pdfData: null
      });
    };

    const handleLoggedIn = () => {
      // trigger the existing focus handler to refetch dashboard data
      try { window.dispatchEvent(new Event('focus')); } catch (e) {}
    };

    window.addEventListener('auth:loggedOut', handleLoggedOut);
    window.addEventListener('auth:loggedIn', handleLoggedIn);
    return () => {
      window.removeEventListener('auth:loggedOut', handleLoggedOut);
      window.removeEventListener('auth:loggedIn', handleLoggedIn);
    };
  }, []);

  if (dashboardData.loading) {
    return (
      <div className="p-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Dashboard</h1>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (dashboardData.error) {
    return (
      <div className="p-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Dashboard</h1>
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-600">{dashboardData.error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        {dashboardData.pdfData && (
          <div className="bg-green-100 text-green-800 px-4 py-2 rounded-lg text-sm font-medium">
            ✓ Using data from recent PDF analysis
          </div>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card-elevated p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Carbon Score</h3>
          <p className={`text-3xl font-bold ${dashboardData.carbonScore === 0 ? 'text-red-600' : dashboardData.carbonScore >= 80 ? 'text-green-600' : dashboardData.carbonScore >= 60 ? 'text-yellow-600' : 'text-orange-600'}`}>
            {dashboardData.carbonScore === 0 ? '000' : `${dashboardData.carbonScore}%`}
          </p>
          <p className="text-sm text-gray-600">
            {dashboardData.carbonScore === 0 ? 'No machine data' :
             dashboardData.carbonScore >= 80 ? 'Excellent' : 
             dashboardData.carbonScore >= 60 ? 'Good' : 'Needs Improvement'} environmental impact
          </p>
        </div>
        
        {dashboardData.pdfData && dashboardData.pdfData.footprint && (
          <div className="card-elevated p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Total Carbon Footprint</h3>
            <p className="text-3xl font-bold text-blue-600">{dashboardData.pdfData.footprint.total.toFixed(2)}</p>
            <p className="text-sm text-gray-600">kg CO₂e from analysis</p>
          </div>
        )}
        
        <div className="card-elevated p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Invoices Processed</h3>
          <p className="text-3xl font-bold text-blue-600">{dashboardData.invoicesProcessed}</p>
          <p className="text-sm text-gray-600">This month</p>
        </div>
        <div className="card-elevated p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Recommendations</h3>
          <p className="text-3xl font-bold text-purple-600">{dashboardData.recommendations}</p>
          <p className="text-sm text-gray-600">Available suggestions</p>
        </div>
      </div>
      
      {/* PDF Analysis Data Section */}
      {dashboardData.pdfData && (
        <div className="mt-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-bold text-gray-900">Recent PDF Analysis</h2>
            <div className="text-sm text-gray-500">
              Analyzed on {new Date(dashboardData.pdfData.timestamp).toLocaleString()}
            </div>
          </div>
          
          <div className="card-elevated p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Machine Specifications</h3>
                <div className="space-y-2">
                  {Object.entries(dashboardData.pdfData.specifications).map(([key, value]) => (
                    <div key={key} className="flex justify-between border-b pb-2">
                      <span className="text-gray-600 capitalize">{key.replace('_', ' ')}:</span>
                      <span className="font-medium">{value} {key.includes('power') ? 'kW' : key.includes('weight') ? 'kg' : key.includes('hours') ? 'hrs' : ''}</span>
                    </div>
                  ))}
                </div>
              </div>
              
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Carbon Footprint</h3>
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(dashboardData.pdfData.footprint).filter(([key]) => key !== 'total').map(([key, value]) => (
                    <div key={key} className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-sm text-gray-500 capitalize">{key.replace('_', ' ')}</div>
                      <div className="text-lg font-semibold">{value.toFixed(2)} <span className="text-xs">kg CO₂e</span></div>
                    </div>
                  ))}
                </div>
                
                <div className="mt-4 bg-green-100 p-4 rounded-lg flex justify-between items-center">
                  <span className="font-medium">Total Carbon Footprint:</span>
                  <span className="text-xl font-bold">{dashboardData.pdfData.footprint.total.toFixed(2)} kg CO₂e</span>
                </div>
                
                <div className="mt-4 flex justify-end space-x-3">
                  <button
                    onClick={() => {
                      try {
                        const specs = dashboardData.pdfData?.specifications || {};
                        const footprint = dashboardData.pdfData?.footprint || {};
                        const machineSpecs = {
                          power_rating: specs.power_rating || specs.power_consumption || null,
                          runtime_hours: specs.runtime_hours || null,
                          weight: specs.weight || null,
                          water_liters: specs.water_usage || null,
                          efficiency_percent: specs.efficiency_percent || null,
                          load_percent: specs.load_percent || null,
                          fuel_type: specs.fuel_type || 'Electricity',
                          base: footprint || null,
                        };

                        // save to sessionStorage with a timestamp
                        sessionStorage.setItem('whatif_tempSpecs', JSON.stringify(machineSpecs));
                        sessionStorage.setItem('whatif_tempSpecs_ts', String(Date.now()));

                        // Prefer SPA navigation (history.pushState) if available to avoid full reload
                        try {
                          if (window.history && window.history.pushState) {
                            window.history.pushState({}, '', '/what-if');
                          }
                          // Dispatch custom event so What-If page can react without reload
                          window.dispatchEvent(new CustomEvent('navigateToWhatIf', { detail: machineSpecs }));
                        } catch (e) {
                          // ignore
                        }

                      } catch (e) {
                        console.error('Failed to save what-if specs to sessionStorage', e);
                      }
                      // navigate using react-router as fallback / to ensure route change
                      navigate('/what-if');
                    }}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                  >
                    Run Simulation
                  </button>
                  <Link to="/ai-suggestions" className="bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700">
                    Get Suggestions
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;