import { cn } from 'cn';
import { useRef } from 'react';

import { useCodeTheme } from '#/components/providers/code-theme';
import { CodeBlock, CodeBlockContent } from '#/components/ui/code-block';
import { Textarea } from '#/components/ui/textarea';
import { useHighlightedCode } from '#/hooks/use-highlighted-code';
import { codeThemes } from '#/lib/code-themes';
import { keyedItems } from '#/lib/keyed-items';

interface EditorProps {
  id: string;
  language: string;
  code: string;
  embedded?: boolean;
  invalid?: boolean;
  onChange: (text: string) => void;
  onBlur: () => void;
}
export function CodeEditor({
  id,
  language,
  code,
  embedded = false,
  invalid,
  onChange,
  onBlur,
}: Readonly<EditorProps>) {
  const { theme } = useCodeTheme();
  const lines = useHighlightedCode(code, language.toLowerCase());
  const preview = useRef<HTMLPreElement>(null);
  return (
    <CodeBlock
      style={{ backgroundColor: codeThemes[theme].background }}
      className={
        embedded
          ? 'min-h-0 flex-1 rounded-none border-0'
          : 'border-divider focus-within:ring-1 focus-within:ring-mint'
      }
    >
      <CodeBlockContent
        ref={preview}
        aria-hidden
        tabIndex={-1}
        className="pointer-events-none absolute inset-0 overflow-hidden p-4 font-mono text-sm leading-6 text-ink"
      >
        {keyedItems(code.split('\n'), (line) => line).map(({ key }, i) => (
          <span className="block h-6" key={key}>
            {lines[i]}
          </span>
        ))}
      </CodeBlockContent>
      <Textarea
        id={id}
        name={id}
        value={code}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder="Paste or type your code…"
        wrap="off"
        onScroll={({ currentTarget }) =>
          preview.current?.scrollTo(currentTarget.scrollLeft, currentTarget.scrollTop)
        }
        className={cn(
          embedded ? 'h-full min-h-0 resize-none' : 'h-[42vh] min-h-60 resize-y',
          'relative block field-sizing-fixed rounded-none border-0 bg-transparent p-4 font-mono text-sm leading-6 text-transparent caret-ink shadow-none selection:bg-skyline/35 selection:text-transparent placeholder:text-dim focus-visible:ring-0 dark:bg-transparent',
        )}
      />
    </CodeBlock>
  );
}
