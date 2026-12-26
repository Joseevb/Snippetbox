import { CodeThemePicker } from '#/components/code-theme-picker';
import { useCodeTheme } from '#/components/providers/code-theme';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockLine,
} from '#/components/ui/code-block';
import { useHighlightedCode } from '#/hooks/use-highlighted-code';
import { codeThemes } from '#/lib/code-themes';
import { keyedItems } from '#/lib/keyed-items';

export function CodePreview({
  code,
  language,
  expanded = false,
}: Readonly<{ code: string; language: string; expanded?: boolean }>) {
  const { theme } = useCodeTheme();
  const lines = useHighlightedCode(code, language.toLowerCase());
  return (
    <CodeBlock
      size="sm"
      style={{ backgroundColor: codeThemes[theme].background }}
      className={
        expanded ? 'min-h-0 flex-1 rounded-none border-0 text-ink' : 'border-0 py-2 text-ink'
      }
    >
      {!expanded && (
        <CodeBlockActions>
          <CodeThemePicker />
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      )}
      <CodeBlockContent
        className={
          expanded ? 'flex-1 px-4! py-3! leading-5' : 'max-h-20 px-2! py-0! leading-5 lg:max-h-40'
        }
      >
        {keyedItems(code.replace(/\n$/, '').split('\n'), (text) => text).map(({ key }, i) => (
          <CodeBlockLine key={key}>{lines[i]}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  );
}
