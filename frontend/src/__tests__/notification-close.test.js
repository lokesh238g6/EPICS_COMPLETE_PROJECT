/** @jest-environment jsdom */
import { fireEvent, getByText, waitFor } from '@testing-library/dom'
import '@testing-library/jest-dom/extend-expect'
import { attachDelegatedClose } from '../utils/notifications_close'

document.body.innerHTML = `
  <div id="notifBellCount">1</div>
  <ul class="notification-list">
    <li class="notification-item" data-id="42">
      <div class="notif-body"><div class="notif-title">Test</div></div>
      <div class="notif-actions"><button type="button" class="notif-close" data-action="notif-close" data-id="42">Close</button></div>
    </li>
  </ul>
`;

beforeEach(() => {
  // mock fetch
  global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
});

test('clicking close removes item and calls API', async () => {
  attachDelegatedClose('.notification-list');
  const btn = document.querySelector('.notif-close');
  fireEvent.click(btn);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  // item should be removed after animation fallback
  await waitFor(() => expect(document.querySelector('.notification-item')).toBeNull());
});
