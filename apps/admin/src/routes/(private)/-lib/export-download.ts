import type {
	AdminExportUsersResponse,
	BackofficeAuthExportAdminsResponse
} from '@repo/sdk/gen'

// The export-create endpoints answer in two shapes:
// - 200 + the file itself (Blob) when it runs inline (mode sync, or auto under threshold)
// - 202 + JSON job when the export is queued (large request, or auto over threshold)
export function downloadExportResult(
	result: AdminExportUsersResponse | BackofficeAuthExportAdminsResponse,
	fileName: string
) {
	if (result instanceof Blob) {
		startBlobDownload(result, fileName)
		return 'downloaded'
	}

	return 'queued'
}

export function startDownload(downloadUrl: string, fileName = '') {
	const link = document.createElement('a')
	link.href = downloadUrl
	link.download = fileName
	document.body.append(link)
	link.click()
	link.remove()
}

function startBlobDownload(blob: Blob, fileName: string) {
	const url = URL.createObjectURL(blob)
	startDownload(url, fileName)
	window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
