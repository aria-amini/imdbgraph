import {
	createStartHandler,
	defaultStreamHandler,
} from '@tanstack/react-start/server'
import { createServerEntry } from '@tanstack/react-start/server-entry'

const handleRequest = createStartHandler(defaultStreamHandler)

// Works around https://github.com/TanStack/router/issues/8521. When a visitor
// leaves before their response is ready, Start logs `Error: aborted`
// (ECONNRESET) as an unhandled 500, which buries real errors in the deploy
// logs. Only that disconnect is dropped here. Every other error is rethrown, so
// Start still logs it and answers as usual. Delete this file, and Start goes
// back to its built-in entry, once the issue is fixed.
export default createServerEntry({
	async fetch(request, options) {
		try {
			return await handleRequest(request, options)
		} catch (error) {
			// Start throws the abort reason itself, so an error that merely happens
			// around a disconnect is not a match.
			if (request.signal.aborted && error === request.signal.reason)
				return new Response(null, { status: 499 })

			throw error
		}
	},
})
