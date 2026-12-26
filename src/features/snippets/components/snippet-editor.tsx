import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';

import { Button } from '#/components/ui/button';

import type { EditorProps } from './snippet-form';

import { SnippetForm } from './snippet-form';

export function SnippetEditor(props: Readonly<EditorProps>) {
  return (
    <main className="dark min-h-dvh min-w-0 flex-1 bg-toolbar p-2 text-ink">
      <div className="min-h-[calc(100dvh-1rem)] rounded-2xl border border-divider bg-library p-4 md:p-8">
        <div className="mx-auto max-w-5xl">
          <Button asChild variant="ghost" className="mb-4 text-subtle">
            <Link to="/">
              <ArrowLeft />
              Library
            </Link>
          </Button>
          <h1 className="mb-6 text-2xl font-semibold">
            {props.snippet ? 'Edit snippet' : 'New snippet'}
          </h1>
          <SnippetForm {...props} />
        </div>
      </div>
    </main>
  );
}
