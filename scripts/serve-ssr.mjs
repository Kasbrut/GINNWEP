import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve } from 'srvx'
import { serveStatic } from 'srvx/static'

const app = process.env.APP
if (!app) {
	throw new Error('APP env var is required (admin | client)')
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const appDir = join(repoRoot, 'apps', app)
const { default: handler } = await import(
	join(appDir, 'dist', 'server', 'server.js')
)

serve({
	fetch: handler.fetch,
	middleware: [serveStatic({ dir: join(appDir, 'dist', 'client') })],
	port: Number(process.env.PORT) || 3000,
	hostname: process.env.HOST || '0.0.0.0'
})
