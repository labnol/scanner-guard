import node from '@labnol/js-config/eslint/node';

// The preset already ignores every node_modules folder
export default [
  // Claude Code's agent worktrees: whole copies of the repo
  { ignores: ['.claude/**'] },
  ...node,
  { files: ['**/*.js'], rules: { 'import-x/no-default-export': 'error' } },
  // Tool configs must default-export
  { files: ['*.config.js'], rules: { 'import-x/no-default-export': 'off' } },
  // Command-line tools report their results to stdout.
  { files: ['scripts/*.js'], rules: { 'no-console': 'off' } },
];
