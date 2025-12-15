// notifications_close.js
// Robust close handling for notification items
const DEBUG_NOTIFS = window.DEBUG_NOTIFS || false;

function log(...args) { if (DEBUG_NOTIFS) console.debug('[notifs]', ...args); }

const DEFAULT_RETRY = 3;
const QUEUE_KEY = 'notif_close_queue_v1';

function getUnreadCountEl() { return document.querySelector('#notifBellCount'); }

function updateUnreadCounter(delta) {
  try {
    const el = getUnreadCountEl();
    if (!el) return;
    const cur = parseInt(el.textContent || '0', 10) || 0;
    const next = Math.max(0, cur + (delta || -1));
    el.textContent = next > 0 ? String(next) : '';
  } catch (e) { log('updateUnreadCounter error', e); }
}

function queueClose(id, payload) {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    q.push({ id, payload, ts: Date.now() });
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
    log('queued close', id);
  } catch (e) { log('queueClose failed', e); }
}

async function flushQueue() {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    if (!q.length) return;
    const remaining = [];
    for (const item of q) {
      try {
        const ok = await sendCloseToServer(item.id, item.payload, DEFAULT_RETRY);
        if (!ok) remaining.push(item);
      } catch (e) { remaining.push(item); }
    }
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  } catch (e) { log('flushQueue failed', e); }
}

async function sendCloseToServer(id, payload = {}, retries = DEFAULT_RETRY) {
  const url = `/api/notifications/${encodeURIComponent(id)}/close/`;
  let attempt = 0;
  let delay = 300;
  while (attempt <= retries) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {}),
      });
      if (resp.ok) return true;
      // treat client errors as final
      if (resp.status >= 400 && resp.status < 500) {
        log('sendCloseToServer client error', resp.status);
        return false;
      }
      // otherwise retry
    } catch (err) {
      log('sendCloseToServer error', err);
    }
    attempt += 1;
    await new Promise(r => setTimeout(r, delay));
    delay *= 2;
  }
  return false;
}

function isButtonElement(el) {
  return el && el.tagName && el.tagName.toLowerCase() === 'button';
}

function ensureButton(el) {
  if (!isButtonElement(el)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = el.className || 'notif-close';
    btn.setAttribute('aria-label', 'Close notification');
    btn.dataset.id = el.dataset.id;
    el.parentNode.replaceChild(btn, el);
    return btn;
  }
  if (!el.getAttribute('type')) el.setAttribute('type','button');
  return el;
}

function handleCloseClick(buttonEl, containerEl) {
  const id = buttonEl.dataset.id;
  if (!id) return;
  // prevent form submit if inside a form
  buttonEl.addEventListener('click', e => e.preventDefault());
  buttonEl.disabled = true;
  const item = buttonEl.closest('.notification-item');
  if (item) item.classList.add('closing');
  const payload = {};
  // Try server call
  sendCloseToServer(id, payload).then(ok => {
    if (ok) {
      // remove DOM after animation
      removeAfterAnimation(item);
      updateUnreadCounter(-1);
      window.dispatchEvent(new CustomEvent('notificationClosed', { detail: { id } }));
    } else {
      // fallback: queue and remove UI immediately
      queueClose(id, payload);
      removeAfterAnimation(item);
      updateUnreadCounter(-1);
      // show unobtrusive toast
      showTemporaryError('Could not confirm close now; will retry in background.');
    }
  }).catch(err => {
    log('handleCloseClick send error', err);
    queueClose(id, payload);
    removeAfterAnimation(item);
    updateUnreadCounter(-1);
  });
}

function removeAfterAnimation(item) {
  if (!item) return;
  const done = () => { if (item && item.parentNode) item.parentNode.removeChild(item); };
  const timeout = 600; // fallback
  let handled = false;
  function onEnd(e) { if (handled) return; handled = true; item.removeEventListener('animationend', onEnd); done(); }
  item.addEventListener('animationend', onEnd);
  setTimeout(() => { if (!handled) done(); }, timeout);
}

function showTemporaryError(msg) {
  try {
    const el = document.createElement('div');
    el.className = 'notif-error-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('visible'), 20);
    setTimeout(() => { el.classList.remove('visible'); setTimeout(() => el.remove(), 300); }, 5000);
  } catch (e) { log('showTemporaryError', e); }
}

async function unsubscribePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return true;
    const endpoint = sub.endpoint;
    const unsubOk = await sub.unsubscribe();
    // notify server
    await fetch('/api/notifications/unsubscribe/', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint })
    });
    return unsubOk;
  } catch (e) { log('unsubscribePush error', e); return false; }
}

function attachDelegatedClose(containerSelector = '.notification-list') {
  const container = document.querySelector(containerSelector);
  if (!container) return;
  container.addEventListener('click', (ev) => {
    const target = ev.target.closest('[data-action="notif-close"], .notif-close, button.notif-close');
    if (!target) return;
    ev.preventDefault();
    // ensure button semantics
    const btn = ensureButton(target);
    // single attach
    if (btn.__notif_attached) return;
    btn.__notif_attached = true;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleCloseClick(btn, container);
    });
    // trigger immediate handler for this click
    handleCloseClick(btn, container);
  });
  // flush queue when online
  window.addEventListener('online', () => { flushQueue(); });
  // attempt flush now
  flushQueue();
}

export { attachDelegatedClose, unsubscribePush, flushQueue, sendCloseToServer };
