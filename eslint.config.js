import neostandard from 'neostandard'

export default [
  // Style rules are left to prettier (see prettier.config.js)
  ...neostandard({ noStyle: true }),
  {
    rules: {
      // Matches prettier printWidth; prettier can't wrap comments, strings or
      // single-specifier imports
      'max-len': [
        'error',
        {
          code: 100,
          ignoreUrls: true,
          ignoreStrings: true,
          ignoreTemplateLiterals: true,
          ignoreRegExpLiterals: true,
          ignorePattern: String.raw`^import\s.+\sfrom\s.+;?$`
        }
      ]
    }
  }
]
