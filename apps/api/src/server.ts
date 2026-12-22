import { createServer } from 'node:http'
import type { AppConfig } from './config/env.ts'
import { createApp } from './app.ts'
import { loadConfig } from './config/env.ts'
import { connectDatabase, disconnectDatabase } from './db/mongo.ts'
import { configureLogger, logger } from './logger.ts'

const SHUTDOWN_TIMEOUT_MS = 10_000

function readConfig(): AppConfig {
  try {
    return loadConfig()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    process.stderr.write(`${message}\n`)
    process.exit(1)
  }
}

const config = readConfig()

configureLogger(config.logLevel)

try {
  await connectDatabase(config.mongoUri, {
    autoIndex: config.environment !== 'production',
  })
} catch (error) {
  logger.error('database.connect.failed', { error })
  process.exit(1)
}

const server = createServer(createApp({ config }))

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    logger.error('api.listen.failed', {
      code: error.code,
      host: config.host,
      port: config.port,
      message: `Port ${config.port} is already in use.`,
    })
  } else {
    logger.error('api.listen.failed', {
      code: error.code,
      message: error.message,
    })
  }

  process.exit(1)
})

server.listen(config.port, config.host, () => {
  logger.info('api.started', {
    url: `http://${config.host}:${config.port}`,
    environment: config.environment,
    node: process.version,
  })
})

let shuttingDown = false

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) {
    return
  }

  shuttingDown = true
  logger.info('api.shutdown.started', { signal })

  const forceExit = setTimeout(() => {
    logger.error('api.shutdown.timedOut', {
      signal,
      timeoutMs: SHUTDOWN_TIMEOUT_MS,
    })
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)

  forceExit.unref()

  server.close((error) => {
    void (async () => {
      try {
        await disconnectDatabase()
      } catch (disconnectError) {
        logger.error('database.disconnect.failed', { error: disconnectError })
        process.exit(1)
      }

      clearTimeout(forceExit)

      if (error) {
        logger.error('api.shutdown.failed', { signal, message: error.message })
        process.exit(1)
      }

      logger.info('api.shutdown.completed', { signal })
      process.exit(0)
    })()
  })

  server.closeIdleConnections()
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    shutdown(signal)
  })
}
