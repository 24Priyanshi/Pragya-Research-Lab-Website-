/* Token rules: every visual value comes from src/styles/tokens.css (which is exempt). */
export default {
  plugins: ['stylelint-declaration-strict-value'],
  ignoreFiles: ['src/styles/tokens.css', 'dist/**'],
  overrides: [
    { files: ['**/*.astro'], customSyntax: 'postcss-html' },
    // @font-face blocks define the family names the tokens refer to.
    { files: ['src/styles/fonts.css'], rules: { 'scale-unlimited/declaration-strict-value': null } },
  ],
  rules: {
    'color-no-hex': true,
    'color-named': 'never',
    'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla'],
    // Sizes and durations must come from tokens: no raw units on these properties.
    'declaration-property-unit-disallowed-list': {
      'font-size': ['px', 'rem', 'em', 'pt'],
      '/^(transition|animation)/': ['ms', 's'],
    },
    'scale-unlimited/declaration-strict-value': [
      [
        '/color$/', 'background', 'fill', 'stroke', 'box-shadow', 'font-family', 'font-size',
        'border-radius', 'transition-duration', 'transition-timing-function',
      ],
      {
        ignoreValues: ['inherit', 'initial', 'unset', 'transparent', 'currentColor', 'none', '0'],
        expandShorthand: false,
      },
    ],
  },
};
