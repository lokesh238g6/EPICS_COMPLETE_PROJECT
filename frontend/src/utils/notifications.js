import api from '../services/api';

// VAPID public key placeholder — replace with backend-provided key
export async function getVapidPublicKey() {
  try {
    const res = await api.get('/notifications/vapid-public/');
    return res.data?.publicKey || res.data || null;
  } catch (e) {
    return null;
  }
}

export async function subscribePush(subscriptionPayload) {
  try {
    const res = await api.post('/notifications/subscribe/', subscriptionPayload);
    return res.data || res;
  } catch (e) { throw e; }
}

export async function unsubscribePush(payload) {
  try {
    const res = await api.post('/notifications/unsubscribe/', payload);
    return res.data || res;
  } catch (e) { throw e; }
}

export async function getNotificationHistory() {
  try { const res = await api.get('/notifications/history/'); return res.data || res; } catch (e) { throw e; }
}

export async function sendTestEmail() {
  try { const res = await api.post('/notifications/send-test-email/'); return res.data || res; } catch (e) { throw e; }
}

export async function sendTestPush(payload) {
  try { const res = await api.post('/notifications/send/', payload); return res.data || res; } catch (e) { throw e; }
}
