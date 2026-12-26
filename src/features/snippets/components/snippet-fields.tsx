import { FolderPlus } from 'lucide-react';

import type { Library } from '#/features/dashboard/types';

import { Button } from '#/components/ui/button';
import { defineFormConfig } from '#/lib/form/define-form-config';

import type { SnippetValues } from '../schemas/snippet.schema';

import { FilesField } from '../files/files-field';
import { CodeField } from './code-field';

const languageOptions = [
  'Plaintext',
  'TypeScript',
  'JavaScript',
  'TSX',
  'JSX',
  'Python',
  'SQL',
  'Bash',
  'HTML',
  'CSS',
  'JSON',
  'Markdown',
  'YAML',
  'Diff',
].map((label) => ({ label, value: label.toLowerCase() }));

interface SnippetFieldOptions {
  secure: boolean;
  multiple: boolean;
  path: string | undefined;
  onPending: (pending: boolean) => void;
  collections: Library['collections'];
  language: SnippetValues['language'];
  onCreateCollection: () => void;
}

export function contentFields({
  onPending,
  path,
  secure,
  multiple,
  language,
}: Readonly<Omit<SnippetFieldOptions, 'collections' | 'onCreateCollection'>>) {
  return defineFormConfig<SnippetValues>()({
    details: {
      type: 'group',
      className: 'md:grid md:grid-cols-[2fr_1fr]',
      items: {
        title: { type: 'text', label: 'Title', placeholder: 'e.g. useDebounce', maxLength: 200 },
        language: {
          type: 'select',
          label: multiple ? 'Fallback language' : 'Language',
          controlClassName: 'w-full',
          options: languageOptions,
        },
      },
    },
    description: {
      type: 'text',
      label: 'Description',
      placeholder: 'What does this snippet do?',
      maxLength: 1000,
    },
    files: {
      type: 'custom-field',
      render: () => (
        <FilesField secure={secure} initialPath={path} onPending={onPending} language={language} />
      ),
    },
    code: {
      type: 'custom-field',
      render: () => (multiple ? null : <CodeField language={language} />),
    },
  });
}
export function snippetFields({
  collections,
  onCreateCollection,
  ...options
}: Readonly<SnippetFieldOptions>) {
  return defineFormConfig<SnippetValues>()({
    ...contentFields(options),
    organization: {
      type: 'group',
      className: 'sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end',
      gap: 3,
      items: {
        collectionIds: {
          type: 'combobox-multiple',
          label: 'Collections',
          placeholder: 'Choose collections…',
          options: collections.map((c) => ({ value: c.id, label: c.title })),
        },

        createCollection: {
          type: 'custom',
          render: () => (
            <Button type="button" className="w-full" variant="outline" onClick={onCreateCollection}>
              <FolderPlus />
              New collection
            </Button>
          ),
        },
      },
    },
  });
}
