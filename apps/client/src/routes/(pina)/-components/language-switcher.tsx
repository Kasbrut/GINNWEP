import { useEffect } from 'react'
import {
	APP_LANGUAGES,
	changeAppLanguage,
	isAppLanguageCode,
	useTranslation
} from '@/lib/i18n'

/** Starts from the device's language; a choice made here is remembered. */
export function LanguageSwitcher() {
	const { i18n, t } = useTranslation()
	const language = i18n.resolvedLanguage ?? i18n.language

	// Tells screen readers and the browser which language the page is in.
	useEffect(() => {
		document.documentElement.lang = language
	}, [language])

	return (
		<select
			aria-label={t('pina:language')}
			className='h-7 cursor-pointer rounded-full bg-poster-foam/15 px-1.5 font-bold text-poster-foam text-xs outline-none focus-visible:ring-2 focus-visible:ring-poster-sky [&>option]:text-poster-ink'
			onChange={async (event) => {
				const next = event.target.value
				if (isAppLanguageCode(next)) {
					await changeAppLanguage(next)
				}
			}}
			value={language}
		>
			{APP_LANGUAGES.map(({ code }) => (
				<option key={code} value={code}>
					{SHORT_LABELS[code]}
				</option>
			))}
		</select>
	)
}

const SHORT_LABELS = { en: 'EN', it: 'IT', uk: 'UA' } as const
