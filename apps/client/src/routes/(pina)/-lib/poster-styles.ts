/** A chunky poster button that sinks into its own shadow when pressed. */
export const POSTER_BUTTON =
	'h-11 rounded-xl border-3 border-poster-ink font-poster-title text-base shadow-[0_3px_0_var(--color-poster-ink)] transition-[translate,box-shadow] hover:brightness-105 focus-visible:border-poster-ink focus-visible:ring-4 focus-visible:ring-poster-sea active:translate-y-[2px] active:shadow-[0_1px_0_var(--color-poster-ink)]'

/** Dialogs and drawers render in a portal, outside the poster layout, so they carry the look themselves. */
export const POSTER_DIALOG =
	'poster-surface border-4 border-poster-ink bg-poster-foam font-medium font-poster text-poster-ink shadow-[0_6px_0_var(--color-poster-ink)] ring-0 sm:max-w-md sm:rounded-3xl'
