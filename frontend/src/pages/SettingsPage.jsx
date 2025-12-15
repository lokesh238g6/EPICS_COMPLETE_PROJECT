import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadSettingsFromServer, saveSettingsToServer, exportSettingsFromServer, importSettingsToServer, validateSettings, defaultSettings } from '../utils/settings';
import { getVapidPublicKey, subscribePush, unsubscribePush, sendTestPush, sendTestEmail } from '../utils/notifications';
import ProtectedRoute from '../components/ProtectedRoute';
import api from '../services/api';

const SettingsPage = () => {
  const [settings, setSettings] = useState(defaultSettings());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState({});
  const [audits, setAudits] = useState([]);
  const fileRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const resp = await loadSettingsFromServer();
        if (resp && resp.settings) {
          setSettings(prev => ({ ...prev, ...resp.settings }));
        } else {
          // fallback to localStorage
          const local = localStorage.getItem('app_settings');
          if (local) {
            setSettings(prev => ({ ...prev, ...JSON.parse(local) }));
          }
        }
        if (resp && resp.audits) setAudits(resp.audits);
      } catch (e) {
        const local = localStorage.getItem('app_settings');
        if (local) setSettings(prev => ({ ...prev, ...JSON.parse(local) }));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  // update helper
  const updateField = (path, value) => {
    setDirty(true);
    setSettings(prev => {
      const copy = JSON.parse(JSON.stringify(prev));
      const parts = path.split('.');
      let cur = copy;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!cur[parts[i]]) cur[parts[i]] = {};
        cur = cur[parts[i]];
      }
      cur[parts[parts.length - 1]] = value;
      return copy;
    });
  };

  const handleSave = async () => {
    const validation = validateSettings(settings);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    setSaving(true);
    try {
      // Try server save
      const resp = await saveSettingsToServer(settings);
      // on success, persist locally and emit event
      localStorage.setItem('app_settings', JSON.stringify(resp.settings || settings));
      // If autoApply behavior is enabled, write lastMachineSpecs and dispatch event
      const autoApply = (resp.settings?.behavior?.autoApply ?? settings.behavior.autoApply);
      if (autoApply) {
        const specs = resp.settings?.machineDefaults || settings.machineDefaults;
        const lastSpecs = {
          power_rating: specs.powerRating_kW,
          runtime_hours: specs.runtime_hours,
          weight: specs.weight_kg,
          water_liters: specs.water_usage_L,
          efficiency_percent: specs.efficiency_pct,
          energySource: specs.energySource,
        };
        try { localStorage.setItem('lastMachineSpecs', JSON.stringify(lastSpecs)); } catch (e) {}
        window.dispatchEvent(new CustomEvent('settingsUpdated', { detail: lastSpecs }));
      }

      // write autoClear flag for WhatIf page behavior
      try { localStorage.setItem('settings_autoClearOnClose', JSON.stringify(resp.settings?.behavior?.autoClearOnClose ?? settings.behavior.autoClearOnClose)); } catch (e) {}
      try { localStorage.setItem('settings_autoApply', JSON.stringify(resp.settings?.behavior?.autoApply ?? settings.behavior.autoApply)); } catch (e) {}

      // update push toggle state from server prefs if present
      try { localStorage.setItem('settings_pushEnabled', JSON.stringify(resp.settings?.preferences?.pushNotifications ?? settings.preferences.pushNotifications)); } catch (e) {}

      setDirty(false);
      // Add changelog entry locally
      const auditEntry = { id: resp.audit?.id || Date.now(), changed_at: resp.audit?.changed_at || new Date().toISOString(), diff: { previous: null, new: resp.settings || settings } };
      setAudits(prev => [auditEntry, ...prev].slice(0,5));
    } catch (e) {
      // fallback: persist locally
      localStorage.setItem('app_settings', JSON.stringify(settings));
    } finally {
      setSaving(false);
    }
  };

  // Push handling
  const handleEnablePush = async () => {
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { alert('Push permission not granted'); return; }
      const publicKey = await getVapidPublicKey();
      if (!publicKey) { alert('VAPID public key not available'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
      // send to backend
      await subscribePush({ subscription: sub, channels: { push: true } });
      alert('Subscribed to push notifications');
      updateField('preferences.pushNotifications', true);
    } catch (e) {
      console.error(e); alert('Failed to subscribe to push');
    }
  };

  const handleDisablePush = async () => {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await unsubscribePush({ subscription: sub });
          await sub.unsubscribe();
        }
      }
      updateField('preferences.pushNotifications', false);
      alert('Unsubscribed');
    } catch (e) { console.error(e); alert('Failed to unsubscribe'); }
  };

  const handleSendTestNotification = async () => {
    try {
      const payload = { title: 'Test Notification', body: 'This is a test', channels: { push: true } };
      await sendTestPush(payload);
      alert('Test notification sent');
    } catch (e) { console.error(e); alert('Failed to send test'); }
  };

  const handleSendTestEmail = async () => {
    try { await sendTestEmail(); alert('Test email queued (or sent)'); } catch (e) { console.error(e); alert('Failed to send test email'); }
  };

  const handleExport = async () => {
    try {
      const resp = await exportSettingsFromServer();
      const blob = new Blob([JSON.stringify(resp.settings || settings, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'eco_settings.json';
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) {
      alert('Failed to export settings');
    }
  };

  const handleImport = async (file) => {
    if (!file) return;
    if (!confirm('Importing settings will overwrite your current settings. Continue?')) return;
    const text = await file.text();
    try {
      const parsed = JSON.parse(text);
      const validation = validateSettings(parsed);
      if (Object.keys(validation).length > 0) {
        alert('Imported JSON has validation errors: ' + JSON.stringify(validation));
        return;
      }
      // send to server
      try {
        const resp = await importSettingsToServer(parsed);
        localStorage.setItem('app_settings', JSON.stringify(resp.settings || parsed));
        setSettings(prev => ({ ...prev, ...(resp.settings || parsed) }));
      } catch (e) {
        // fallback to local
        localStorage.setItem('app_settings', JSON.stringify(parsed));
        setSettings(prev => ({ ...prev, ...parsed }));
      }
    } catch (e) {
      alert('Invalid JSON file');
    }
  };

  const handleReset = () => {
    if (!confirm('Reset all settings to defaults? This cannot be undone.')) return;
    const def = defaultSettings();
    setSettings(def);
    setDirty(true);
  };

  if (loading) return <div className="p-6">Loading settings…</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Settings</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-4 rounded shadow">
          <h2 className="font-semibold mb-3">Preferences</h2>
          <div className="space-y-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.preferences.pushNotifications} onChange={e => updateField('preferences.pushNotifications', e.target.checked)} />
              <span>Push Notifications</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.preferences.emailUpdates} onChange={e => updateField('preferences.emailUpdates', e.target.checked)} />
              <span>Email Updates</span>
            </label>
            {settings.preferences.emailUpdates && (
              <div>
                <label className="block text-sm">Email Frequency</label>
                <select value={settings.preferences.emailFrequency} onChange={e => updateField('preferences.emailFrequency', e.target.value)} className="input">
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm">Dark Mode</label>
              <select value={settings.preferences.darkMode} onChange={e => updateField('preferences.darkMode', e.target.value)} className="input">
                <option value="on">On</option>
                <option value="off">Off</option>
                <option value="auto">Auto</option>
              </select>
            </div>

            <div>
              <label className="block text-sm">Language</label>
              <select value={settings.preferences.language} onChange={e => updateField('preferences.language', e.target.value)} className="input">
                <option value="en">English</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </div>

            <hr />

            <h3 className="font-semibold mb-2">Units</h3>
            <div>
              <label className="block text-sm">Unit System</label>
              <select value={settings.units.system} onChange={e => updateField('units.system', e.target.value)} className="input">
                <option value="metric">Metric (kW, kg, L)</option>
                <option value="imperial">Imperial (hp, lb, gal)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm">Number Format</label>
              <select value={settings.units.numberFormat} onChange={e => updateField('units.numberFormat', e.target.value)} className="input">
                <option value="dot">Dot (1,234.56)</option>
                <option value="comma">Comma (1.234,56)</option>
              </select>
            </div>

            <hr />

            <h3 className="font-semibold mb-2">Default Machine Specifications</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm">Power Rating (kW)</label>
                <input id="powerRating_kW" name="powerRating_kW" step="0.01" type="number" className="input" value={settings.machineDefaults.powerRating_kW} onChange={e => updateField('machineDefaults.powerRating_kW', e.target.value)} />
                {errors.powerRating_kW && <div className="text-red-600 text-sm">{errors.powerRating_kW}</div>}
              </div>
              <div>
                <label className="block text-sm">Weight (kg)</label>
                <input id="weight_kg" name="weight_kg" type="number" className="input" value={settings.machineDefaults.weight_kg} onChange={e => updateField('machineDefaults.weight_kg', e.target.value)} />
                {errors.weight_kg && <div className="text-red-600 text-sm">{errors.weight_kg}</div>}
              </div>

              <div>
                <label className="block text-sm">Runtime Hours</label>
                <input id="runtime_hours" name="runtime_hours" type="number" className="input" value={settings.machineDefaults.runtime_hours} onChange={e => updateField('machineDefaults.runtime_hours', e.target.value)} />
                {errors.runtime_hours && <div className="text-red-600 text-sm">{errors.runtime_hours}</div>}
              </div>

              <div>
                <label className="block text-sm">Water Usage (L)</label>
                <input id="water_usage_L" name="water_usage_L" type="number" className="input" value={settings.machineDefaults.water_usage_L} onChange={e => updateField('machineDefaults.water_usage_L', e.target.value)} />
                {errors.water_usage_L && <div className="text-red-600 text-sm">{errors.water_usage_L}</div>}
              </div>

              <div>
                <label className="block text-sm">Efficiency (%)</label>
                <input id="efficiency_pct" name="efficiency_pct" type="number" className="input" value={settings.machineDefaults.efficiency_pct} onChange={e => updateField('machineDefaults.efficiency_pct', e.target.value)} />
                {errors.efficiency_pct && <div className="text-red-600 text-sm">{errors.efficiency_pct}</div>}
              </div>

              <div>
                <label className="block text-sm">Energy Source</label>
                <select id="energySource" name="energySource" className="input" value={settings.machineDefaults.energySource} onChange={e => updateField('machineDefaults.energySource', e.target.value)}>
                  <option>Electricity</option>
                  <option>Diesel</option>
                  <option>Gas</option>
                  <option>Renewable</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm">Preset Name</label>
                <div className="flex gap-2">
                  <input id="presetName" name="presetName" className="input flex-1" value={settings.machineDefaults.presetName} onChange={e => updateField('machineDefaults.presetName', e.target.value)} />
                  <button className="btn" onClick={() => {
                    // save preset to localStorage presets list
                    const name = settings.machineDefaults.presetName || 'Preset ' + Date.now();
                    const presets = JSON.parse(localStorage.getItem('machinePresets') || '[]');
                    presets.push({ name, data: settings.machineDefaults });
                    localStorage.setItem('machinePresets', JSON.stringify(presets));
                    alert('Preset saved');
                  }}>Save Preset</button>
                </div>
                <div className="mt-2">
                  <label className="block text-sm">Choose Preset</label>
                  <select className="input" onChange={e => {
                    const val = e.target.value;
                    if (!val) return;
                    const presets = JSON.parse(localStorage.getItem('machinePresets') || '[]');
                    const p = presets.find(x => x.name === val);
                    if (p) {
                      setSettings(prev => ({ ...prev, machineDefaults: { ...prev.machineDefaults, ...p.data } }));
                      setDirty(true);
                    }
                  }}>
                    <option value="">-- Select Preset --</option>
                    {(JSON.parse(localStorage.getItem('machinePresets') || '[]')).map(p => (<option key={p.name} value={p.name}>{p.name}</option>))}
                  </select>
                </div>
              </div>
            </div>

            <hr />

            <h3 className="font-semibold mb-2">Behavior</h3>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.behavior.autoApply} onChange={e => updateField('behavior.autoApply', e.target.checked)} />
              <span>Auto Apply Settings to Dashboard when saved</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.behavior.autoClearOnClose} onChange={e => updateField('behavior.autoClearOnClose', e.target.checked)} />
              <span>Auto-clear What-If fields on browser close</span>
            </label>

            <hr />

            <h3 className="font-semibold mb-2">Advanced</h3>
            <div className="flex gap-2">
              <button className="btn" onClick={handleExport}>Export Settings</button>
              <input type="file" ref={fileRef} style={{ display: 'none' }} onChange={e => handleImport(e.target.files[0])} />
              <button className="btn" onClick={() => fileRef.current && fileRef.current.click()}>Import Settings</button>
              <button className="btn btn-ghost" onClick={handleReset}>Reset to Defaults</button>
            </div>

            <div className="mt-4">
              <button className={`btn btn-primary ${!dirty || saving ? 'opacity-50 cursor-not-allowed' : ''}`} onClick={handleSave} disabled={!dirty || saving}>
                {saving ? 'Saving…' : 'Save Settings'}
              </button>
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2">
                  <button className="btn" onClick={() => { settings.preferences.pushNotifications ? handleDisablePush() : handleEnablePush(); }}>
                    {settings.preferences.pushNotifications ? 'Disable Push' : 'Enable Push'}
                  </button>
                  <button className="btn" onClick={handleSendTestNotification}>Send Test Notification</button>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <button className="btn" onClick={handleSendTestEmail}>Send Test Email</button>
                  <a className="btn btn-ghost" href="/notifications/preview-email/" target="_blank" rel="noreferrer">Preview Email</a>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-semibold mb-3">Audit (latest changes)</h3>
          <div className="space-y-2 text-sm">
            {audits.length === 0 && <div className="text-gray-500">No recent changes</div>}
            {audits.map(a => (
              <div key={a.id} className="border-b pb-2">
                <div className="text-xs text-gray-500">{new Date(a.changed_at).toLocaleString()}</div>
                <div className="text-sm font-medium">Changed by: {a.changed_by || 'You'}</div>
              </div>
            ))}
          </div>

          <hr className="my-3" />
          <h3 className="font-semibold mb-2">Quick Actions</h3>
          <div className="space-y-2">
            <button className="btn" onClick={() => { localStorage.removeItem('lastMachineSpecs'); alert('Cleared lastMachineSpecs'); }}>Clear lastMachineSpecs</button>
            <button className="btn" onClick={() => { localStorage.removeItem('app_settings'); alert('Cleared local app settings'); }}>Clear local app_settings</button>
            <button className="btn btn-warning" onClick={() => {
              // Manual clear previous session data
              try {
                const { clearPerUserState } = require('../utils/auth');
                clearPerUserState();
                alert('Previous session data cleared');
              } catch (e) {
                console.error('Failed to clear session data', e);
                alert('Failed to clear session data');
              }
            }}>Clear previous session data</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function WrappedSettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsPage />
    </ProtectedRoute>
  );
}
