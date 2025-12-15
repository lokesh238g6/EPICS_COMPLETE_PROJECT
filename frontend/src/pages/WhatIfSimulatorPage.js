import React, { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import Chart from 'chart.js/auto';

const WhatIfSimulatorPage = () => {
  const [pdfData, setPdfData] = useState(null);
  const [inputs, setInputs] = useState({
    power_rating: '', // kW
    runtime_hours: '',
    efficiency_percent: 100,
    water_liters: '',
    fuel_type: 'Electricity',
    load_percent: 100,
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  
  const chartRef = useRef(null);
  const chartInstance = useRef(null);
  const runSimulationRef = useRef(null);
  const autoRunTriggeredRef = useRef(false);
  // Keep track whether the current load came from fresh handoff data
  const freshDataRef = useRef(false);

  // We intentionally omit `runSimulation` from deps here because we only
  // want the effect to run on mount (handoff handling). eslint would
  // normally warn about missing deps — suppress that for this specific case.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Check sessionStorage for a temporary what-if handoff (from Dashboard Run Simulation)
    try {
      const temp = sessionStorage.getItem('whatif_tempSpecs');
      const ts = sessionStorage.getItem('whatif_tempSpecs_ts');
      if (temp) {
        // if timestamp exists and is older than 5 minutes, ignore
        const now = Date.now();
        const stale = ts ? (now - Number(ts) > 1000 * 60 * 5) : false;
        if (!stale) {
          const w = JSON.parse(temp);
          // Map fields into inputs shape
          setInputs((s) => ({
            ...s,
            power_rating: w.power_rating != null ? String(w.power_rating) : s.power_rating,
            runtime_hours: w.runtime_hours != null ? String(w.runtime_hours) : s.runtime_hours,
            efficiency_percent: w.efficiency_percent != null ? String(w.efficiency_percent) : s.efficiency_percent,
            water_liters: w.water_liters != null ? String(w.water_liters) : s.water_liters,
            load_percent: w.load_percent != null ? String(w.load_percent) : s.load_percent,
            fuel_type: w.fuel_type || s.fuel_type,
          }));

          // include base footprint if provided
          if (w.base) setPdfData({ footprint: w.base });

          // mark fresh and auto-run
          freshDataRef.current = true;
          setTimeout(() => {
            if (freshDataRef.current && !autoRunTriggeredRef.current) {
              autoRunTriggeredRef.current = true;
              if (runSimulationRef.current) runSimulationRef.current();
              // remove temp specs so repeated navigations don't auto-run again
              try { sessionStorage.removeItem('whatif_tempSpecs'); sessionStorage.removeItem('whatif_tempSpecs_ts'); } catch (e) {}
              freshDataRef.current = false;
            }
          }, 200);
        } else {
          // stale: remove
          try { sessionStorage.removeItem('whatif_tempSpecs'); sessionStorage.removeItem('whatif_tempSpecs_ts'); } catch (e) {}
        }
        return;
      }

      // Fallback: check legacy localStorage 'whatif_input'
      const whatifString = localStorage.getItem('whatif_input');
      if (whatifString) {
        const w = JSON.parse(whatifString);
        setInputs((s) => ({
          ...s,
          power_rating: w.power_rating != null ? String(w.power_rating) : s.power_rating,
          runtime_hours: w.runtime_hours != null ? String(w.runtime_hours) : s.runtime_hours,
          efficiency_percent: w.efficiency_percent != null ? String(w.efficiency_percent) : s.efficiency_percent,
          water_liters: w.water_liters != null ? String(w.water_liters) : s.water_liters,
          load_percent: w.load_percent != null ? String(w.load_percent) : s.load_percent,
        }));
        freshDataRef.current = true;
        setTimeout(() => {
          if (freshDataRef.current && !autoRunTriggeredRef.current) {
            autoRunTriggeredRef.current = true;
            if (runSimulationRef.current) runSimulationRef.current();
            try { localStorage.removeItem('whatif_input'); } catch (e) {}
            freshDataRef.current = false;
          }
        }, 200);
      }
    } catch (e) {
      // ignore parse errors
    }
  }, []);

  // Listen for global auth events so we can clear transient UI/state when user logs out
  useEffect(() => {
    const handleLoggedOut = () => {
      try {
        // reset inputs and results to initial empty state
        setInputs({
          power_rating: '',
          runtime_hours: '',
          efficiency_percent: 100,
          water_liters: '',
          fuel_type: 'Electricity',
          load_percent: 100,
        });
        setPdfData(null);
        setResult(null);
        setErrors({});
        // destroy any existing chart to avoid stale visuals
        if (chartInstance.current) {
          chartInstance.current.destroy();
          chartInstance.current = null;
        }
      } catch (e) {
        // ignore
      }
    };

    const handleLoggedIn = () => {
      try {
        // On login we clear any residual temporary state as a safety measure;
        // components may also choose to refetch user-specific defaults.
        // Keep inputs cleared so user starts fresh.
        handleLoggedOut();
      } catch (e) {}
    };

    window.addEventListener('auth:loggedOut', handleLoggedOut);
    window.addEventListener('auth:loggedIn', handleLoggedIn);
    return () => {
      window.removeEventListener('auth:loggedOut', handleLoggedOut);
      window.removeEventListener('auth:loggedIn', handleLoggedIn);
    };
  }, []);

  // Listen for programmatic navigation events so SPA pushState can trigger auto-run
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const handler = (e) => {
      try {
        const specs = e.detail;
        if (!specs) return;
        // prefill and run
        setInputs((s) => ({
          ...s,
          power_rating: specs.power_rating != null ? String(specs.power_rating) : s.power_rating,
          runtime_hours: specs.runtime_hours != null ? String(specs.runtime_hours) : s.runtime_hours,
          efficiency_percent: specs.efficiency_percent != null ? String(specs.efficiency_percent) : s.efficiency_percent,
          water_liters: specs.water_liters != null ? String(specs.water_liters) : s.water_liters,
          load_percent: specs.load_percent != null ? String(specs.load_percent) : s.load_percent,
          fuel_type: specs.fuel_type || s.fuel_type,
        }));
        setPdfData(specs.base ? { footprint: specs.base } : null);
        setTimeout(() => { if (runSimulationRef.current) runSimulationRef.current(); }, 150);
      } catch (err) {}
    };
    window.addEventListener('navigateToWhatIf', handler);
    return () => window.removeEventListener('navigateToWhatIf', handler);
  }, []);

  // Clear storage when the window/tab is closed to ensure no temporary values remain
  useEffect(() => {
    const clearHandler = () => {
      try {
        const autoClear = JSON.parse(localStorage.getItem('settings_autoClearOnClose') || 'true');
        if (autoClear) {
          try { localStorage.removeItem('lastMachineSpecs'); } catch (e) {}
          try { localStorage.removeItem('whatif_input'); } catch (e) {}
          try { sessionStorage.removeItem('pdf_carbon_data'); } catch (e) {}
        }
      } catch (e) {
        // fallback: clear key-based values
        try { localStorage.removeItem('lastMachineSpecs'); } catch (e) {}
        try { localStorage.removeItem('whatif_input'); } catch (e) {}
        try { sessionStorage.removeItem('pdf_carbon_data'); } catch (e) {}
      }
    };

    window.addEventListener('beforeunload', clearHandler);
    // 'unload' as a fallback; some browsers prefer beforeunload
    window.addEventListener('unload', clearHandler);

    return () => {
      window.removeEventListener('beforeunload', clearHandler);
      window.removeEventListener('unload', clearHandler);
    };
  }, []);

  // Listen for live settings updates (from Settings page) and apply if auto-apply is enabled
  // We intentionally call runSimulation here without listing it as a dependency
  // because we only want to trigger it when settingsUpdated events arrive.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const handler = (e) => {
      try {
        const detail = e.detail;
        if (!detail) return;
        // Map lastMachineSpecs fields to inputs
        setInputs((s) => ({
          ...s,
          power_rating: detail.power_rating != null ? String(detail.power_rating) : s.power_rating,
          runtime_hours: detail.runtime_hours != null ? String(detail.runtime_hours) : s.runtime_hours,
          water_liters: detail.water_liters != null ? String(detail.water_liters) : s.water_liters,
          efficiency_percent: detail.efficiency_percent != null ? String(detail.efficiency_percent) : s.efficiency_percent,
        }));
        // Optionally auto-run if allowed
        const autoApply = JSON.parse(localStorage.getItem('settings_autoApply') || 'true');
        if (autoApply) {
          setTimeout(() => { if (runSimulationRef.current) runSimulationRef.current(); }, 150);
        }
      } catch (err) {}
    };
    window.addEventListener('settingsUpdated', handler);
    return () => window.removeEventListener('settingsUpdated', handler);
  }, []);

  // Validation
  const validate = () => {
    const e = {};
    const numFields = ['power_rating', 'runtime_hours', 'efficiency_percent', 'water_liters', 'load_percent'];
    numFields.forEach((f) => {
      const v = inputs[f];
      if (v === '' || v === null || v === undefined) return; // optional
      if (isNaN(Number(v))) e[f] = 'Must be a number';
      else if ((f === 'efficiency_percent' || f === 'load_percent') && (Number(v) <= 0 || Number(v) > 100)) e[f] = 'Must be between 1 and 100';
      else if (Number(v) < 0) e[f] = 'Must be non-negative';
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // Presets
  const applyPreset = (id) => {
    if (id === 'reduce_runtime_10') {
      setInputs((s) => ({ ...s, runtime_hours: s.runtime_hours ? (Number(s.runtime_hours) * 0.9).toFixed(2) : '' }));
    } else if (id === 'increase_eff_5') {
      setInputs((s) => ({ ...s, efficiency_percent: Math.min(100, Number(s.efficiency_percent || 100) + 5) }));
    } else if (id === 'switch_renewable') {
      setInputs((s) => ({ ...s, fuel_type: 'Electricity' }));
    }
  };

  const runSimulation = async () => {
    if (!validate()) return;
    setLoading(true);
    setResult(null);
    try {
      // Build payload
      const payload = {
        power_rating: inputs.power_rating ? Number(inputs.power_rating) : undefined,
        runtime_hours: inputs.runtime_hours ? Number(inputs.runtime_hours) : undefined,
        efficiency_percent: inputs.efficiency_percent ? Number(inputs.efficiency_percent) : undefined,
        water_liters: inputs.water_liters ? Number(inputs.water_liters) : undefined,
        fuel_type: inputs.fuel_type,
        load_percent: inputs.load_percent ? Number(inputs.load_percent) : undefined,
      };

      // If we have pdfData footprint, include it as base for comparison
      if (pdfData && pdfData.footprint) {
        payload.base = { total: pdfData.footprint.total };
      } else {
        // Fallback: if dashboard passed a base footprint via localStorage, include that
        try {
          const whatifString = localStorage.getItem('whatif_input');
          if (whatifString) {
            const w = JSON.parse(whatifString);
            if (w.base && typeof w.base.total !== 'undefined') payload.base = { total: w.base.total };
          }
        } catch (e) { /* ignore */ }
      }

      const res = await api.post('/simulations/simulate/', payload).then(r => r.data);
      setResult(res);
      updateChart(res);
    } catch (err) {
      console.error(err);
      setResult({ error: err?.response?.data || String(err) });
    } finally {
      setLoading(false);
    }
  };

  // Keep a ref to the runSimulation function so effects can call it without
  // declaring it as a dependency (avoids effect re-run cycles).
  runSimulationRef.current = runSimulation;

  const updateChart = (res) => {
    const original = (pdfData && pdfData.footprint) ? Number(pdfData.footprint.total) : (res?.simulated_footprint?.total || 0);
    const simulated = res?.simulated_footprint?.total || 0;

    // Destroy existing
    if (chartInstance.current) chartInstance.current.destroy();

    const ctx = chartRef.current?.getContext('2d');
    if (!ctx) return;

    chartInstance.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Original', 'Simulated'],
        datasets: [{
          label: 'kg CO₂e',
          data: [original, simulated],
          backgroundColor: ['rgba(239,68,68,0.7)', 'rgba(16,185,129,0.7)'],
          borderColor: ['rgb(239,68,68)', 'rgb(16,185,129)'],
          borderWidth: 1,
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } }
      }
    });
  };

  useEffect(() => {
    // Cleanup on unmount
    return () => { if (chartInstance.current) chartInstance.current.destroy(); };
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-2xl md:text-3xl font-bold mb-4">What‑If Simulator</h1>

      {loading && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-white"></div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: inputs */}
        <div className="lg:col-span-1 bg-white p-4 rounded shadow">
          <h2 className="font-semibold mb-3">Machine Parameters</h2>
          <div className="space-y-3">
            <label className="block text-sm">Power rating (kW)</label>
            <input className="input w-full" value={inputs.power_rating} onChange={e=>setInputs({...inputs, power_rating:e.target.value})} placeholder="e.g. 15" />
            {errors.power_rating && <div className="text-red-600 text-sm">{errors.power_rating}</div>}

            <label className="block text-sm mt-2">Runtime hours (per month)</label>
            <input className="input w-full" value={inputs.runtime_hours} onChange={e=>setInputs({...inputs, runtime_hours:e.target.value})} placeholder="e.g. 160" />
            {errors.runtime_hours && <div className="text-red-600 text-sm">{errors.runtime_hours}</div>}

            <label className="block text-sm mt-2">Efficiency (%)</label>
            <input className="input w-full" value={inputs.efficiency_percent} onChange={e=>setInputs({...inputs, efficiency_percent:e.target.value})} placeholder="e.g. 85" />
            {errors.efficiency_percent && <div className="text-red-600 text-sm">{errors.efficiency_percent}</div>}

            <label className="block text-sm mt-2">Water consumption (L)</label>
            <input className="input w-full" value={inputs.water_liters} onChange={e=>setInputs({...inputs, water_liters:e.target.value})} placeholder="optional" />

            <label className="block text-sm mt-2">Fuel type</label>
            <select className="input w-full" value={inputs.fuel_type} onChange={e=>setInputs({...inputs, fuel_type:e.target.value})}>
              <option>Electricity</option>
              <option>Diesel</option>
              <option>Gas</option>
            </select>

            <label className="block text-sm mt-2">Load (%)</label>
            <input className="input w-full" value={inputs.load_percent} onChange={e=>setInputs({...inputs, load_percent:e.target.value})} placeholder="e.g. 75" />
            {errors.load_percent && <div className="text-red-600 text-sm">{errors.load_percent}</div>}

            <div className="flex gap-2 mt-3">
              <button onClick={()=>applyPreset('reduce_runtime_10')} className="btn">Reduce runtime by 10%</button>
              <button onClick={()=>applyPreset('increase_eff_5')} className="btn">Increase efficiency by 5%</button>
              <button onClick={()=>applyPreset('switch_renewable')} className="btn">Switch to renewable</button>
            </div>

            <div className="flex gap-2 mt-3">
              <button onClick={runSimulation} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700" disabled={loading}>
                {loading ? 'Running…' : 'Run Simulation'}
              </button>
              <button onClick={()=>{ setResult(null); }} className="bg-gray-200 px-4 py-2 rounded">Clear</button>
            </div>
          </div>
        </div>

        {/* Middle: chart + results */}
        <div className="lg:col-span-2 bg-white p-4 rounded shadow">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-3">
            <h2 className="font-semibold">Results</h2>
            <div className="text-sm text-gray-600">Compare original vs simulated emissions</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <canvas ref={chartRef}></canvas>
            </div>
            <div>
              <div className="p-3 bg-gray-50 rounded">
                <div className="text-sm text-gray-500">Original footprint</div>
                <div className="text-2xl font-bold text-red-600">{pdfData && pdfData.footprint ? `${Number(pdfData.footprint.total).toFixed(2)} kg CO₂e` : '—'}</div>
              </div>

              <div className="p-3 bg-gray-50 rounded mt-3">
                <div className="text-sm text-gray-500">Simulated footprint</div>
                <div className="text-2xl font-bold text-green-600">{result?.simulated_footprint ? `${Number(result.simulated_footprint.total).toFixed(2)} kg CO₂e` : '—'}</div>
                {result?.delta && (
                  <div className="text-sm mt-2">
                    <div>Change: <span className="font-semibold">{result.delta.percent !== null ? `${result.delta.percent.toFixed(1)}%` : '—'}</span></div>
                    <div>Absolute: <span className="font-semibold">{result.delta.absolute_kgco2e ? `${result.delta.absolute_kgco2e.toFixed(2)} kg CO₂e` : '—'}</span></div>
                  </div>
                )}
              </div>

              <div className="p-3 bg-white rounded mt-3 border">
                <h3 className="font-medium mb-2">Recommendation</h3>
                {loading && <div className="text-sm text-gray-500">Running simulation…</div>}
                {!loading && result && result.suggestions && (
                  <div>
                    <div className="text-sm text-gray-700 mb-2">Top suggestion:</div>
                    <div className="text-sm font-semibold">{result.suggestions[0]?.title || result.suggestions[0] || '—'}</div>
                    <div className="text-sm text-gray-600 mt-1">{result.suggestions[0]?.description || ''}</div>
                    <div className="mt-2 text-sm text-green-700">Example: Reducing runtime by 10% saves approximately {(result.delta?.absolute_kgco2e ? Math.abs(result.delta.absolute_kgco2e*0.1).toFixed(2) : '—')} kg CO₂e per month (estimate).</div>
                  </div>
                )}
                {!loading && !result && <div className="text-sm text-gray-500">Run a simulation to see tailored recommendations.</div>}
                {result?.error && <div className="text-sm text-red-600">Error: {JSON.stringify(result.error)}</div>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatIfSimulatorPage;