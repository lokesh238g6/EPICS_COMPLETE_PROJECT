Settings page integration

Files added:
- `frontend/src/pages/SettingsPage.jsx` - React component for settings UI (protected by `ProtectedRoute`).
- `frontend/src/utils/settings.js` - helper functions: load/save/export/import/validation/defaults.

LocalStorage keys used:
- `app_settings` - cached copy of settings JSON
- `lastMachineSpecs` - machine spec used by Dashboard/WhatIf for auto-apply
- `settings_autoClearOnClose` - boolean enabling auto-clear of last specs
- `settings_autoApply` - boolean enabling auto-apply behavior
- `machinePresets` - array of saved presets

How it works:
- On load, SettingsPage attempts to GET `/api/auth/settings/`.
- If server call fails, it falls back to `localStorage.app_settings`.
- Saving calls `/api/auth/settings/` POST; on success writes `app_settings` and `lastMachineSpecs` if Auto Apply is enabled.
- It dispatches a `settingsUpdated` CustomEvent with `detail` set to `lastMachineSpecs`.

WhatIf integration:
- `WhatIfSimulatorPage` listens to `settingsUpdated` and will apply specs and auto-run if `settings_autoApply` is true.
- WhatIf page will clear `lastMachineSpecs` and `whatif_input` on `beforeunload` only if `settings_autoClearOnClose` is true.

To test locally:
- Start backend server
- Start frontend dev server
- Log in, open Settings, change machine defaults and save, then check Dashboard/What-If
