import { createAppI18n, sharedTranslations, type TKeyOf } from '@repo/i18n'
import { adminTranslations } from '@/routes/-translations/admin-translations'
import { authTranslations } from '@/routes/(auth)/-translations/auth-translations'
import { adminsTranslations } from '@/routes/(private)/admins/-translations/admins-translations'
import { exportsTranslations } from '@/routes/(private)/exports/-translations/exports-translations'
import { profileTranslations } from '@/routes/(private)/profile/-translations/profile-translations'
import { usersTranslations } from '@/routes/(private)/users/-translations/users-translations'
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
		admin: adminTranslations.en,
		'admin-admins': adminsTranslations.en,
		'admin-exports': exportsTranslations.en,
		'admin-users': usersTranslations.en,
		auth: authTranslations.en,
		profile: profileTranslations.en
	},
	it: {
		common: commonTranslations.it,
		shared: sharedTranslations.it,
		admin: adminTranslations.it,
		'admin-admins': adminsTranslations.it,
		'admin-exports': exportsTranslations.it,
		'admin-users': usersTranslations.it,
		auth: authTranslations.it,
		profile: profileTranslations.it
	}
} as const

const appI18n = createAppI18n(resources, { defaultNS: 'common' })

export const { useTranslation, Trans, translateApp } = appI18n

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
