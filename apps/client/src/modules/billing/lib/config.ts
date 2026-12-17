/**
 * Static, per-fork billing config — imported, never injected. A fork edits this
 * file. This is a COMPLETE (batteries-included) module: every field here is
 * actually consumed. Per-project adaptation is by RESTYLING screens and DELETING
 * unwanted surfaces (see .claude/rules/billing.md), never by toggling flags — so
 * there are no dormant feature flags here, only the one live knob.
 */
export interface BillingConfig {
	/** Allow-list for the tax-context country select (IT + EU). */
	supportedCountries: string[]
}

export const billingConfig: BillingConfig = {
	supportedCountries: ['IT']
}
