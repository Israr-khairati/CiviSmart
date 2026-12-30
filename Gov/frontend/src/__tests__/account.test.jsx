import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n/i18n';
import api from '../config/api';
import Dialog from '../components/ui/Dialog';
import AuthPage from '../pages/AuthPage';
import OfficerDashboard from '../pages/OfficerDashboard';
import SecurityPage from '../pages/SecurityPage';
import { homeFor } from '../utils/session';

vi.mock('../components/MapView', () => ({ default: () => null }));

const officer = { _id: 'o1', name: 'Ravi', userType: 'officer', department: 'Road', permissions: { canWrite: true } };
const COUNTS = { total: 60, Pending: 40, 'In Progress': 5, Resolved: 15 };

const show = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/officer-dashboard" element={<OfficerDashboard />} />
        <Route path="*" element={<p>Other page</p>} />
      </Routes>
    </MemoryRouter>
  );

test('unfinished account security comes before the dashboard', () => {
  expect(homeFor({ userType: 'officer', mustChangePassword: true })).toBe('/security');
  expect(homeFor({ userType: 'admin', mfaEnabled: false })).toBe('/security');
  expect(homeFor({ userType: 'admin', mfaEnabled: true })).toBe('/admin-dashboard');
  expect(homeFor({ userType: 'citizen' })).toBe('/dashboard');
});

test('an officer with a temporary password must change it, then reaches the dashboard', async () => {
  vi.spyOn(api, 'get').mockImplementation(async (url) => ({
    data: url === '/api/users/me' ? { ...officer, mustChangePassword: true } : [],
  }));
  const put = vi.spyOn(api, 'put').mockResolvedValue({ data: { ...officer, mustChangePassword: false } });
  show('/officer-dashboard');

  fireEvent.change(await screen.findByLabelText('Current password'), { target: { value: 'Temp1234' } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Chosen1234' } });
  expect(screen.queryByText('Set up two-step sign-in')).toBeNull();
  api.get.mockImplementation(async (url) => ({ data: url === '/api/users/me' ? officer : { items: [], counts: COUNTS } }));
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }));
  await waitFor(() => expect(put).toHaveBeenCalledWith('/api/users/change-password', { currentPassword: 'Temp1234', newPassword: 'Chosen1234' }));
  expect(await screen.findByRole('heading', { name: 'Assigned complaints' })).toBeInTheDocument();
});

test('sign-in asks for the authenticator code when the account needs one', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: {} });
  const post = vi
    .spyOn(api, 'post')
    .mockRejectedValueOnce({ response: { data: { code: 'MFA_REQUIRED' } } })
    .mockResolvedValueOnce({ data: { _id: 'a1', name: 'Meera', userType: 'admin', mfaEnabled: true } });
  show('/login');
  fireEvent.change(screen.getByLabelText(/Aadhaar or username/i), { target: { value: '123456789012' } });
  fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'Secret123' } });
  fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
  fireEvent.change(await screen.findByLabelText('Code from your authenticator app'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
  expect(await screen.findByText('Other page')).toBeInTheDocument();
  expect(post.mock.calls[1][1].mfaCode).toBe('123456');
});

test('officer lists are filtered and paged by the server, with totals for all reports', async () => {
  const get = vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/users/me') return { data: officer };
    if (url === '/api/complaints/admin/map') return { data: [] };
    return { data: { items: [], total: 60, totalPages: 3, counts: COUNTS } };
  });
  show('/officer-dashboard');
  expect(await screen.findByText('Page 1 of 3 (60 in total)')).toBeInTheDocument();

  const lastQuery = () => get.mock.calls.filter(([url]) => url === '/api/complaints/admin/all').pop()[1].params;
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(lastQuery().page).toBe(2));
  fireEvent.click(screen.getByRole('button', { name: 'Resolved' }));
  await waitFor(() => expect(lastQuery()).toMatchObject({ page: 1, status: 'Resolved' }));
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-01' } });
  await waitFor(() => expect(new Date(lastQuery().endDate) - new Date(lastQuery().startDate)).toBe(24 * 60 * 60 * 1000 - 1));
});

test('dialogs keep focus inside, close on Escape and return focus', () => {
  // jsdom has no layout, so say that every element is visible
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}]);
  const Demo = () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        {open && (
          <Dialog label="Demo" onClose={() => setOpen(false)}>
            <button>First</button>
            <button>Last</button>
          </Dialog>
        )}
      </>
    );
  };
  render(<Demo />);
  const opener = screen.getByText('Open');
  opener.focus();
  fireEvent.click(opener);
  expect(screen.getByRole('dialog', { name: 'Demo' })).toHaveFocus();
  screen.getByText('Last').focus();
  fireEvent.keyDown(document.activeElement, { key: 'Tab' });
  expect(screen.getByText('First')).toHaveFocus();
  fireEvent.keyDown(document.activeElement, { key: 'Tab', shiftKey: true });
  expect(screen.getByText('Last')).toHaveFocus();
  fireEvent.keyDown(document.activeElement, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(opener).toHaveFocus();
});
