import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'

let replSet: MongoMemoryReplSet | undefined

/**
 * Integration tests need a replica set for transactions. Set MONGODB_URI_TEST
 * to a dedicated database on the development cluster; otherwise MONGODB_URI is
 * reused with a `_test` suffix. A downloaded in-memory server is the last
 * resort for machines that allow it.
 */
function testUri(): string | undefined {
  const explicit = process.env.MONGODB_URI_TEST

  if (explicit !== undefined && explicit.length > 0) {
    return explicit
  }

  const base = process.env.MONGODB_URI

  if (base === undefined || base.length === 0) {
    return undefined
  }

  try {
    const url = new URL(base)
    const database = url.pathname.replace(/^\//, '') || 'swarika'
    url.pathname = `/${database}_test`
    url.searchParams.set('retryWrites', 'true')

    return url.toString()
  } catch {
    return base
  }
}

export async function startTestDatabase(): Promise<void> {
  const uri = testUri()

  if (uri !== undefined) {
    await mongoose.connect(uri, { autoIndex: true, serverSelectionTimeoutMS: 30_000 })
    return
  }

  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  })

  await mongoose.connect(replSet.getUri(), {
    autoIndex: true,
    serverSelectionTimeoutMS: 30_000,
  })
}

export async function stopTestDatabase(): Promise<void> {
  await mongoose.disconnect()

  if (replSet !== undefined) {
    await replSet.stop()
    replSet = undefined
  }
}

export async function clearTestDatabase(): Promise<void> {
  const collections = await mongoose.connection.db?.collections()

  if (collections === undefined) {
    return
  }

  await Promise.all(collections.map((collection) => collection.deleteMany({})))
}
