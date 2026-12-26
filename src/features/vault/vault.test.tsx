// @vitest-environment jsdom

import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { webcrypto } from 'node:crypto';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test';

import { SidebarProvider } from '#/components/ui/sidebar';
import { TooltipProvider } from '#/components/ui/tooltip';
import { createCollection } from '#/features/collections/server/collections.functions';
import { SnippetCard } from '#/features/dashboard/components/snippet-card';
import { Dashboard } from '#/features/dashboard/dashboard';
import { emptyLibrary } from '#/features/dashboard/lib/browser-library';
import { LibraryProvider, useLibraryState } from '#/features/dashboard/library-provider';
import { SnippetEditor } from '#/features/snippets/components/snippet-editor';

import { createVault, encryptSecret } from './crypto';
import { readSecret, readVault, writeSecret, writeVault } from './server/vault.functions';
import { VaultControls, VaultProvider, useVault } from './vault-provider';

vi.mock('./server/vault.functions', () => ({
  readVault: vi.fn(),
  writeVault: vi.fn(),
  readSecret: vi.fn(),
  writeSecret: vi.fn(),
}));
vi.mock('#/lib/auth-client', () => ({ getSession: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));
vi.mock('#/features/snippets/server/snippets.functions', () => ({}));
vi.mock('#/features/collections/server/collections.functions', () => ({
  createCollection: vi.fn(),
}));
vi.mock('#/features/snippets/components/snippet-menu', () => ({
  SnippetMenu: ({ children }: { children: ReactNode }) => children,
  SnippetOptions: () => null,
}));
vi.mock('#/features/dashboard/components/code-preview', () => ({
  CodePreview: ({ code }: { code: string }) => <pre>{code}</pre>,
}));
vi.mock('#/hooks/use-highlighted-code', () => ({ useHighlightedCode: () => [] }));
const user = { id: 'owner', name: 'User', image: null };
const password = 'test-vault-password';
const row = {
  id: crypto.randomUUID(),
  userId: user.id,
  secret: true,
  title: 'Encrypted snippet',
  code: '',
  files: [],
  language: 'encrypted',
  favorite: false,
  description: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};
const fields = {
  title: 'Hidden title',
  code: 'hidden code',
  files: [],
  description: '',
  language: 'typescript',
};
beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.mocked(readVault).mockResolvedValue(null);
  vi.mocked(writeVault).mockResolvedValue(1);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function mount(children: ReactNode, snippets: Array<typeof row> = []) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <LibraryProvider initial={{ ...emptyLibrary(0), user, snippets }}>
        <VaultProvider>{children}</VaultProvider>
      </LibraryProvider>
    </QueryClientProvider>,
  );
}
const click = (text: string) => fireEvent.click(screen.getByText(text));
async function passwords() {
  fireEvent.change(await screen.findByLabelText(/New vault password/), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText('Confirm vault password'), {
    target: { value: password },
  });
}
async function unlock() {
  click('Unlock vault');
  fireEvent.change(await screen.findByLabelText('Vault password'), { target: { value: password } });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlock vault' }));
  await screen.findByText('Lock vault', {}, { timeout: 5000 });
}

it('defers vault creation until recovery confirmation and saves only ciphertext', async () => {
  mount(<SnippetEditor />);
  fireEvent.click(screen.getByRole('switch'));
  fireEvent.click(screen.getByRole('checkbox'));
  click('Unlock vault');
  await passwords();
  fireEvent.click(screen.getByRole('button', { name: 'Create vault' }));
  const confirm = await screen.findByText('I saved my recovery key', {}, { timeout: 5000 });
  expect(writeVault).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  await screen.findByText('Lock vault');
  expect(writeVault).toHaveBeenCalledTimes(1);
  vi.mocked(writeSecret).mockResolvedValue(row);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: fields.title } });
  fireEvent.change(screen.getByLabelText('Code'), { target: { value: fields.code } });
  click('Save snippet');
  await waitFor(() => expect(writeSecret).toHaveBeenCalledTimes(1));
  const sent = vi.mocked(writeSecret).mock.calls[0]![0].data;
  expect(sent.editing).toBe(false);
  expect(JSON.stringify(sent)).not.toContain(fields.code);
  expect(JSON.stringify(sent)).not.toContain(fields.title);
  click('Lock vault');
  expect(screen.queryByDisplayValue(fields.code)).toBeNull();
}, 15000);

it('keeps the previous envelope active if password recovery is cancelled', async () => {
  const vault = await createVault(user.id, password, true);
  vi.mocked(readVault).mockResolvedValue({ envelope: vault.envelope, revision: 1 });
  mount(<VaultControls />);
  click('Unlock vault');
  fireEvent.click(await screen.findByText('Use recovery key'));
  fireEvent.change(screen.getByLabelText('Recovery key'), { target: { value: vault.recovery } });
  await passwords();
  fireEvent.click(screen.getByRole('button', { name: 'Change vault password' }));
  await screen.findByText('I saved my recovery key', {}, { timeout: 5000 });
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(writeVault).not.toHaveBeenCalled();
  await unlock();
  fireEvent(window, new Event('pagehide'));
  expect(screen.getByText('Unlock vault')).toBeTruthy();
}, 15000);

