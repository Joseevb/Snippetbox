import type { Ref } from 'react';

import { Search } from 'lucide-react';

import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group';
import { Kbd } from '#/components/ui/kbd';

export function SnippetSearch({
  ref,
  value,
  onChange,
}: Readonly<{ ref: Ref<HTMLInputElement>; value: string; onChange: (value: string) => void }>) {
  return (
    <InputGroup className="mx-auto h-11 max-w-xl rounded-full border-[#505068] px-4 shadow-lg shadow-black/20 backdrop-blur-xl [--ring:var(--color-mint)] dark:bg-selected/95">
      <InputGroupAddon className="pl-0 text-subtle">
        <Search className="size-3.5" />
      </InputGroupAddon>
      <InputGroupInput
        ref={ref}
        type="search"
        autoComplete="off"
        spellCheck={false}
        aria-label="Search snippets"
        className="text-sm placeholder:text-subtle"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search snippets..."
      />
      <InputGroupAddon align="inline-end" className="pr-0">
        <Kbd className="rounded-full! bg-[#45455b] px-2 text-ink">⌘ P</Kbd>
      </InputGroupAddon>
    </InputGroup>
  );
}
