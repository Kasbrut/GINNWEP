import { Button } from '@repo/ui/button'
import {
	ResponsiveDialog,
	ResponsiveDialogContent,
	ResponsiveDialogDescription,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle
} from '@repo/ui/components/responsive-dialog'
import { Input } from '@repo/ui/input'
import { Label } from '@repo/ui/label'
import { Textarea } from '@repo/ui/textarea'
import { cn } from '@repo/ui/utils'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslation } from '@/lib/i18n'
import {
	GRANDCHILDREN,
	type GrandchildId
} from '@/routes/(pina)/-lib/grandchildren'
import { getNow, toLocalIso, useNow } from '@/routes/(pina)/-lib/now'
import {
	POSTER_BUTTON,
	POSTER_DIALOG
} from '@/routes/(pina)/-lib/poster-styles'
import {
	findRecentDose,
	minGapHours,
	type Slot
} from '@/routes/(pina)/-lib/schedule'
import {
	giveDose,
	skipDose,
	undoDose,
	useDoseStore
} from '@/routes/(pina)/-stores/dose-store'
import { MEDICINE_LOOKS } from '@/routes/(pina)/drugs/-lib/medicine-looks'

/**
 * The shell stays mounted and takes `open`: `useIsMobile` is false on its first
 * render, so a dialog born open would start as a Dialog and swap to a Drawer.
 */
export function GiveDoseDialog(props: {
	grandchildId: GrandchildId
	isOpen: boolean
	onClose: () => void
	slot: Slot
}) {
	return (
		<ResponsiveDialog
			onOpenChange={(open) => {
				if (!open) {
					props.onClose()
				}
			}}
			open={props.isOpen}
		>
			<ResponsiveDialogContent
				className={POSTER_DIALOG}
				showCloseButton={false}
			>
				<GiveDoseForm
					grandchildId={props.grandchildId}
					onClose={props.onClose}
					slot={props.slot}
				/>
			</ResponsiveDialogContent>
		</ResponsiveDialog>
	)
}

function GiveDoseForm(props: {
	grandchildId: GrandchildId
	onClose: () => void
	slot: Slot
}) {
	const { t } = useTranslation()
	const entries = useDoseStore((state) => state.entries)
	const now = useNow()
	// Follows the clock until someone types a time of their own.
	const [typedTime, setTypedTime] = useState<string>()
	const time = typedTime ?? toLocalIso(now).slice(11)
	const at = `${toLocalIso(now).slice(0, 10)}T${time}`
	const { medicine } = props.slot
	const recent = findRecentDose(
		entries,
		medicine.id,
		minGapHours(medicine),
		at
	)

	return (
		<>
			<ResponsiveDialogHeader>
				<ResponsiveDialogTitle className='text-balance font-poster-title text-2xl leading-none'>
					{t('pina:give.title', { name: medicine.name })}
				</ResponsiveDialogTitle>
				<ResponsiveDialogDescription className='text-base text-poster-ink'>
					{t('pina:give.description', {
						dose: t(MEDICINE_LOOKS[medicine.look].unit.countKey, {
							count: medicine.dose
						}),
						time: props.slot.time
					})}
				</ResponsiveDialogDescription>
			</ResponsiveDialogHeader>
			{recent && (
				<p
					className='flex items-start gap-2 rounded-2xl border-3 border-poster-ink bg-poster-sky p-3 font-bold text-sm'
					role='alert'
				>
					<TriangleAlert aria-hidden='true' className='mt-0.5' />
					{t('pina:give.double_dose', {
						name: GRANDCHILDREN[recent.grandchildId].name,
						time: recent.at.slice(11)
					})}
				</p>
			)}
			<div className='grid gap-1.5'>
				<Label className='font-bold text-base' htmlFor='given-at'>
					{t('pina:give.time_label')}
				</Label>
				<Input
					id='given-at'
					onChange={(event) => setTypedTime(event.target.value)}
					required
					type='time'
					value={time}
				/>
			</div>
			<ResponsiveDialogFooter className='flex-row gap-2.5'>
				<Button
					className={cn(
						POSTER_BUTTON,
						'flex-1 bg-poster-foam text-poster-ink'
					)}
					onClick={props.onClose}
				>
					{t('pina:give.cancel')}
				</Button>
				<Button
					disabled={!time}
					onClick={() => {
						giveDose({
							medicine,
							dueAt: props.slot.dueAt,
							grandchildId: props.grandchildId,
							at
						})
						props.onClose()
						toast.success(
							t('pina:give.done', { name: medicine.name }),
							{
								action: {
									label: t('pina:give.undo'),
									onClick: () =>
										undoDose(
											medicine.id,
											props.slot.dueAt,
											props.grandchildId
										)
								}
							}
						)
					}}
					variant={recent ? 'destructive' : 'default'}
				>
					{recent
						? t('pina:give.confirm_anyway')
						: t('pina:give.confirm')}
				</Button>
			</ResponsiveDialogFooter>
		</>
	)
}

export function SkipDoseDialog(props: {
	grandchildId: GrandchildId
	isOpen: boolean
	onClose: () => void
	slot: Slot
}) {
	return (
		<ResponsiveDialog
			onOpenChange={(open) => {
				if (!open) {
					props.onClose()
				}
			}}
			open={props.isOpen}
		>
			<ResponsiveDialogContent
				className={POSTER_DIALOG}
				showCloseButton={false}
			>
				<SkipDoseForm
					grandchildId={props.grandchildId}
					onClose={props.onClose}
					slot={props.slot}
				/>
			</ResponsiveDialogContent>
		</ResponsiveDialog>
	)
}

function SkipDoseForm(props: {
	grandchildId: GrandchildId
	onClose: () => void
	slot: Slot
}) {
	const { t } = useTranslation()
	const [note, setNote] = useState('')
	const { medicine } = props.slot

	return (
		<>
			<ResponsiveDialogHeader>
				<ResponsiveDialogTitle className='text-balance font-poster-title text-2xl leading-none'>
					{t('pina:skip.title', { name: medicine.name })}
				</ResponsiveDialogTitle>
				<ResponsiveDialogDescription className='text-base text-poster-ink'>
					{t('pina:skip.description')}
				</ResponsiveDialogDescription>
			</ResponsiveDialogHeader>
			<div className='grid gap-1.5'>
				<Label className='font-bold text-base' htmlFor='skip-note'>
					{t('pina:skip.note_label')}
				</Label>
				<Textarea
					id='skip-note'
					onChange={(event) => setNote(event.target.value)}
					placeholder={t('pina:skip.note_placeholder')}
					value={note}
				/>
			</div>
			<ResponsiveDialogFooter className='flex-row gap-2.5'>
				<Button
					className={cn(
						POSTER_BUTTON,
						'flex-1 bg-poster-foam text-poster-ink'
					)}
					onClick={props.onClose}
				>
					{t('pina:skip.cancel')}
				</Button>
				<Button
					onClick={() => {
						skipDose({
							medicine,
							dueAt: props.slot.dueAt,
							grandchildId: props.grandchildId,
							at: toLocalIso(getNow()),
							note: note.trim() || undefined
						})
						props.onClose()
						toast(t('pina:skip.done', { name: medicine.name }), {
							action: {
								label: t('pina:give.undo'),
								onClick: () =>
									undoDose(
										medicine.id,
										props.slot.dueAt,
										props.grandchildId
									)
							}
						})
					}}
				>
					{t('pina:skip.confirm')}
				</Button>
			</ResponsiveDialogFooter>
		</>
	)
}
