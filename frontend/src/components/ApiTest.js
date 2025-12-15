import React, { useState } from 'react';
import api from '../services/api';

const ApiTest = () => {
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const pingApi = async () => {
    try {
      setLoading(true);
      const res = await api.get('/');
      setResult(typeof res.data === 'string' ? res.data : JSON.stringify(res.data));
    } catch (e) {
      setResult(`Error: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white rounded shadow">
      <h1 className="text-xl font-semibold mb-4">API Test</h1>
      <button onClick={pingApi} className="btn btn-primary" disabled={loading}>
        {loading ? 'Pinging…' : 'Ping API Root'}
      </button>
      <pre className="mt-4 whitespace-pre-wrap text-sm text-gray-700">{result}</pre>
    </div>
  );
};

export default ApiTest;
