import { createAppI18n, sharedTranslations, type TKeyOf } from '@repo/i18n'
import { billingTranslations } from '@/modules/billing/translations/billing-translations'
import { chatTranslations } from '@/modules/chat/translations/chat-translations'
import { commandPaletteTranslations } from '@/modules/command-palette/translations/command-palette-translations'
import { impersonationTranslations } from '@/modules/impersonation/translations/impersonation-translations'
import { webPushTranslations } from '@/modules/web-push/translations/web-push-translations'
import { clientTranslations } from '@/routes/-translations/client/client-translations'
import { authTranslations } from '@/routes/(auth)/-translations/auth-translations'
import { pinaTranslations } from '@/routes/(pina)/-translations/pina-translations'
import { chatbotTranslations } from '@/routes/(private)/chatbot/-translations/chatbot-translations'
import { commonTranslations } from '@/translations/common-translations'

/**
 * App-owned i18n facade. The engine and the shared `shared` namespace (text
 * built into `@repo/ui` components) live in `@repo/i18n`; the app's own
 * `common` namespace and feature namespaces live here. App code keeps importing
 * from `@/lib/i18n`.
 */
const resources = {
	en: {
		common: commonTranslations.en,
		shared: sharedTranslations.en,
		auth: authTranslations.en,
		billing: billingTranslations.en,
		chat: chatTranslations.en,
		chatbot: chatbotTranslations.en,
		client: clientTranslations.en,
		'command-palette': commandPaletteTranslations.en,
		impersonation: impersonationTranslations.en,
		pina: pinaTranslations.en,
		'web-push': webPushTranslations.en
	},
	it: {
		common: commonTranslations.it,
		shared: sharedTranslations.it,
		auth: authTranslations.it,
		billing: billingTranslations.it,
		chat: chatTranslations.it,
		chatbot: chatbotTranslations.it,
		client: clientTranslations.it,
		'command-palette': commandPaletteTranslations.it,
		impersonation: impersonationTranslations.it,
		pina: pinaTranslations.it,
		'web-push': webPushTranslations.it
	},
	// Only the Pina app speaks Ukrainian; the rest falls back to English.
	uk: {
		pina: pinaTranslations.uk
	}
} as const

const appI18n = createAppI18n(resources, { defaultNS: 'common' })

export const { useTranslation, Trans, translateApp } = appI18n
export type TFunction = typeof appI18n.i18n.t

/**
 * All translation keys with namespace prefix (e.g.
 * `shared:http_errors.default`).
 */
export type TKey = TKeyOf<(typeof resources)['en']>

const i18n = appI18n.i18n

export default i18n

export {
	APP_LANGUAGES,
	type AppLanguage,
	type AppLanguageCode,
	changeAppLanguage,
	DEFAULT_LANGUAGE,
	detectAppLanguageFromRequest,
	getInitialAppLanguage,
	isAppLanguageCode,
	resolveAppLanguageCode,
	syncAppLanguage,
	translateKey
} from '@repo/i18n'
