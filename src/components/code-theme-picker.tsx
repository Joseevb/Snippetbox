import { Palette } from 'lucide-react';

import { codeThemes } from '#/lib/code-themes';

import { useCodeTheme } from './providers/code-theme';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export function CodeThemePicker() {
  const { theme, choose } = useCodeTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Code theme"
          title={'Code theme · ' + codeThemes[theme].label}
        >
          <Palette />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="dark bg-library text-ink">
        <DropdownMenuRadioGroup value={theme} onValueChange={choose}>
          {Object.entries(codeThemes).map(([id, { label }]) => (
            <DropdownMenuRadioItem key={id} value={id}>
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
