// @vitest-environment jsdom
import { cleanup, fireEvent, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vite-plus/test';

import { useLock } from './use-lock';

const session = vi.hoisted(() => vi.fn());
vi.mock('#/lib/auth-client', () => ({ getSession: session }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('locks on backgrounding and when an unlock completes in a hidden tab', () => {
  const lock = vi.fn();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const view = renderHook(() => useLock('owner', true, lock));
  hidden.mockReturnValue(true);
  fireEvent(document, new Event('visibilitychange'));
  expect(lock).toHaveBeenCalledOnce();
  view.unmount();
  renderHook(() => useLock('owner', true, lock));
  expect(lock).toHaveBeenCalledTimes(2);
});
it('resets the idle deadline on activity and refuses late activity', async () => {
  vi.useFakeTimers();
  session.mockResolvedValue({ data: { user: { id: 'owner' } } });
  const lock = vi.fn();
  renderHook(() => useLock('owner', false, lock));
  await vi.advanceTimersByTimeAsync(240000);
  fireEvent.keyDown(document);
  await vi.advanceTimersByTimeAsync(299999);
  expect(lock).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(lock).toHaveBeenCalledOnce();
  fireEvent.keyDown(document);
  expect(lock).toHaveBeenCalledTimes(2);
});
it('locks if the owner changed while the tab was inactive', async () => {
  session.mockResolvedValue({ data: { user: { id: 'other' } } });
  const lock = vi.fn();
  renderHook(() => useLock('owner', false, lock));
  fireEvent.focus(window);
  await waitFor(() => expect(lock).toHaveBeenCalledOnce());
});
