import { CommandPaletteProvider } from '@repo/ui/modules/command-palette/components/command-palette-provider'
import type { ReactNode } from 'react'
import { CommandPalette } from './command-palette'

export function CommandPaletteRoot({ children }: { children: ReactNode }) {
	return (
		<CommandPaletteProvider>
			{children}
			<CommandPalette />
		</CommandPaletteProvider>
	)
}
