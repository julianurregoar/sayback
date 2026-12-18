import { defineConfig, globalIgnores } from 'eslint/config'
import js from '@eslint/js'
import ts from 'typescript-eslint'
import next from 'eslint-config-next/core-web-vitals'
import prettier from 'eslint-config-prettier/flat'
import globals from 'globals'

export default defineConfig(
  globalIgnores([
    '**/generated/**',
    '**/.next/**',
    '**/dist/**',
    '**/coverage/**',
    '.vercel/**',
    'test-results/**',
    'playwright-report/**',
    '**/next-env.d.ts',
  ]),
  js.configs.recommended,
  { files: ['**/*.{js,mjs,ts,tsx}'], languageOptions: { globals: globals.node } },
  { files: ['**/*.{ts,tsx}'], extends: [ts.configs.recommended] },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [next],
    settings: { next: { rootDir: 'apps/web' } },
  },
  prettier,
)
