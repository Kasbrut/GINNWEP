import { configureServerSdk } from '@repo/sdk/server-sdk'
import {
	createStartHandler,
	defaultStreamHandler,
	getRequest
} from '@tanstack/react-start/server'
import {
	createServerEntry,
	type ServerEntry
} from '@tanstack/react-start/server-entry'

// SDK calls made during SSR (loaders, guards) forward the incoming request's
// auth cookies through this AsyncLocalStorage-backed reader.
configureServerSdk({ getIncomingRequest: getRequest })

const fetch = createStartHandler(defaultStreamHandler)

export default createServerEntry({
	fetch
} satisfies ServerEntry)
