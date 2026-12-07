import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import tseslint from 'typescript-eslint';

/* Token rule: colour values live only in src/styles/tokens.css. */
// esquery drops backslashes inside selector regexes, so no  or \( here.
const HEX = '#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])';
const FUNC = '(rgb|rgba|hsl|hsla)[(]';
const message = 'Hard-coded colour. Use a token from src/styles/tokens.css.';
const noColourLiterals = [HEX, FUNC].flatMap((pattern) => [
  { selector: `Literal[value=/${pattern}/]`, message },
  { selector: `TemplateElement[value.raw=/${pattern}/]`, message },
]);

export default [
  { ignores: ['dist/', '.astro/', 'node_modules/', 'scripts/cache/', 'scripts/out/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ['**/*.{js,mjs,ts,astro}'],
    languageOptions: {
      globals: {
        window: 'readonly', document: 'readonly', localStorage: 'readonly', history: 'readonly',
        navigator: 'readonly', console: 'readonly', process: 'readonly', fetch: 'readonly',
        setTimeout: 'readonly', URL: 'readonly', URLSearchParams: 'readonly', Response: 'readonly',
      },
    },
    rules: { 'no-undef': 'off' },
  },
  {
    files: ['src/**/*.{ts,astro}'],
    rules: { 'no-restricted-syntax': ['error', ...noColourLiterals] },
  },
  {
    files: ['scripts/sources/legacy-site.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
];
