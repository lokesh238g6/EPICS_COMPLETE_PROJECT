import React, { useState } from 'react';
import { recommendationsAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';

const AISuggestionsPage = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResults, setAnalysisResults] = useState(null);
  const [analysisError, setAnalysisError] = useState(null);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (file) {
      setUploadedFile(file);
      
      // Only auto-analyze if it's a PDF file
      if (file.type === 'application/pdf') {
        await analyzePDF(file);
      } else {
        console.log('File uploaded but not analyzed (not a PDF):', file.name);
      }
    }
  };

  const analyzePDF = async (file) => {
    try {
      setIsAnalyzing(true);
      setAnalysisError(null);
      
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await recommendationsAPI.analyzePDF(formData);
      console.log('PDF analysis response:', response);
      
      setAnalysisResults(response);
      
      // Store carbon footprint data in localStorage for CarbonScorePage
      localStorage.setItem('pdf_carbon_data', JSON.stringify({
        footprint: response.carbon_footprint,
        specifications: response.specifications,
        timestamp: new Date().toISOString()
      }));
      
    } catch (error) {
      console.error('Error analyzing PDF:', error);
      setAnalysisError('Failed to analyze PDF. Please try again or use a different file.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSearch = async () => {
    try {
      console.log('Search query:', searchQuery);
      // Send search query to backend for AI analysis
      const response = await recommendationsAPI.getAll({ query: searchQuery });
      console.log('AI suggestions response:', response);
      // You could update the suggestions state here with the response
    } catch (error) {
      console.error('Error getting AI suggestions:', error);
    }
  };
  
  const viewCarbonDetails = () => {
    navigate('/carbon-score');
  };

  const suggestions = [
    {
      id: 1,
      title: 'Switch to LED Lighting',
      description: 'Replace traditional lighting with LED bulbs to reduce energy consumption by 75%.',
      impact: 'High',
      category: 'Energy'
    },
    {
      id: 2,
      title: 'Implement Paperless Billing',
      description: 'Move to digital invoicing to reduce paper waste and transportation emissions.',
      impact: 'Medium',
      category: 'Waste'
    },
    {
      id: 3,
      title: 'Optimize Supply Chain Routes',
      description: 'Use route optimization software to reduce fuel consumption in deliveries.',
      impact: 'High',
      category: 'Transportation'
    }
  ];

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">AI Recommendations</h1>
      
      {/* Search and Upload Section */}
      <div className="bg-white p-6 rounded-lg shadow mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Get AI Suggestions</h2>
        
        {/* Text Input Bar */}
        <div className="mb-4">
          <label htmlFor="search-input" className="block text-sm font-medium text-gray-700 mb-2">
            Describe your business or ask for specific recommendations:
          </label>
          <div className="flex gap-2">
            <input
              id="search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g., 'I run a small restaurant and want to reduce energy costs'"
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <button
              onClick={handleSearch}
              className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Get Suggestions
            </button>
          </div>
        </div>

        {/* File Upload Section */}
        <div className="border-t pt-4">
          <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700 mb-2">
            Upload PDF for carbon footprint analysis:
          </label>
          <div className="flex items-center gap-4">
            <input
              id="file-upload"
              type="file"
              onChange={handleFileUpload}
              accept=".pdf"
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            {uploadedFile && !isAnalyzing && !analysisResults && !analysisError && (
              <div className="text-sm text-green-600">
                ✓ {uploadedFile.name} uploaded
              </div>
            )}
            {isAnalyzing && (
              <div className="text-sm text-blue-600 flex items-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                Analyzing PDF...
              </div>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Upload machine specification PDFs for carbon footprint analysis (Max 10MB)
          </p>
          
          {analysisError && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-600 text-sm">{analysisError}</p>
            </div>
          )}
          
          {/* PDF Analysis Results */}
          {analysisResults && (
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Carbon Footprint Analysis</h3>
              
              <div className="mb-3">
                <h4 className="text-md font-medium text-gray-800">Machine Specifications:</h4>
                <ul className="mt-1 text-sm text-gray-600">
                  {Object.entries(analysisResults.specifications).map(([key, value]) => (
                    <li key={key} className="flex justify-between">
                      <span className="capitalize">{key.replace('_', ' ')}:</span>
                      <span className="font-medium">{value} {key.includes('power') ? 'kW' : key.includes('weight') ? 'kg' : key.includes('hours') ? 'hrs' : ''}</span>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div className="mb-3">
                <h4 className="text-md font-medium text-gray-800">Carbon Footprint:</h4>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {Object.entries(analysisResults.carbon_footprint).filter(([key]) => key !== 'total').map(([key, value]) => (
                    <div key={key} className="bg-white p-2 rounded border border-gray-200">
                      <div className="text-xs text-gray-500 capitalize">{key}</div>
                      <div className="text-lg font-semibold">{value.toFixed(2)} <span className="text-xs">kg CO₂e</span></div>
                    </div>
                  ))}
                </div>
                <div className="mt-2 bg-green-100 p-3 rounded-md flex justify-between items-center">
                  <span className="font-medium">Total Carbon Footprint:</span>
                  <span className="text-xl font-bold">{analysisResults.carbon_footprint.total.toFixed(2)} kg CO₂e</span>
                </div>
              </div>
              
              <div className="flex justify-between mt-3">
                <button 
                  onClick={() => setAnalysisResults(null)}
                  className="text-gray-600 text-sm underline"
                >
                  Clear Results
                </button>
                <button 
                  onClick={viewCarbonDetails}
                  className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                >
                  View Detailed Carbon Report
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* AI Suggestions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {analysisResults ? (
          // Show suggestions from PDF analysis
          analysisResults.suggestions.map((suggestion, index) => (
            <div key={index} className="bg-white p-6 rounded-lg shadow">
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-lg font-semibold text-gray-900">{suggestion.title}</h3>
                <span className={`px-2 py-1 text-xs font-semibold rounded ${
                  suggestion.impact === 'High' ? 'bg-red-100 text-red-800' :
                  suggestion.impact === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-green-100 text-green-800'
                }`}>
                  {suggestion.impact}
                </span>
              </div>
              <p className="text-gray-600 mb-4">{suggestion.description}</p>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">{suggestion.category}</span>
                <button className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">
                  Implement
                </button>
              </div>
            </div>
          ))
        ) : (
          // Show default suggestions
          suggestions.map((suggestion) => (
            <div key={suggestion.id} className="bg-white p-6 rounded-lg shadow">
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-lg font-semibold text-gray-900">{suggestion.title}</h3>
                <span className={`px-2 py-1 text-xs font-semibold rounded ${
                  suggestion.impact === 'High' ? 'bg-red-100 text-red-800' :
                  suggestion.impact === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-green-100 text-green-800'
                }`}>
                  {suggestion.impact}
                </span>
              </div>
              <p className="text-gray-600 mb-4">{suggestion.description}</p>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">{suggestion.category}</span>
                <button className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">
                  Implement
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default AISuggestionsPage;