// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

import { ShareDialog } from './share-dialog';
import { SharedPage } from './shared-page';

const api = vi.hoisted(() => ({
  loadShare: vi.fn(),
  saveShared: vi.fn(),
  createShare: vi.fn(),
  revokeShare: vi.fn(),
}));
const session = vi.hoisted(() => vi.fn());
vi.mock('../server/share.functions', () => api);
vi.mock('#/lib/auth-client', () => ({ useSession: session }));
vi.mock('#/hooks/use-highlighted-code', () => ({ useHighlightedCode: () => [] }));
const target = { kind: 'collection', id: 'tools' } as const;
const item = {
  id: 'one',
  revision: 42,
  title: 'Example',
  description: 'Original',
  code: 'print(1)',
  language: 'python',
  files: [],
};
const view = { kind: 'collection', access: 'write', title: 'Tools', expires: null, items: [item] };
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  history.replaceState(null, '', '/share#abc');
  session.mockReturnValue({ data: null });
  api.loadShare.mockResolvedValue(view);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}
it('defaults to one day read access, copies and revokes after confirmation', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
  api.createShare.mockResolvedValue('abc');
  api.revokeShare.mockResolvedValue(true);
  const close = vi.fn();
  render(<ShareDialog target={target} close={close} />);
  click('Create link');
  fireEvent.focus(await screen.findByLabelText('Sharing link'));
  expect(api.createShare).toHaveBeenCalledWith({
    data: { ...target, access: 'read', lifetime: 'day' },
  });
  click('Copy link');
  await screen.findByText('Link copied.');
  expect(writeText).toHaveBeenCalledWith(location.href);
  click('Revoke previous links');
  click('Cancel');
  expect(api.revokeShare).not.toHaveBeenCalled();
  click('Revoke previous links');
  click('Revoke all links');
  await screen.findByText('All previous links revoked.');
  expect(api.revokeShare).toHaveBeenCalledWith({ data: target });
  click('Close');
  expect(close).toHaveBeenCalled();
});
it('reports failed creation and revocation', async () => {
  api.createShare.mockRejectedValue(new Error());
  api.revokeShare.mockRejectedValue(new Error());
  render(<ShareDialog target={target} close={vi.fn()} />);
  click('Create link');
  await screen.findByText(/Unable to create/);
  click('Revoke previous links');
  click('Revoke all links');
  await screen.findByText(/Could not revoke/);
});
it('lets guests read and clears prior content on fragment changes', async () => {
  render(<SharedPage />);
  await screen.findByText('Original');
  expect(screen.getByText(/Sign in to edit/)).toBeTruthy();
  expect(screen.queryByText('Edit original')).toBeNull();
  history.replaceState(null, '', '/share');
  fireEvent(window, new Event('hashchange'));
  await screen.findByRole('alert');
  expect(screen.queryByText('Original')).toBeNull();
});
it('hides editing for read-only access', async () => {
  session.mockReturnValue({ data: {} });
  api.loadShare.mockResolvedValue({
    ...view,
    expires: Date.now() + 1000,
    items: [],
    access: 'read',
  });
  render(<SharedPage />);
  await screen.findByText(/No shared snippets/);
  expect(screen.queryByText('Edit original')).toBeNull();
});
it.each([true, false])('keeps edits on failure and reloads after success (%s)', async (success) => {
  session.mockReturnValue({ data: {} });
  api.saveShared.mockResolvedValue(success);
  render(<SharedPage />);
  await screen.findByText('Original');
  click('Edit original');
  click('Cancel');
  click('Edit original');
  fireEvent.change(screen.getByDisplayValue('Example'), { target: { value: 'Changed' } });
  click('Save changes');
  if (success) await waitFor(() => expect(api.loadShare).toHaveBeenCalledTimes(2));
  else await screen.findByText(/Unable to save/);
  expect(api.saveShared).toHaveBeenCalledWith({
    data: {
      token: 'abc',
      id: 'one',
      revision: 42,
      content: expect.objectContaining({ title: 'Changed' }),
    },
  });
});
