import React, { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { analyticsAPI } from '../services/api';

const CarbonScorePage = () => {
  const chartRef = useRef(null);
  const chartInstance = useRef(null);
  const [carbonData, setCarbonData] = useState({
    score: 85,
    breakdown: {
      energy: 35,
      waste: 25,
      supply: 20,
      transport: 15,
      water: 5
    },
    pdfData: null,
    loading: true,
    error: null
  });

  // Fetch carbon data from API or localStorage
  useEffect(() => {
    const fetchCarbonData = async () => {
      try {
        setCarbonData(prev => ({ ...prev, loading: true, error: null }));
        
        // Check if we have PDF analysis data in localStorage
        const pdfDataString = localStorage.getItem('pdf_carbon_data');
        const pdfData = pdfDataString ? JSON.parse(pdfDataString) : null;
        
        // If we have PDF data, use it as the primary source
        if (pdfData && pdfData.footprint) {
          const footprint = pdfData.footprint;
          
          // Calculate a score based on the footprint (lower is better)
          const maxFootprint = 1000; // Example threshold
          const calculatedScore = Math.max(0, Math.min(100, 100 - (footprint.total / maxFootprint * 100)));
          
          const newData = {
            score: Math.round(calculatedScore),
            breakdown: {
              energy: Math.round((footprint.energy / footprint.total) * 100) || 0,
              waste: Math.round((footprint.waste / footprint.total) * 100) || 0,
              material: Math.round((footprint.material / footprint.total) * 100) || 0,
              water: Math.round((footprint.water / footprint.total) * 100) || 0,
              other: 0
            },
            pdfData: pdfData,
            loading: false,
            error: null
          };
          
          // Ensure percentages add up to 100%
          const sum = Object.values(newData.breakdown).reduce((a, b) => a + b, 0);
          if (sum < 100) {
            newData.breakdown.other = 100 - sum;
          }
          
          setCarbonData(newData);
        } else {
          // Fallback to API data if no PDF data is available
          const [scoreData, breakdownData] = await Promise.allSettled([
            analyticsAPI.getCarbonScore(),
            analyticsAPI.getBreakdown()
          ]);

          const newData = {
            score: scoreData.status === 'fulfilled' ? scoreData.value.score || 85 : 85,
            breakdown: breakdownData.status === 'fulfilled' ? breakdownData.value : {
              energy: 35,
              waste: 25,
              supply: 20,
              transport: 15,
              water: 5
            },
            pdfData: null,
            loading: false,
            error: null
          };

          setCarbonData(newData);
        }
      } catch (error) {
        console.error('Error fetching carbon data:', error);
        setCarbonData(prev => ({
          ...prev,
          loading: false,
          error: 'Failed to load carbon data'
        }));
      }
    };

    fetchCarbonData();
  }, []);

  useEffect(() => {
    if (chartRef.current && !carbonData.loading) {
      // Destroy existing chart if it exists
      if (chartInstance.current) {
        chartInstance.current.destroy();
      }

      // Create new chart
      const ctx = chartRef.current.getContext('2d');
      
      // Prepare labels and data based on available breakdown fields
      const labels = [];
      const data = [];
      const colors = [
        '#10B981', // Green - Energy
        '#EF4444', // Red - Waste
        '#F59E0B', // Yellow - Material
        '#8B5CF6', // Purple - Water
        '#3B82F6'  // Blue - Other/Supply
      ];
      
      if ('energy' in carbonData.breakdown) {
        labels.push('Energy Usage');
        data.push(carbonData.breakdown.energy);
      }
      
      if ('waste' in carbonData.breakdown) {
        labels.push('Waste Management');
        data.push(carbonData.breakdown.waste);
      }
      
      if ('material' in carbonData.breakdown) {
        labels.push('Material Impact');
        data.push(carbonData.breakdown.material);
      }
      
      if ('water' in carbonData.breakdown) {
        labels.push('Water Usage');
        data.push(carbonData.breakdown.water);
      }
      
      if ('supply' in carbonData.breakdown) {
        labels.push('Supply Chain');
        data.push(carbonData.breakdown.supply);
      }
      
      if ('transport' in carbonData.breakdown) {
        labels.push('Transportation');
        data.push(carbonData.breakdown.transport);
      }
      
      if ('other' in carbonData.breakdown) {
        labels.push('Other');
        data.push(carbonData.breakdown.other);
      }
      
      chartInstance.current = new Chart(ctx, {
        type: 'pie',
        data: {
          labels: labels,
          datasets: [{
            data: data,
            backgroundColor: colors.slice(0, data.length),
            borderColor: '#ffffff',
            borderWidth: 2,
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                padding: 20,
                usePointStyle: true,
                font: {
                  size: 12
                }
              }
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  const label = context.label || '';
                  const value = context.parsed;
                  return `${label}: ${value}%`;
                }
              }
            }
          },
          animation: {
            animateRotate: true,
            duration: 1000
          }
        }
      });
    }

    // Cleanup function
    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
      }
    };
  }, [carbonData.breakdown]);

  if (carbonData.loading) {
    return (
      <div className="p-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Carbon Score</h1>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (carbonData.error) {
    return (
      <div className="p-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Carbon Score</h1>
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-red-600">{carbonData.error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Carbon Score</h1>
      
      {carbonData.pdfData && (
        <div className="bg-blue-50 border border-blue-200 rounded-md p-4 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            PDF Analysis Results
            <span className="text-sm font-normal text-gray-500 ml-2">
              (Analyzed on {new Date(carbonData.pdfData.timestamp).toLocaleString()})
            </span>
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <h3 className="text-md font-medium text-gray-800 mb-2">Machine Specifications:</h3>
              <div className="bg-white p-3 rounded-md border border-gray-200">
                <ul className="divide-y divide-gray-100">
                  {Object.entries(carbonData.pdfData.specifications).map(([key, value]) => (
                    <li key={key} className="py-2 flex justify-between">
                      <span className="text-gray-600 capitalize">{key.replace('_', ' ')}:</span>
                      <span className="font-medium">{value} {key.includes('power') ? 'kW' : key.includes('weight') ? 'kg' : key.includes('hours') ? 'hrs' : ''}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            
            <div>
              <h3 className="text-md font-medium text-gray-800 mb-2">Carbon Footprint Details:</h3>
              <div className="bg-white p-3 rounded-md border border-gray-200">
                <ul className="divide-y divide-gray-100">
                  {Object.entries(carbonData.pdfData.footprint).filter(([key]) => key !== 'total').map(([key, value]) => (
                    <li key={key} className="py-2 flex justify-between">
                      <span className="text-gray-600 capitalize">{key}:</span>
                      <span className="font-medium">{parseFloat(value).toFixed(2)} kg CO₂e</span>
                    </li>
                  ))}
                  <li className="py-2 flex justify-between font-bold">
                    <span>Total:</span>
                    <span>{parseFloat(carbonData.pdfData.footprint.total).toFixed(2)} kg CO₂e</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Current Score</h3>
          <div className="text-center">
            <div className="text-6xl font-bold text-green-600 mb-2">{carbonData.score}%</div>
            <p className="text-gray-600">
              {carbonData.score >= 80 ? 'Excellent' : 
               carbonData.score >= 60 ? 'Good' : 'Needs Improvement'} environmental impact
            </p>
            
            {carbonData.pdfData && (
              <div className="mt-4 text-sm text-gray-500">
                <p>Based on analysis of uploaded machine specifications</p>
                <button 
                  onClick={() => {
                    localStorage.removeItem('pdf_carbon_data');
                    window.location.reload();
                  }}
                  className="text-blue-600 underline mt-2"
                >
                  Clear PDF data and use default metrics
                </button>
              </div>
            )}
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Environmental Impact Breakdown</h3>
          <div className="relative h-80">
            <canvas ref={chartRef}></canvas>
          </div>
        </div>
      </div>
      
      {/* Improvement Suggestions */}
      {carbonData.pdfData && (
        <div className="mt-6">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Improvement Opportunities</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-green-500">
              <h4 className="font-medium text-gray-900">Energy Efficiency</h4>
              <p className="text-sm text-gray-600 mt-1">
                Consider upgrading to more energy-efficient equipment to reduce power consumption.
                {carbonData.pdfData.footprint.energy > 100 ? ' High priority - current energy usage is significant.' : ''}
              </p>
            </div>
            
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-blue-500">
              <h4 className="font-medium text-gray-900">Operational Optimization</h4>
              <p className="text-sm text-gray-600 mt-1">
                Reduce runtime hours through better scheduling and automation to minimize carbon footprint.
              </p>
            </div>
            
            <div className="bg-white p-4 rounded-lg shadow border-l-4 border-yellow-500">
              <h4 className="font-medium text-gray-900">Water Conservation</h4>
              <p className="text-sm text-gray-600 mt-1">
                Implement water recycling systems to reduce water consumption and associated carbon emissions.
                {carbonData.pdfData.footprint.water > 50 ? ' Consider as a priority area for improvement.' : ''}
              </p>
            </div>
          </div>
        </div>
      )}
      
      {/* Additional metrics below the chart */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">Energy Efficiency</h4>
          <div className="flex items-center">
            <div className="w-full bg-gray-200 rounded-full h-2 mr-3">
              <div className="bg-green-500 h-2 rounded-full" style={{width: `${carbonData.pdfData ? Math.min(100, 100 - carbonData.breakdown.energy) : 90}%`}}></div>
            </div>
            <span className="text-sm font-medium text-gray-700">{carbonData.pdfData ? Math.min(100, 100 - carbonData.breakdown.energy) : 90}%</span>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">Waste Reduction</h4>
          <div className="flex items-center">
            <div className="w-full bg-gray-200 rounded-full h-2 mr-3">
              <div className="bg-blue-500 h-2 rounded-full" style={{width: `${carbonData.pdfData ? Math.min(100, 100 - carbonData.breakdown.waste) : 85}%`}}></div>
            </div>
            <span className="text-sm font-medium text-gray-700">{carbonData.pdfData ? Math.min(100, 100 - carbonData.breakdown.waste) : 85}%</span>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">Material Efficiency</h4>
          <div className="flex items-center">
            <div className="w-full bg-gray-200 rounded-full h-2 mr-3">
              <div className="bg-yellow-500 h-2 rounded-full" style={{width: `${carbonData.pdfData ? Math.min(100, 100 - (carbonData.breakdown.material || 0)) : 75}%`}}></div>
            </div>
            <span className="text-sm font-medium text-gray-700">{carbonData.pdfData ? Math.min(100, 100 - (carbonData.breakdown.material || 0)) : 75}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CarbonScorePage;