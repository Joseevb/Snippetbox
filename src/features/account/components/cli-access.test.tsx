// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vite-plus/test';

import { CliAccess } from './cli-access';

const api = vi.hoisted(() => ({
  cliSettings: vi.fn(),
  createToken: vi.fn(),
  revokeToken: vi.fn(),
  revokeCliSessions: vi.fn(),
}));
vi.mock('#/features/cli/server/tokens.functions', () => api);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
it('shows a new token once and lets its owner revoke it', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const settings = {
    items: [{ id: crypto.randomUUID(), title: 'One' }],
    folders: [{ id: crypto.randomUUID(), title: 'Tools' }],
    tokens: [],
    sessions: [],
  };
  api.cliSettings.mockResolvedValueOnce(settings).mockResolvedValue({
    ...settings,
    tokens: [{ id: 'one', name: 'Test', scope: 'library', expiresAt: new Date() }],
  });
  api.createToken.mockResolvedValue('issued-secret');
  render(<CliAccess />);
  fireEvent.click(screen.getByText('Manage CLI access'));
  fireEvent.change(await screen.findByLabelText('Token name'), { target: { value: 'Test' } });
  const trigger = screen.getAllByRole('combobox')[0]!;
  Element.prototype.scrollIntoView = vi.fn();
  fireEvent.keyDown(trigger, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('option', { name: 'Entire non-secret library' }));
  fireEvent.click(screen.getByText('Create token'));
  const token = await screen.findByDisplayValue('issued-secret');
  fireEvent.focus(token);
  fireEvent.click(screen.getByText('Done'));
  expect(screen.queryByDisplayValue('issued-secret')).toBeNull();
  fireEvent.click(screen.getByText('Revoke'));
  await waitFor(() => expect(api.revokeToken).toHaveBeenCalledWith({ data: 'one' }));
});

it('separates device revocation from personal tokens and confirms bulk sign-out', async () => {
  const item = {
    id: crypto.randomUUID(),
    createdAt: new Date(),
    expiresAt: new Date(),
    idleUntil: new Date(),
    lastUsedAt: new Date(),
  };
  api.cliSettings.mockResolvedValue({ items: [], folders: [], tokens: [], sessions: [item] });
  render(<CliAccess />);
  fireEvent.click(screen.getByText('Manage CLI access'));
  await screen.findByText(item.id.slice(0, 8));
  fireEvent.click(screen.getByText('Revoke session'));
  await waitFor(() => expect(api.revokeCliSessions).toHaveBeenCalledWith({ data: item.id }));
  await waitFor(() =>
    expect(screen.getByText('Revoke all sessions').hasAttribute('disabled')).toBe(false),
  );
  fireEvent.click(screen.getByText('Revoke all sessions'));
  fireEvent.click(screen.getByText('Cancel'));
  fireEvent.click(screen.getByText('Revoke all sessions'));
  fireEvent.click(screen.getByText('Sign out all CLI sessions'));
  await waitFor(() => expect(api.revokeCliSessions).toHaveBeenCalledWith({ data: null }));
  expect(api.revokeToken).not.toHaveBeenCalled();
});
