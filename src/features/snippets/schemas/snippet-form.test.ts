import { expect, it } from 'vite-plus/test';

import { keyedItems } from '#/lib/keyed-items';

import { snippetFormSchema } from './snippet.schema';

const draft = {
  title: '  Example  ',
  description: '  Details ',
  language: 'typescript',
  files: [],
  code: '  const x = 1;\n',
  collectionIds: ['work', 'examples'],
};

it('normalizes metadata while preserving indentation and collection selection', () => {
  expect(snippetFormSchema.parse(draft)).toEqual({
    ...draft,
    title: 'Example',
    description: 'Details',
  });
});
it('rejects empty code and blank titles', () => {
  expect(snippetFormSchema.safeParse({ ...draft, title: '   ' }).success).toBe(false);
  expect(snippetFormSchema.safeParse({ ...draft, code: '' }).success).toBe(false);
});
it('keeps duplicate line keys distinct and stable when a different line is inserted', () => {
  const keys = (lines: Array<string>) =>
    keyedItems(lines, (line) => line).map((entry) => entry.key);
  const lines = ['', 'code', '', 'code'];
  expect(new Set(keys(lines)).size).toBe(lines.length);
  expect(keys(['new', ...lines]).slice(1)).toEqual(keys(lines));
});
