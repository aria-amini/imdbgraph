import { createServerOnlyFn } from '@tanstack/react-start'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'

import { requireDatabaseUrl } from '@/env.server'

let pool: Pool | undefined

function getPool() {
	pool ??= new Pool({
		connectionString: requireDatabaseUrl(),
	})

	return pool
}

/** Creates a Drizzle database client backed by the application pool. */
export const createDb = createServerOnlyFn(() => {
	return drizzle({
		client: getPool(),
	})
})
