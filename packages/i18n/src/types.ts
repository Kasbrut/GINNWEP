/**
 * Generic translation-key type machinery. A consuming app composes its own
 * `resources` and derives a fully-typed `TKey` from the default-language
 * namespace map via `TKeyOf<typeof resources.en>`.
 */

type PluralSuffix = 'zero' | 'one' | 'other'
type GenderSuffix = 'male' | 'female'

type TranslationSuffix =
	| `_${GenderSuffix}_${PluralSuffix}`
	| `_${PluralSuffix}`
	| `_${GenderSuffix}`

type RemoveSuffix<S extends string> = S extends `${infer P}${TranslationSuffix}`
	? P
	: S

type FlattenObjectKeys<T, Prefix extends string = ''> = {
	[K in keyof T & string]: T[K] extends Record<string, unknown>
		? FlattenObjectKeys<T[K], `${Prefix}${K}.`>
		: RemoveSuffix<`${Prefix}${K}`>
}[keyof T & string]

/** Namespace map shape: `{ [namespace]: nestedTranslationObject }`. */
export type NamespaceMap = Record<string, Record<string, unknown>>

export type NamespaceKeysOf<
	Namespaces extends NamespaceMap,
	N extends keyof Namespaces
> = FlattenObjectKeys<Namespaces[N]>

/**
 * All translation keys with namespace prefix, e.g. `common:http_errors.default`.
 */
export type TKeyOf<Namespaces extends NamespaceMap> = {
	[N in keyof Namespaces & string]: `${N}:${NamespaceKeysOf<Namespaces, N>}`
}[keyof Namespaces & string]
