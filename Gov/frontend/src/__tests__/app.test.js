import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../i18n/i18n';
import api from '../config/api';
import MapView from '../components/MapView';
import ErrorBoundary from '../components/ErrorBoundary';
import ConfirmModal from '../components/ConfirmModal';
import NotFoundPage from '../pages/NotFoundPage';
import LegalPage from '../pages/LegalPage';
import LandingPage from '../pages/LandingPage';
import AuthPage from '../pages/AuthPage';
import { readSessionUser, writeSessionUser, clearSessionUser } from '../utils/storage';

describe('CiviSmart frontend security, recovery, and UI controls', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('MapView binds sanitized DOM popup nodes without executing raw HTML in descriptions (XSS protection)', () => {
    let capturedPopupNode = null;
    const fakeMarker = {
      bindPopup(node) {
        capturedPopupNode = node;
        return this;
      },
      addTo() {
        return this;
      },
      on() {
        return this;
      },
    };
    const fakeMap = {
      setView() {
        return this;
      },
      on() {
        return this;
      },
      eachLayer() {},
      removeLayer() {},
      fitBounds() {},
    };

    window.L = {
      map: () => fakeMap,
      tileLayer: () => ({ addTo: () => {} }),
      control: { layers: () => ({ addTo: () => {} }) },
      marker: () => fakeMarker,
      featureGroup: function featureGroup() {
        return { getBounds: () => ({ pad: () => ({}) }) };
      },
    };

    const payload = '<img src=x onerror="window.__xss=1">';
    render(
      <MapView
        complaints={[
          {
            _id: 'c1',
            category: 'Road',
            description: payload,
            priority: 'High',
            status: 'Pending',
            location: { latitude: 15.36, longitude: 75.12 },
          },
        ]}
      />
    );

    expect(capturedPopupNode).toBeInstanceOf(HTMLElement);
    expect(capturedPopupNode.textContent).toContain(payload);
    expect(capturedPopupNode.querySelector('img')).toBeNull();
    expect(window.__xss).toBeUndefined();
    delete window.L;
  });

  test('storage helper safely handles corrupted JSON and never persists token or raw Aadhaar', () => {
    window.localStorage.setItem('userInfo', '{broken-json');
    expect(readSessionUser()).toBeNull();

    writeSessionUser({
      _id: 'u1',
      name: 'Asha',
      citizenId: 'CIT-2026-0001',
      adharNumber: '123456789012',
      adharLast4: '9012',
      token: 'secret-jwt-token',
      mobileNumber: '9876543210',
      userType: 'citizen',
    });

    const saved = readSessionUser();
    expect(saved.name).toBe('Asha');
    expect(saved.adharLast4).toBe('9012');
    expect(saved.token).toBeUndefined();
    expect(saved.adharNumber).toBeUndefined();

    clearSessionUser();
    expect(readSessionUser()).toBeNull();
  });

  test('ErrorBoundary renders recovery UI when child component throws', () => {
    const originalError = console.error;
    console.error = jest.fn();

    const Bomb = () => {
      throw new Error('Simulated render crash');
    };

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );

    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reload page/i })).toBeInTheDocument();

    console.error = originalError;
  });

  test('ConfirmModal renders dialog controls, invokes confirm, and closes on Escape', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    render(
      <ConfirmModal
        isOpen
        title="Delete record"
        message="This action cannot be undone."
        confirmLabel="Delete now"
        cancelLabel="Keep record"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete now' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('NotFoundPage renders 404 guidance and navigation actions', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to home/i })).toHaveAttribute('href', '/');
  });

  test('LegalPage renders Privacy Policy and Terms disclosures accurately', () => {
    const { rerender } = render(
      <MemoryRouter>
        <LegalPage type="privacy" />
      </MemoryRouter>
    );
    expect(screen.getByText(/Privacy & Data Protection Notice/i)).toBeInTheDocument();
    expect(screen.getByText(/keyed cryptographic digest/i)).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <LegalPage type="terms" />
      </MemoryRouter>
    );
    expect(screen.getByText(/Terms of Service/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to CiviSmart/i })).toHaveAttribute('href', '/');
  });

  test('LandingPage renders primary civic reporting call-to-action and departments', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Report street faults/i)).toBeInTheDocument();
    expect(screen.getAllByText('Water Supply').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Road').length).toBeGreaterThan(0);
  });

  test('AuthPage validates short Aadhaar client-side and toggles password recovery mode', () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: { csrfToken: 'test-csrf' } });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Aadhaar or username/i), {
      target: { value: '123456' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'Secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/12 digits/i);

    fireEvent.click(screen.getByRole('button', { name: /Forgot password\?/i }));
    expect(screen.getByRole('heading', { name: /Reset password/i })).toBeInTheDocument();
  });
});
