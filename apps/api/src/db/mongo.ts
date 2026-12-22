import mongoose from 'mongoose'
import { logger } from '../logger.ts'

export type DatabaseState = 'disconnected' | 'connected' | 'connecting' | 'disconnecting'

const READY_STATE: Record<number, DatabaseState> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
}

export interface ConnectOptions {
  /** Build indexes automatically. Enabled in development and test only. */
  readonly autoIndex: boolean
}

export function databaseState(): DatabaseState {
  return READY_STATE[mongoose.connection.readyState] ?? 'disconnected'
}

/**
 * Opens the MongoDB connection used for the whole process. Replica-set
 * deployments provide the transactions required by order and inventory writes.
 */
export async function connectDatabase(uri: string, options: ConnectOptions): Promise<void> {
  mongoose.set('strictQuery', true)
  mongoose.set('autoIndex', options.autoIndex)
  mongoose.set('bufferCommands', false)

  mongoose.connection.on('connected', () => {
    logger.info('database.connected', {
      database: mongoose.connection.name,
      host: mongoose.connection.host,
    })
  })

  mongoose.connection.on('disconnected', () => {
    logger.warn('database.disconnected')
  })

  mongoose.connection.on('reconnected', () => {
    logger.info('database.reconnected')
  })

  mongoose.connection.on('error', (error: unknown) => {
    logger.error('database.error', { error })
  })

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 10,
    minPoolSize: 1,
  })
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 0) {
    return
  }

  await mongoose.disconnect()
}

/** Cheap readiness probe that also detects a dropped connection. */
export async function pingDatabase(): Promise<boolean> {
  const database = mongoose.connection.db

  if (database === undefined) {
    return false
  }

  try {
    await database.admin().ping()

    return true
  } catch {
    return false
  }
}
