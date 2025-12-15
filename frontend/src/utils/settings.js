// Utility functions for settings page
import api from '../services/api';

export async function loadSettingsFromServer() {
  try {
    const res = await api.get('/auth/settings/');
    return res.data || res;
  } catch (e) {
    throw e;
  }
}

export async function saveSettingsToServer(settings) {
  try {
    const res = await api.post('/auth/settings/', { settings });
    return res.data || res;
  } catch (e) {
    throw e;
  }
}

export async function exportSettingsFromServer() {
  try {
    const res = await api.post('/auth/settings/export/');
    return res.data || res;
  } catch (e) {
    throw e;
  }
}

export async function importSettingsToServer(settings) {
  try {
    const res = await api.post('/auth/settings/import/', { settings });
    return res.data || res;
  } catch (e) {
    throw e;
  }
}

export function validateSettings(settings) {
  const errors = {};
  const md = settings.machineDefaults || {};
  if (md.powerRating_kW != null && !(Number(md.powerRating_kW) > 0)) errors.powerRating_kW = 'Must be > 0';
  if (md.weight_kg != null && !(Number(md.weight_kg) > 0)) errors.weight_kg = 'Must be > 0';
  if (md.runtime_hours != null && !(Number.isInteger(Number(md.runtime_hours)) && Number(md.runtime_hours) >= 0)) errors.runtime_hours = 'Must be integer >= 0';
  if (md.water_usage_L != null && !(Number(md.water_usage_L) >= 0)) errors.water_usage_L = 'Must be >= 0';
  if (md.efficiency_pct != null) {
    const e = Number(md.efficiency_pct);
    if (isNaN(e) || e < 0 || e > 100) errors.efficiency_pct = 'Must be between 0 and 100';
  }
  // units
  const units = settings.units || {};
  if (units.system && !['metric','imperial'].includes(units.system)) errors['units.system'] = 'Invalid units system';
  return errors;
}

export function defaultSettings() {
  return {
    preferences: {
      pushNotifications: true,
      emailUpdates: false,
      emailFrequency: 'weekly',
      darkMode: 'auto',
      language: 'en'
    },
    units: {
      system: 'metric',
      numberFormat: 'dot'
    },
    machineDefaults: {
      powerRating_kW: 50,
      weight_kg: 750,
      runtime_hours: 8000,
      water_usage_L: 300,
      efficiency_pct: 85,
      energySource: 'Electricity',
      presetName: 'Factory Default'
    },
    behavior: {
      autoApply: true,
      autoClearOnClose: true
    }
  };
}
