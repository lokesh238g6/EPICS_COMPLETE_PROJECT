import { checkAuthStatus, updateAuthUI } from './auth';

document.addEventListener('DOMContentLoaded', async () => {
  try {
    await checkAuthStatus();
    await updateAuthUI();
  } catch (e) { /* ignore */ }
});

// Also attempt immediately (for SPA mount timing)
(async () => { try { await checkAuthStatus(); } catch (e) {} })();
