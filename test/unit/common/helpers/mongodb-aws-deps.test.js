import { createRequire } from 'node:module'
import { describe, expect, test } from 'vitest'

const require = createRequire(import.meta.url)

// CDP connects to MongoDB with MONGODB-AWS auth, which the mongodb driver (v7+) can only
// do if it can load the optional peer dependency @aws-sdk/credential-providers.
// Local and CI MongoDB run without auth, so nothing else exercises this until deployment.
describe('mongodb AWS auth dependencies', () => {
  test('driver can load @aws-sdk/credential-providers for MONGODB-AWS auth', () => {
    const { getAwsCredentialProvider } = require('mongodb/lib/deps.js')

    const provider = getAwsCredentialProvider()

    expect(provider.kModuleError).toBeUndefined()
  })
})
