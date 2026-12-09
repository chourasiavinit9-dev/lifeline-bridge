// ESLint flat config: Next.js + type-aware TypeScript + SonarJS, with the repo's size and complexity limits.
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypeScript from 'eslint-config-next/typescript'
import prettierConfig from 'eslint-config-prettier'
import sonarjs from 'eslint-plugin-sonarjs'
import tseslint from 'typescript-eslint'

const sizeAndComplexityLimits = {
  'max-lines': ['error', { max: 300, skipBlankLines: false, skipComments: false }],
  'max-lines-per-function': [
    'error',
    { max: 25, skipBlankLines: true, skipComments: true, IIFEs: true },
  ],
  complexity: ['error', 10],
  'max-depth': ['error', 3],
  'max-params': ['error', 4],
  'max-nested-callbacks': ['error', 3],
}

const correctnessRules = {
  'no-console': 'error',
  'no-nested-ternary': 'error',
  'no-duplicate-imports': 'error',
  'no-warning-comments': ['error', { terms: ['todo', 'fixme', 'hack', 'xxx'] }],
  eqeqeq: ['error', 'always'],
  'prefer-const': 'error',
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/consistent-type-imports': 'error',
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  '@typescript-eslint/no-magic-numbers': [
    'error',
    {
      ignore: [-1, 0, 1, 2],
      ignoreArrayIndexes: true,
      ignoreDefaultValues: true,
      ignoreEnums: true,
      ignoreNumericLiteralTypes: true,
      ignoreReadonlyClassProperties: true,
      ignoreTypeIndexes: true,
    },
  ],
}

/** Which folders a layer must never import from (see the layer rules in CODE_QUALITY.md). */
const layerRule = (files, forbidden, reason) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      { patterns: [{ group: forbidden.map((folder) => `@/${folder}/*`), message: reason }] },
    ],
  },
})

const layerRules = [
  layerRule(
    ['src/lib/domain/**'],
    ['lib/server', 'lib/client', 'components', 'hooks'],
    'Domain code is pure: it imports no server, browser or UI code.',
  ),
  layerRule(
    ['src/components/**', 'src/hooks/**', 'src/lib/client/**'],
    ['lib/server'],
    'Browser code reaches the server only through the API routes.',
  ),
  layerRule(
    ['src/lib/server/**', 'src/app/api/**'],
    ['components', 'hooks', 'lib/client'],
    'Server code imports no browser or UI code.',
  ),
]

export default tseslint.config(
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
    ],
  },
  ...nextVitals,
  ...nextTypeScript,
  sonarjs.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: { ...sizeAndComplexityLimits, ...correctnessRules },
  },
  {
    files: ['**/*.mjs', '**/*.mts', '**/*.config.ts'],
    extends: [tseslint.configs.disableTypeChecked],
    rules: { '@typescript-eslint/no-magic-numbers': 'off', 'no-console': 'off' },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      'max-lines-per-function': 'off',
      'max-nested-callbacks': 'off',
      '@typescript-eslint/no-magic-numbers': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      'sonarjs/no-hardcoded-ip': 'off',
      'sonarjs/no-clear-text-protocols': 'off',
    },
  },
  {
    files: ['public/sw.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: {
      globals: {
        self: 'readonly',
        caches: 'readonly',
        fetch: 'readonly',
        Response: 'readonly',
        URL: 'readonly',
      },
    },
  },
  ...layerRules,
  prettierConfig,
)
