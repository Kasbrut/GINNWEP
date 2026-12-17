import { type AppLanguageCode, detectAppLanguageFromRequest } from '@repo/i18n'
import { detectThemeFromRequest, type Theme } from '@repo/ui/theme'

export interface SsrRequestContext {
	appLanguage: AppLanguageCode
	theme?: Theme
}

export function createSsrRequestContext(request: Request): SsrRequestContext {
	return {
		appLanguage: detectAppLanguageFromRequest(request),
		theme: detectThemeFromRequest(request)
	}
}
