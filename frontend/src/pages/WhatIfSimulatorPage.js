import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const WhatIfSimulatorPage = () => {
  const [pdfData, setPdfData] = useState(null);
  const [scenario, setScenario] = useState({
    energyReduction: 20,
    wasteReduction: 15,
    transportOptimization: 25
  });

  useEffect(() => {
    // Load PDF data from localStorage if available
    const pdfDataString = localStorage.getItem('pdf_carbon_data');
    if (pdfDataString) {
      const data = JSON.parse(pdfDataString);
      setPdfData(data);
    }
  }, []);

  const handleChange = (e) => {
    setScenario({
      ...scenario,
      [e.target.name]: parseInt(e.target.value)
    });
  };

  const calculateImpact = () => {
    // If we have PDF data, use it as the base for calculations
    const baseFootprint = pdfData ? pdfData.footprint.total : 100;
    const baseScore = 85;
    
    const energyImpact = (scenario.energyReduction * 0.3);
    const wasteImpact = (scenario.wasteReduction * 0.2);
    const transportImpact = (scenario.transportOptimization * 0.25);
    
    return Math.min(100, baseScore + energyImpact + wasteImpact + transportImpact);
  };
  
  const calculateFootprintReduction = () => {
    if (!pdfData) return 0;
    
    const baseFootprint = pdfData.footprint.total;
    const energyReduction = baseFootprint * (scenario.energyReduction / 100) * 0.4;
    const wasteReduction = baseFootprint * (scenario.wasteReduction / 100) * 0.3;
    const transportReduction = baseFootprint * (scenario.transportOptimization / 100) * 0.3;
    
    return energyReduction + wasteReduction + transportReduction;
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">What-If Simulator</h1>
      
      {pdfData && (
        <div className="bg-blue-50 p-4 rounded-lg mb-6">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-blue-800">Using data from your PDF analysis</h3>
            <div className="text-sm text-blue-600">
              Analyzed on {new Date(pdfData.timestamp).toLocaleString()}
            </div>
          </div>
          <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-3 rounded shadow-sm">
              <div className="text-sm text-gray-500">Current Carbon Footprint</div>
              <div className="text-xl font-bold">{pdfData.footprint.total.toFixed(2)} kg CO₂e</div>
            </div>
            <div className="bg-white p-3 rounded shadow-sm">
              <div className="text-sm text-gray-500">Machine Type</div>
              <div className="text-xl font-bold capitalize">{pdfData.specifications.machine_type || "Industrial"}</div>
            </div>
            <div className="bg-white p-3 rounded shadow-sm">
              <div className="text-sm text-gray-500">Power Consumption</div>
              <div className="text-xl font-bold">{pdfData.specifications.power_consumption || "N/A"} kW</div>
            </div>
          </div>
        </div>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Scenario Parameters</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Energy Reduction (%)
              </label>
              <input
                type="range"
                name="energyReduction"
                min="0"
                max="50"
                value={scenario.energyReduction}
                onChange={handleChange}
                className="w-full"
              />
              <span className="text-sm text-gray-600">{scenario.energyReduction}%</span>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Waste Reduction (%)
              </label>
              <input
                type="range"
                name="wasteReduction"
                min="0"
                max="50"
                value={scenario.wasteReduction}
                onChange={handleChange}
                className="w-full"
              />
              <span className="text-sm text-gray-600">{scenario.wasteReduction}%</span>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Transport Optimization (%)
              </label>
              <input
                type="range"
                name="transportOptimization"
                min="0"
                max="50"
                value={scenario.transportOptimization}
                onChange={handleChange}
                className="w-full"
              />
              <span className="text-sm text-gray-600">{scenario.transportOptimization}%</span>
            </div>
          </div>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">Projected Impact</h3>
          <div className="text-center">
            <div className="text-6xl font-bold text-green-600 mb-2">
              {calculateImpact().toFixed(1)}%
            </div>
            <p className="text-gray-600">New Carbon Score</p>
            
            {pdfData ? (
              <>
                <div className="mt-4 p-4 bg-green-50 rounded-lg">
                  <p className="text-sm text-green-800">
                    This scenario would reduce your carbon footprint by{' '}
                    <span className="font-semibold">
                      {calculateFootprintReduction().toFixed(2)} kg CO₂e
                    </span>
                  </p>
                  <p className="text-sm text-green-800 mt-2">
                    New estimated footprint:{' '}
                    <span className="font-semibold">
                      {(pdfData.footprint.total - calculateFootprintReduction()).toFixed(2)} kg CO₂e
                    </span>
                  </p>
                </div>
                <div className="mt-4">
                  <Link to="/ai-suggestions" className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">
                    Get Implementation Suggestions
                  </Link>
                </div>
              </>
            ) : (
              <div className="mt-4 p-4 bg-green-50 rounded-lg">
                <p className="text-sm text-green-800">
                  This scenario would improve your environmental impact by{' '}
                  <span className="font-semibold">
                    {(calculateImpact() - 85).toFixed(1)}%
                  </span>
                </p>
                <p className="text-sm text-blue-600 mt-2">
                  <Link to="/ai-suggestions">Upload a PDF</Link> for more accurate simulations
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatIfSimulatorPage;