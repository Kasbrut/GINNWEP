import {
	InputOTP,
	InputOTPGroup,
	InputOTPSeparator,
	InputOTPSlot
} from '#ui/input-otp'

export function OtpInput(props: {
	value: string
	disabled: boolean
	onChange: (value: string) => void
}) {
	return (
		<InputOTP
			autoFocus
			containerClassName='justify-center gap-2'
			disabled={props.disabled}
			maxLength={6}
			onChange={props.onChange}
			value={props.value}
		>
			<InputOTPGroup className='gap-2'>
				<InputOTPSlot className='rounded-md border' index={0} />
				<InputOTPSlot className='rounded-md border' index={1} />
				<InputOTPSlot className='rounded-md border' index={2} />
			</InputOTPGroup>
			<InputOTPSeparator />
			<InputOTPGroup className='gap-2'>
				<InputOTPSlot className='rounded-md border' index={3} />
				<InputOTPSlot className='rounded-md border' index={4} />
				<InputOTPSlot className='rounded-md border' index={5} />
			</InputOTPGroup>
		</InputOTP>
	)
}
