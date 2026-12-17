import { useEffect, useState } from 'react'
import { isPasskeySupported } from '../lib/webauthn'

/** Resolves after mount so SSR and first client render agree; null = unknown. */
export function usePasskeySupport() {
	const [supported, setSupported] = useState<boolean | null>(null)

	useEffect(() => {
		setSupported(isPasskeySupported())
	}, [])

	return supported
}
