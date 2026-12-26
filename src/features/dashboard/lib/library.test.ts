import { expect, it } from 'vite-plus/test';

import { emptyLibrary } from './browser-library';
import { libraryView, recentActivity, searchSnippets } from './library';
import { addCollection, addSnippet, removeSnippet } from './library-changes';
import { updatedLabel } from './updated-label';

const now = Date.UTC(2026, 11, 26);
const snippets = ['useDebounce', 'dockerCleanup'].map((title, i) => ({
  id: title,
  title,
  userId: 'guest',
  secret: false,
  files: [],
  language: 'TypeScript',
  code: i ? 'docker' : 'clearTimeout',
  description: null,
  favorite: false,
  createdAt: new Date(now),
  updatedAt: new Date(now - i),
}));

it('matches code regardless of capitalization and surrounding whitespace', () => {
  expect(searchSnippets(snippets, '  CLEARTIMEOUT ').map((s) => s.title)).toEqual(['useDebounce']);
});
it('keeps history order, skips missing records and counts before filtering', () => {
  const view = libraryView(
    snippets,
    ['dockerCleanup', 'missing', 'useDebounce'],
    'recent',
    'docker',
  );
  expect(view.counts.recent).toBe(2);
  expect(view.results.map((s) => s.id)).toEqual(['dockerCleanup']);
  expect(
    libraryView(snippets, ['dockerCleanup', 'useDebounce'], 'recent', '').results.map((s) => s.id),
  ).toEqual(['dockerCleanup', 'useDebounce']);
});
it('limits collection search to member snippets', () => {
  const view = libraryView(snippets, [], 'react', 'typescript', {
    title: 'React',
    ids: ['useDebounce'],
  });
  expect(view.results.map((s) => s.id)).toEqual(['useDebounce']);
});
it('sorts activity without reordering the library', () => {
  const reversed = snippets.toReversed();
  expect(recentActivity(reversed, 2)).toEqual(snippets.slice(0, 2));
  expect(reversed).toEqual(snippets.toReversed());
});
it('formats elapsed time across day boundaries', () => {
  expect(updatedLabel(now, new Date(now - 86400000))).toBe('yesterday');
  expect(updatedLabel(now, new Date(now - 7200000))).toBe('2 hours ago');
});
it('adds memberships in either direction and removes links and history on deletion', () => {
  const initial = { ...emptyLibrary(now), snippets };
  const folder = addCollection(initial, { id: 'work', title: 'Work' }, ['useDebounce']);
  const item = { ...snippets[0]!, id: 'new' };
  const saved = addSnippet(folder, item, ['work', 'React']);
  expect(saved.memberships.filter((m) => m.collectionId === 'work')).toHaveLength(2);
  const deleted = removeSnippet({ ...saved, recent: ['new'] }, 'new');
  expect(deleted.memberships).toEqual(folder.memberships);
  expect(deleted.snippets).toEqual(initial.snippets);
  expect(deleted.recent).toEqual([]);
});

it('replaces an edited snippet and its memberships without losing history or duplicating it', () => {
  const original = snippets[0]!;
  const state = addSnippet({ ...emptyLibrary(now), recent: [original.id] }, original, ['old']);
  const edited = {
    ...original,
    title: 'Form',
    files: [{ path: 'input.tsx', content: 'export {}' }],
    code: '',
  };
  const saved = addSnippet(state, edited, ['new', 'new']);
  expect(saved.snippets).toEqual([edited]);
  expect(saved.memberships).toEqual([{ snippetId: original.id, collectionId: 'new' }]);
  expect(saved.recent).toEqual([original.id]);
});
