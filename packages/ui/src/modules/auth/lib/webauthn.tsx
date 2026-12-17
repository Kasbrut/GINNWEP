import type {
	AttestationFormat,
	AuthenticatorTransportFuture,
	PublicKeyCredentialCreationOptionsJSON,
	PublicKeyCredentialDescriptorJSON,
	PublicKeyCredentialRequestOptionsJSON
} from '@simplewebauthn/browser'
import {
	browserSupportsWebAuthn,
	startAuthentication,
	startRegistration
} from '@simplewebauthn/browser'

const WEBAUTHN_TRANSPORTS = [
	'ble',
	'cable',
	'hybrid',
	'internal',
	'nfc',
	'smart-card',
	'usb'
] as const

const WEBAUTHN_ATTESTATION_FORMATS = [
	'fido-u2f',
	'packed',
	'android-safetynet',
	'android-key',
	'tpm',
	'apple',
	'none'
] as const

// The backend serializes transports and attestation formats as plain strings,
// looser than the library's unions; only those fields are widened here (and
// unknown values filtered out below). Extensions are omitted: the backend
// sends an untyped bag the library's typed inputs can't accept.
interface PasskeyCredentialDescriptorJson {
	id: string
	type: 'public-key'
	transports?: string[]
}

interface PasskeyRegistrationOptionsJson
	extends Omit<
		PublicKeyCredentialCreationOptionsJSON,
		'excludeCredentials' | 'attestationFormats' | 'extensions'
	> {
	excludeCredentials?: PasskeyCredentialDescriptorJson[]
	attestationFormats?: string[]
}

interface PasskeyRequestOptionsJson
	extends Omit<
		PublicKeyCredentialRequestOptionsJSON,
		'allowCredentials' | 'extensions'
	> {
	allowCredentials?: PasskeyCredentialDescriptorJson[]
}

function toCredentialDescriptor(
	descriptor: PasskeyCredentialDescriptorJson
): PublicKeyCredentialDescriptorJSON {
	return {
		id: descriptor.id,
		type: descriptor.type,
		transports: descriptor.transports?.filter(
			(transport): transport is AuthenticatorTransportFuture =>
				WEBAUTHN_TRANSPORTS.some((value) => value === transport)
		)
	}
}

export function isPasskeySupported() {
	return typeof window !== 'undefined' && browserSupportsWebAuthn()
}

export async function createPasskey(response: PasskeyRegistrationOptionsJson) {
	const credential = await startRegistration({
		optionsJSON: {
			rp: response.rp,
			user: response.user,
			challenge: response.challenge,
			pubKeyCredParams: response.pubKeyCredParams,
			timeout: response.timeout,
			excludeCredentials: response.excludeCredentials?.map(
				toCredentialDescriptor
			),
			authenticatorSelection: response.authenticatorSelection,
			hints: response.hints,
			attestation: response.attestation,
			attestationFormats: response.attestationFormats?.filter(
				(format): format is AttestationFormat =>
					WEBAUTHN_ATTESTATION_FORMATS.some(
						(value) => value === format
					)
			)
		}
	})
	// Re-spread so the extension outputs lose their interface type: the SDK
	// body wants an index-signature object, which interfaces don't satisfy.
	return {
		...credential,
		clientExtensionResults: { ...credential.clientExtensionResults }
	}
}

export async function getPasskeyAssertion(options: PasskeyRequestOptionsJson) {
	const credential = await startAuthentication({
		optionsJSON: {
			challenge: options.challenge,
			timeout: options.timeout,
			rpId: options.rpId,
			allowCredentials: options.allowCredentials?.map(
				toCredentialDescriptor
			),
			userVerification: options.userVerification,
			hints: options.hints
		}
	})
	// Re-spread so the extension outputs lose their interface type: the SDK
	// body wants an index-signature object, which interfaces don't satisfy.
	return {
		...credential,
		clientExtensionResults: { ...credential.clientExtensionResults }
	}
}
