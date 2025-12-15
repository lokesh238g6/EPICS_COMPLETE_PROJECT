import React, { useState } from 'react';
import { recommendationsAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';

const AISuggestionsPage = () => {
  const navigate = useNavigate();
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResults, setAnalysisResults] = useState(null);
  const [analysisError, setAnalysisError] = useState(null);
  const [displayedSuggestions, setDisplayedSuggestions] = useState([]);
  const [shouldAnimate, setShouldAnimate] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Typing animation effect
  const typeText = (text, index) => {
    return new Promise((resolve) => {
      let currentIndex = 0;
      const words = text.split(' ');
      
      const interval = setInterval(() => {
        if (currentIndex < words.length) {
          setDisplayedSuggestions(prev => {
            const newSuggestions = [...prev];
            if (!newSuggestions[index]) {
              newSuggestions[index] = { ...prev[index], displayedDescription: '' };
            }
            newSuggestions[index] = {
              ...newSuggestions[index],
              displayedDescription: words.slice(0, currentIndex + 1).join(' ')
            };
            return newSuggestions;
          });
          currentIndex++;
        } else {
          clearInterval(interval);
          resolve();
        }
      }, 50); // Speed of typing (50ms per word)
    });
  };

  // Load saved analysis results from sessionStorage on component mount
  React.useEffect(() => {
    const savedData = sessionStorage.getItem('pdf_carbon_data');
    if (savedData) {
      try {
        const parsedData = JSON.parse(savedData);
        // Reconstruct the analysis results from saved data
        if (parsedData.footprint && parsedData.specifications) {
          setAnalysisResults({
            carbon_footprint: parsedData.footprint,
            specifications: parsedData.specifications,
            suggestions: parsedData.suggestions || []
          });
          // Automatically show suggestions if data exists
          setShowSuggestions(true);
          // Don't animate if data is from previous upload
          setShouldAnimate(false);
          // Ensure DigitalEcology mode reflects saved footprint: single leaf when total == 0
          try {
            const total = parsedData.footprint && (parsedData.footprint.total ?? parsedData.footprint);
            const numericTotal = typeof total === 'object' ? (total.total ?? 0) : (typeof total === 'number' ? total : parseFloat(total) || 0);
            if (numericTotal === 0) {
              sessionStorage.setItem('digital_ecology_mode', 'single_leaf');
              sessionStorage.setItem('single_leaf', '1');
            } else {
              sessionStorage.removeItem('digital_ecology_mode');
              sessionStorage.removeItem('single_leaf');
            }
          } catch (e) {
            // ignore
          }
        }
      } catch (error) {
        console.error('Error loading saved PDF data:', error);
      }
    }
  }, []);



  // Animate suggestions when they change
  React.useEffect(() => {
    if (analysisResults && analysisResults.suggestions) {
      if (shouldAnimate) {
        // Animate only for new uploads
        setDisplayedSuggestions([]);
        
        const animateSuggestions = async () => {
          for (let i = 0; i < analysisResults.suggestions.length; i++) {
            // Add the next suggestion to the array with empty description
            setDisplayedSuggestions(prev => [
              ...prev,
              { ...analysisResults.suggestions[i], displayedDescription: '' }
            ]);
            
            // Animate the description for this suggestion
            await typeText(analysisResults.suggestions[i].description, i);
            await new Promise(resolve => setTimeout(resolve, 300)); // Pause between suggestions
          }
          // After animation completes, disable it
          setShouldAnimate(false);
        };
        
        animateSuggestions();
      } else {
        // Show all suggestions instantly without animation (for page reload)
        setDisplayedSuggestions(
          analysisResults.suggestions.map(s => ({
            ...s,
            displayedDescription: s.description // Full description immediately
          }))
        );
      }
    } else {
      // No analysis results - show empty state
      setDisplayedSuggestions([]);
    }
  }, [analysisResults, shouldAnimate]);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (file) {
      setUploadedFile(file);
      setShowSuggestions(false); // Reset suggestions display
      
      // Only auto-analyze if it's a PDF file
      if (file.type === 'application/pdf') {
        await analyzePDF(file);
      } else {
        console.log('File uploaded but not analyzed (not a PDF):', file.name);
      }
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (event) => {
    event.preventDefault();
    setIsDragging(false);
    
    const file = event.dataTransfer.files[0];
    if (file) {
      setUploadedFile(file);
      setShowSuggestions(false);
      
      // Only auto-analyze if it's a PDF file
      if (file.type === 'application/pdf') {
        await analyzePDF(file);
      } else {
        setAnalysisError('Please upload a PDF file');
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
      // Enable animation for new PDF upload
      setShouldAnimate(true);
      
      // Store carbon footprint data in sessionStorage (clears when browser closes)
      // For unrelated files (no machine details), set total to 0 to display as "000"
      const isUnrelatedFile = (response.carbon_footprint && (response.carbon_footprint.total ?? 0)) === 0;
      sessionStorage.setItem('pdf_carbon_data', JSON.stringify({
        footprint: response.carbon_footprint,
        specifications: response.specifications,
        suggestions: response.suggestions || [],
        timestamp: new Date().toISOString(),
        isUnrelatedFile: isUnrelatedFile
      }));
      
      // Dispatch custom event to notify other components (like Dashboard)
      // storage event only fires in other tabs, so we need a custom event
      console.log('Dispatching pdfDataUpdated event with data:', {
        footprint: response.carbon_footprint,
        isUnrelatedFile: isUnrelatedFile
      });
      window.dispatchEvent(new CustomEvent('pdfDataUpdated', { 
        detail: { 
          footprint: response.carbon_footprint,
          specifications: response.specifications,
          suggestions: response.suggestions || [],
          timestamp: new Date().toISOString(),
          isUnrelatedFile: isUnrelatedFile
        } 
      }));
      
      // If file is unrelated, show alert to user
      if (isUnrelatedFile) {
        // enable single-leaf mode to show a single light-green leaf
        try {
          sessionStorage.setItem('digital_ecology_mode', 'single_leaf');
          sessionStorage.setItem('single_leaf', '1');
        } catch (e) {}
        alert("This file doesn't contain machine details. The score will be displayed as 000.");
      } else {
        // ensure multi-leaf mode and clear single-leaf flags
        try {
          sessionStorage.removeItem('digital_ecology_mode');
          sessionStorage.removeItem('single_leaf');
        } catch (e) {}
      }
      
    } catch (error) {
      console.error('Error analyzing PDF:', error);
      setAnalysisError('Failed to analyze PDF. Please try again or use a different file.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateSuggestions = () => {
    // Show suggestions when button is clicked
    setShowSuggestions(true);
  };
  
  const viewCarbonDetails = () => {
    navigate('/carbon-score');
  };

  

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">AI Recommendations</h1>
      
      {/* File Upload Section */}
      <div className="card-elevated p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Upload Machine Specification PDF</h2>
        
        <div>
          {/* Drag and Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              isDragging 
                ? 'border-blue-500 bg-blue-50' 
                : 'border-gray-300 bg-gray-50 hover:border-gray-400'
            }`}
          >
            <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            
            {uploadedFile && !isAnalyzing ? (
              <div className="mb-4">
                <p className="text-sm text-green-600 font-medium mb-2">✓ File uploaded successfully</p>
                <p className="text-sm text-gray-600">{uploadedFile.name}</p>
              </div>
            ) : isAnalyzing ? (
              <div className="mb-4">
                <div className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mr-2"></div>
                  <span className="text-sm text-blue-600 font-medium">Analyzing PDF...</span>
                </div>
              </div>
            ) : (
              <div className="mb-4">
                <p className="text-base text-gray-700 font-medium mb-2">Drag and drop your PDF here</p>
                <p className="text-sm text-gray-500">or</p>
              </div>
            )}
            
            <label htmlFor="file-upload" className="inline-block">
              <span className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 cursor-pointer font-medium">
                Browse Files
              </span>
              <input
                id="file-upload"
                type="file"
                onChange={handleFileUpload}
                accept=".pdf"
                className="hidden"
              />
            </label>
            
            <p className="text-xs text-gray-500 mt-4">
              Upload machine specification PDFs for carbon footprint analysis (Max 10MB)
            </p>
          </div>
          
          {analysisError && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-600 text-sm">{analysisError}</p>
            </div>
          )}
          
          {/* Generate Suggestions Button */}
          {analysisResults && !showSuggestions && (
            <div className="mt-4 text-center">
              <button
                onClick={handleGenerateSuggestions}
                className="btn-brand"
              >
                Generate AI Suggestions
              </button>
            </div>
          )}
          
          {/* PDF Analysis Results */}
          {analysisResults && showSuggestions && (
            <div className="mt-4 p-4 card-lg">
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
                <div className="mt-1 grid grid-cols-2 gap-3">
                  {Object.entries(analysisResults.carbon_footprint).filter(([key]) => key !== 'total').map(([key, value]) => (
                    <div key={key} className="card p-3">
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
      {showSuggestions && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedSuggestions.length > 0 ? (
          // Show suggestions from PDF analysis with typing animation
          displayedSuggestions.map((suggestion, index) => (
            <div key={index} className="card p-6 card-elevated">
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
              <p className="text-gray-600 mb-4">{suggestion.displayedDescription || suggestion.description}</p>
              <div className="flex justify-end items-center">
                <span className="text-sm text-gray-500">{suggestion.category}</span>
              </div>
            </div>
          ))
        ) : (
          // Show message to upload a PDF
          <div className="col-span-full bg-blue-50 border-2 border-dashed border-blue-300 rounded-lg p-12 text-center">
            <svg className="mx-auto h-12 w-12 text-blue-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Suggestions Yet</h3>
            <p className="text-gray-600 mb-4">Upload a machine specification PDF above to get AI-powered eco-friendly recommendations</p>
          </div>
        )}
        </div>
      )}
    </div>
  );
};

export default AISuggestionsPage;