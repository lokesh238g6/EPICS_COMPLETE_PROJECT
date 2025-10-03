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
    loading: true,
    error: null
  });

  // Fetch carbon data from API
  useEffect(() => {
    const fetchCarbonData = async () => {
      try {
        setCarbonData(prev => ({ ...prev, loading: true, error: null }));
        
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
          loading: false,
          error: null
        };

        setCarbonData(newData);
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
      chartInstance.current = new Chart(ctx, {
        type: 'pie',
        data: {
          labels: ['Energy Usage', 'Waste Management', 'Supply Chain', 'Transportation', 'Water Usage'],
          datasets: [{
            data: [carbonData.breakdown.energy, carbonData.breakdown.waste, carbonData.breakdown.supply, carbonData.breakdown.transport, carbonData.breakdown.water],
            backgroundColor: [
              '#10B981', // Green
              '#3B82F6', // Blue
              '#F59E0B', // Yellow
              '#EF4444', // Red
              '#8B5CF6'  // Purple
            ],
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Current Score</h3>
          <div className="text-center">
            <div className="text-6xl font-bold text-green-600 mb-2">{carbonData.score}%</div>
            <p className="text-gray-600">
              {carbonData.score >= 80 ? 'Excellent' : 
               carbonData.score >= 60 ? 'Good' : 'Needs Improvement'} environmental impact
            </p>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Environmental Impact Breakdown</h3>
          <div className="relative h-80">
            <canvas ref={chartRef}></canvas>
          </div>
        </div>
      </div>
      
      {/* Additional metrics below the chart */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">Energy Efficiency</h4>
          <div className="flex items-center">
            <div className="w-full bg-gray-200 rounded-full h-2 mr-3">
              <div className="bg-green-500 h-2 rounded-full" style={{width: '90%'}}></div>
            </div>
            <span className="text-sm font-medium text-gray-700">90%</span>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">Waste Reduction</h4>
          <div className="flex items-center">
            <div className="w-full bg-gray-200 rounded-full h-2 mr-3">
              <div className="bg-blue-500 h-2 rounded-full" style={{width: '85%'}}></div>
            </div>
            <span className="text-sm font-medium text-gray-700">85%</span>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">Supply Chain</h4>
          <div className="flex items-center">
            <div className="w-full bg-gray-200 rounded-full h-2 mr-3">
              <div className="bg-yellow-500 h-2 rounded-full" style={{width: '75%'}}></div>
            </div>
            <span className="text-sm font-medium text-gray-700">75%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CarbonScorePage;