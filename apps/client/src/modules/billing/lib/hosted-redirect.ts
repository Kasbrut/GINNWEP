/** Full-page navigation to the provider's hosted page. */
export function redirectToHostedPage(url: string) {
	if (typeof window === 'undefined') {
		return
	}
	window.location.assign(url)
}
