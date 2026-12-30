import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../i18n/i18n';
import api from '../config/api';
import CitizenDashboard from '../pages/CitizenDashboard';
import AdminDashboard from '../pages/AdminDashboard';

vi.mock('socket.io-client', () => ({ io: () => ({ on: () => {}, emit: () => {}, off: () => {}, disconnect: () => {} }) }));
vi.mock('../components/MapPicker', () => ({ default: () => null }));
vi.mock('../components/MapView', () => ({ default: () => null }));
vi.mock('../components/Chatbot', () => ({ default: () => null }));

test('the resident report form requires an issue type and sends it', async () => {
  vi.spyOn(api, 'get').mockImplementation(async (url) => ({
    data: url === '/api/users/me' ? { _id: 'u1', name: 'Asha', userType: 'citizen' } : {},
  }));
  const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} });

  render(<MemoryRouter><CitizenDashboard /></MemoryRouter>);
  fireEvent.click((await screen.findAllByRole('button', { name: /report an issue|new report/i }))[0]);

  const form = screen.getByRole('dialog').querySelector('form');
  const type = within(form).getByLabelText('Type of issue');
  expect(type).toBeRequired();
  expect(type.options).toHaveLength(7);

  fireEvent.change(form.querySelector('#complaint-address'), { target: { value: 'Station Road' } });
  fireEvent.change(form.querySelector('#complaint-description'), { target: { value: 'Pothole' } });
  fireEvent.submit(form);
  expect(post).not.toHaveBeenCalled();

  fireEvent.change(type, { target: { value: 'Water Supply' } });
  fireEvent.submit(form);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(post.mock.calls[0][0]).toBe('/api/complaints');
  expect(post.mock.calls[0][1].getAll('category')).toEqual(['Water Supply']);
  expect(post.mock.calls[0][1].get('submissionId')).toMatch(/^[A-Za-z0-9-]{16,64}$/);
});

test('an admin can move a report to a department', async () => {
  const complaint = {
    _id: 'c1',
    complaintId: 'CMP-2026-00001',
    category: 'Other Issue',
    status: 'Pending',
    priority: 'Medium',
    address: 'Station Road',
    createdAt: new Date().toISOString(),
  };
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/users/me') return { data: { _id: 'a1', name: 'Meera', userType: 'admin', mfaEnabled: true } };
    if (url === '/api/complaints/admin/all') return { data: { items: [complaint], total: 1, totalPages: 1, counts: { total: 1, Pending: 1, 'In Progress': 0, Resolved: 0 } } };
    if (url === '/api/complaints/admin/map') return { data: [] };
    return { data: {} };
  });
  const put = vi.spyOn(api, 'put').mockResolvedValue({ data: { ...complaint, category: 'Road', aiRecommendations: [] } });

  render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
  fireEvent.click((await screen.findAllByRole('button', { name: /review|details|view/i })).pop());

  const department = await screen.findByLabelText('Department');
  fireEvent.change(department, { target: { value: 'Road' } });
  await waitFor(() => expect(put).toHaveBeenCalledWith('/api/complaints/c1/category', { category: 'Road' }));
  await waitFor(() => expect(department).toHaveValue('Road'));
});
