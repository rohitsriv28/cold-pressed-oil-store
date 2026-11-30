export type Environment = 'development' | 'test' | 'production'

export interface AppConfig {
  readonly environment: Environment
  readonly host: string
  readonly port: number
}

function readEnvironment(value: string | undefined): Environment {
  if (value === 'production' || value === 'test') {
    return value
  }

  if (value === undefined || value === '' || value === 'development') {
    return 'development'
  }

  throw new Error(
    `NODE_ENV must be one of "development", "test" or "production"; received "${value}".`,
  )
}

function readPort(value: string | undefined): number {
  if (value === undefined || value === '') {
    return 4000
  }

  const port = Number(value)

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(
      `PORT must be a whole number between 1 and 65535; received "${value}".`,
    )
  }

  return port
}

function readHost(value: string | undefined): string {
  return value === undefined || value === '' ? '127.0.0.1' : value
}

/**
 * Reads and validates the environment once at startup. Secrets, database URLs
 * and third-party keys are added here in P1-06.
 */
export const config: AppConfig = {
  environment: readEnvironment(process.env.NODE_ENV),
  host: readHost(process.env.HOST),
  port: readPort(process.env.PORT),
}
