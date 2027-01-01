import {
	bucket,
	defineRailway,
	github,
	postgres,
	preserve,
	project,
	service,
} from 'railway/iac'

// Railway never reads this file during a deploy. Run `railway config plan` and
// `railway config apply` to change production; PR environments copy production.
//
// This file owns every variable on its services, so an undeclared variable is
// deleted on apply. preserve() keeps the value already set in Railway.
export default defineRailway(() => {
	const source = github('aria-amini/imdbgraph', {
		branch: 'main',
		checkSuites: false,
	})

	const build = {
		buildCommand: 'vp build',
		buildEnvironment: 'V3',
		builder: 'RAILPACK',
	} as const

	const limitOverride = { containers: { cpu: 2, memoryBytes: 4_000_000_000 } }

	const db = postgres('Postgres', {
		region: 'us-west2',
		volume: {
			alerts: { usage: { '100': {}, '80': {}, '95': {} } },
			allowOnlineResize: true,
			region: 'us-west2',
			sizeMB: 5000,
		},
	})

	db.deploy = { multiRegionConfig: { 'us-west2': { numReplicas: 1 } } }
	db.networking = {
		privateNetworkEndpoint: 'postgres',
		tcpProxies: { '5432': {} },
	}

	const images = bucket('s3', { region: 'sjc' })

	const web = service('imdbgraph', {
		source,
		build,
		// `pnpm run` and `pnpm start` print each command to stderr, which Railway
		// shows as an error, so these call varlock directly.
		preDeploy:
			'pnpm exec varlock run -- tsx scripts/migrate.ts && pnpm exec varlock run -- tsx scripts/populate-db.ts --if-empty',
		start: 'pnpm exec varlock run -- node .output/server/index.mjs',
		healthcheck: '/',
		healthcheckTimeout: 300,
		replicas: { 'us-west2': 1 },
		deploy: {
			limitOverride,
			restartPolicyType: 'ALWAYS',
			runtime: 'V2',
			sleepApplication: true,
		},
		domains: ['www.imdbgraph.org'],
		env: {
			AWS_ACCESS_KEY_ID: preserve(),
			AWS_DEFAULT_REGION: preserve(),
			AWS_ENDPOINT_URL: preserve(),
			AWS_S3_BUCKET_NAME: preserve(),
			AWS_SECRET_ACCESS_KEY: preserve(),
			DATABASE_URL: preserve(),
			VITE_PUBLIC_POSTHOG_KEY: preserve(),
		},
	})

	const cron = service('daily-database-updater', {
		source,
		build,
		preDeploy: 'vp run db:migrate',
		start: 'vp run db:populate',
		replicas: { 'us-west2': 1 },
		deploy: {
			cronSchedule: '0 0 * * *',
			limitOverride,
			restartPolicyType: 'NEVER',
			runtime: 'V2',
		},
		networking: { privateNetworkEndpoint: 'airy-contentment' },
		env: {
			AWS_ACCESS_KEY_ID: preserve(),
			AWS_ENDPOINT_URL: preserve(),
			AWS_S3_BUCKET_NAME: preserve(),
			AWS_SECRET_ACCESS_KEY: preserve(),
			DATABASE_URL: preserve(),
			VITE_PUBLIC_POSTHOG_KEY: preserve(),
		},
	})

	return project('imdbgraph', {
		variables: { managed: true },
		resources: [web, cron, db, images],
	})
})
