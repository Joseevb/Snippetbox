vim.lsp.config('oxlint', {
  cmd = { 'vp', 'lint', '--lsp' },
})

vim.lsp.config('oxfmt', {
  cmd = { 'vp', 'fmt', '--lsp' },
})

vim.lsp.config('tsrs', {
  init_options = {
    userPreferences = {
      importModuleSpecifierPreference = 'non-relative',
      importModuleSpecifierEnding = 'minimal',
    },
  },
})
