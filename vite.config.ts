import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackConfig } from '@tanstack/oxlint-config';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact, { reactCompilerPreset } from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig, lazyPlugins } from 'vite-plus';

const config = defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx,ts,tsx,mjs,cjs,mts,cts}'],
      exclude: ['**/*.{spec,test}.*', '**/*.d.ts', 'src/routeTree.gen.ts'],
      reporter: ['lcovonly'],
    },
  },
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    ignorePatterns: ['src/components/ui', 'src/routeTree.gen.ts', '.agents/skills'],
    singleQuote: true,
    jsdoc: true,
    sortPackageJson: {
      sortScripts: true,
    },
    sortTailwindcss: {
      stylesheet: 'src/styles.css',
      functions: ['clsx', 'cn'],
      preserveWhitespace: true,
    },
    sortImports: {
      groups: [
        'type-import',
        ['value-builtin', 'value-external'],
        'type-internal',
        'value-internal',
        ['type-parent', 'type-sibling', 'type-index'],
        ['value-parent', 'value-sibling', 'value-index'],
        'unknown',
      ],
    },
  },

  lint: {
    extends: [tanstackConfig],

    env: tanstackConfig.env,
    ignorePatterns: [...tanstackConfig.ignorePatterns, 'src/components/ui'],

    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
      {
        name: 'drizzle',
        specifier: 'eslint-plugin-drizzle',
      },
      {
        name: '@tanstack/start',
        specifier: '@tanstack/eslint-plugin-start',
      },
      {
        name: '@tanstack/router',
        specifier: '@tanstack/eslint-plugin-router',
      },
      {
        name: '@tanstack/query',
        specifier: '@tanstack/eslint-plugin-query',
      },
    ],

    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',

      // Drizzle
      'drizzle/enforce-delete-with-where': 'error',
      'drizzle/enforce-update-with-where': 'error',

      // TanStack Start
      // "@tanstack/start/no-client-code-in-server-component": "error",
      // '@tanstack/start/no-async-client-component': 'error',

      // TanStack Router
      '@tanstack/router/create-route-property-order': 'error',

      // TanStack Query
      '@tanstack/query/exhaustive-deps': 'error',
      '@tanstack/query/no-rest-destructuring': 'error',
      '@tanstack/query/stable-query-client': 'error',
      '@tanstack/query/no-unstable-deps': 'error',
      '@tanstack/query/infinite-query-property-order': 'error',
      '@tanstack/query/mutation-property-order': 'error',
      '@tanstack/query/prefer-query-options': 'error',
    },

    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  resolve: { tsconfigPaths: true },
  plugins: lazyPlugins(() => [
    devtools(),
    nitro({ rollupConfig: { external: [/^@sentry\//] } }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
  ]),
});

export default config;
