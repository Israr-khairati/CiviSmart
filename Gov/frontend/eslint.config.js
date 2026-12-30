import js from '@eslint/js';
import globals from 'globals';
import hooks from 'eslint-plugin-react-hooks';
import a11y from 'eslint-plugin-jsx-a11y';

export default [
  { ignores: ['build/'] },
  js.configs.recommended,
  a11y.flatConfigs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.vitest },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Components used only in JSX look unused without the React plugin
      'no-unused-vars': ['error', { varsIgnorePattern: '^([A-Z]|_)', argsIgnorePattern: '^([A-Z]|_)', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      // role="list" keeps list semantics in Safari when bullets are hidden
      'jsx-a11y/no-redundant-roles': 'off',
    },
  },
  { files: ['*.config.js'], languageOptions: { globals: globals.node } },
];
