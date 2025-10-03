import React, { useState } from 'react';
import { recommendationsAPI } from '../services/api';

const AISuggestionsPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      setUploadedFile(file);
      // Here you would typically send the file to the backend for AI analysis
      console.log('File uploaded:', file.name);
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
            Upload documents for AI analysis:
          </label>
          <div className="flex items-center gap-4">
            <input
              id="file-upload"
              type="file"
              onChange={handleFileUpload}
              accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            {uploadedFile && (
              <div className="text-sm text-green-600">
                ✓ {uploadedFile.name} uploaded
              </div>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Supported formats: PDF, DOC, DOCX, TXT, JPG, PNG (Max 10MB)
          </p>
        </div>
      </div>

      {/* AI Suggestions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {suggestions.map((suggestion) => (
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
        ))}
      </div>
    </div>
  );
};

export default AISuggestionsPage;