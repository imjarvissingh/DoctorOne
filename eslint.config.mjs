import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/dist-android/**', '**/.next/**', '**/.expo/**', '**/next-env.d.ts'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_' }],
      // Misreads values that are only used by parameter decorators.
      'no-useless-assignment': 'off',
      // Nest injects by class, so type-only rules would break it.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
  {
    files: ['**/jest.config.js'],
    languageOptions: { sourceType: 'commonjs' },
  },
);