function Preview() {
  const { contents } = useVault();
  const [, setLibrary] = useLibraryState();
  return (
    <>
      <VaultControls />
      <button onClick={() => setLibrary((old) => ({ ...old, snippets: [{ ...row }] }))}>
        Replace
      </button>
      <output>{contents[row.id]?.title}</output>
    </>
  );
}
it('invalidates replaced rows immediately and ignores reads that finish after locking', async () => {
  const vault = await createVault(user.id, password, false);
  vi.mocked(readVault).mockResolvedValue({ envelope: vault.envelope, revision: 1 });
  const payload = await encryptSecret(vault.key, user.id, row.id, JSON.stringify(fields));
  const pending = Promise.withResolvers<typeof payload>();
  vi.mocked(readSecret).mockResolvedValueOnce(payload).mockReturnValueOnce(pending.promise);
  mount(<Preview />, [row]);
  await unlock();
  await screen.findByText(fields.title);
  click('Replace');
  expect(screen.queryByText(fields.title)).toBeNull();
  click('Lock vault');
  pending.resolve(payload);
  await screen.findByText('Unlock vault');
  expect(screen.queryByText(fields.title)).toBeNull();
}, 15000);

it('requires another reveal after a parent collapses the card', async () => {
  const vault = await createVault(user.id, password, false);
  vi.mocked(readVault).mockResolvedValue({ envelope: vault.envelope, revision: 1 });
  vi.mocked(readSecret).mockResolvedValue(
    await encryptSecret(vault.key, user.id, row.id, JSON.stringify(fields)),
  );
  function Card({ expanded }: { expanded: boolean }) {
    const { contents } = useVault();
    return (
      <SnippetCard
        snippet={{ ...row, ...contents[row.id] }}
        expanded={expanded}
        now={Date.now()}
        busy={false}
        onToggle={vi.fn()}
        onFavorite={vi.fn()}
      />
    );
  }
  function Controlled() {
    const [expanded, setExpanded] = useState(false);
    return (
      <>
        <VaultControls />
        <button onClick={() => setExpanded(!expanded)}>Toggle</button>
        <Card expanded={expanded} />
      </>
    );
  }
  mount(<Controlled />, [row]);
  await unlock();
  await screen.findByText(fields.title);
  click('Toggle');
  click('Reveal secret');
  expect(screen.getByText(fields.code)).toBeTruthy();
  click('Toggle');
  click('Toggle');
  expect(screen.queryByText(fields.code)).toBeNull();
}, 15000);

vi.mock('#/features/snippet-views/server/snippet-views.functions', () => ({
  recordSnippetView: vi.fn(),
}));
vi.mock('#/hooks/use-mobile', () => ({ useIsMobile: () => false }));

it('searches unlocked code locally and clears the query and decrypted title on lock', async () => {
  const vault = await createVault(user.id, password, false);
  vi.mocked(readVault).mockResolvedValue({ envelope: vault.envelope, revision: 1 });
  vi.mocked(readSecret).mockResolvedValue(
    await encryptSecret(vault.key, user.id, row.id, JSON.stringify(fields)),
  );
  mount(
    <TooltipProvider>
      <SidebarProvider>
        <Dashboard />
      </SidebarProvider>
    </TooltipProvider>,
    [row],
  );
  fireEvent.click(screen.getAllByText('Unlock vault')[0]!);
  fireEvent.change(await screen.findByLabelText('Vault password'), { target: { value: password } });
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlock vault' }));
  await screen.findByText(fields.title, {}, { timeout: 5000 });
  const search = screen.getByLabelText('Search snippets');
  Object.defineProperty(search.closest('main')!, 'scrollTo', { value: vi.fn() });
  fireEvent.change(search, { target: { value: fields.code } });
  expect(screen.getByText(fields.title)).toBeTruthy();
  click('Lock vault');
  expect(screen.queryByText(fields.title)).toBeNull();
  expect(screen.queryByDisplayValue(fields.code)).toBeNull();
}, 15000);

it('shows validation and write failures without unlocking the vault', async () => {
  mount(<VaultControls />);
  vi.mocked(writeVault).mockRejectedValue(new Error('Vault changed'));
  click('Unlock vault');
  await passwords();
  const submit = screen.getByRole('button', { name: 'Create vault' });
  fireEvent.change(screen.getByLabelText('Confirm vault password'), {
    target: { value: 'no match here' },
  });
  fireEvent.click(submit);
  expect(screen.getByRole('alert').textContent).toContain('Passwords must match');
  await passwords();
  fireEvent.click(screen.getByLabelText('Generate a recovery key'));
  fireEvent.click(submit);
  await screen.findByText(/Could not confirm/, {}, { timeout: 5000 });
  expect(screen.queryByText('Lock vault')).toBeNull();
}, 15000);

it('creates an ordinary collection from the editor without sending the draft', async () => {
  vi.mocked(createCollection).mockResolvedValue([
    {
      id: crypto.randomUUID(),
      title: 'Work',
      userId: user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);
  mount(<SnippetEditor />);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: fields.title } });
  click('New collection');
  fireEvent.change(await screen.findByLabelText('Collection name'), { target: { value: 'Work' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create collection' }));
  await waitFor(() => expect(createCollection).toHaveBeenCalledOnce());
  expect(JSON.stringify(vi.mocked(createCollection).mock.calls)).not.toContain(fields.title);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByDisplayValue(fields.title)).toBeTruthy();
});
