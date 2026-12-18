import { globalIgnores } from 'eslint/config'
import { neostandard, resolveIgnoresFromGitignore } from 'neostandard'
import vitest from '@vitest/eslint-plugin'

export default [
  globalIgnores(resolveIgnoresFromGitignore()),
  ...neostandard(),
  {
    files: ['**/*.test.{js,mjs,cjs}', '**/*.spec.{js,mjs,cjs}'],
    plugins: { vitest },
    rules: {
      'vitest/consistent-test-it': [
        'error',
        { fn: 'test', withinDescribe: 'test' }
      ]
    }
  }
]
