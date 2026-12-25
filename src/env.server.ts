import { ENV } from 'varlock/env'

export const serverEnv = ENV

/** Fails here because pg falls back to localhost when it gets no URL. */
export function requireDatabaseUrl(): string {
	if (!ENV.DATABASE_URL) {
		throw new Error(
			'DATABASE_URL is not set. Run `mise run bootstrap` to start the local database.',
		)
	}

	return ENV.DATABASE_URL
}
