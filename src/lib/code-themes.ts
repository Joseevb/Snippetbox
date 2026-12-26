export const codeThemes = {
  'github-dark': {
    label: 'GitHub Dark',
    background: 'var(--color-editor)',
    load: () => import('shiki/themes/github-dark.mjs'),
  },
  'catppuccin-mocha': {
    label: 'Catppuccin Mocha',
    background: '#1e1e2e',
    load: () => import('shiki/themes/catppuccin-mocha.mjs'),
  },
  'catppuccin-macchiato': {
    label: 'Catppuccin Macchiato',
    background: '#24273a',
    load: () => import('shiki/themes/catppuccin-macchiato.mjs'),
  },
  'catppuccin-frappe': {
    label: 'Catppuccin Frappé',
    background: '#303446',
    load: () => import('shiki/themes/catppuccin-frappe.mjs'),
  },
  dracula: {
    label: 'Dracula',
    background: '#282a36',
    load: () => import('shiki/themes/dracula.mjs'),
  },
  nord: { label: 'Nord', background: '#2e3440', load: () => import('shiki/themes/nord.mjs') },
};
export type CodeTheme = keyof typeof codeThemes;
export function isCodeTheme(value: string | null): value is CodeTheme {
  return value !== null && Object.hasOwn(codeThemes, value);
}
