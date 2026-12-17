import { useTranslation } from '@repo/i18n'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput
} from '#ui/input-group'

/**
 * Password input with a visibility toggle button.
 *
 * @example
 * <InputPassword placeholder="Enter password" />
 */
function InputPassword({
	className,
	...props
}: Omit<React.ComponentProps<'input'>, 'type'>) {
	const { t } = useTranslation()
	const [visible, setVisible] = useState(false)

	return (
		<InputGroup className={className}>
			<InputGroupInput {...props} type={visible ? 'text' : 'password'} />
			<InputGroupAddon align='inline-end'>
				<InputGroupButton
					aria-label={t(
						visible
							? 'shared:input_password.hide'
							: 'shared:input_password.show'
					)}
					onClick={() => setVisible((prev) => !prev)}
					size='icon-xs'
					type='button'
				>
					{visible ? <EyeOff /> : <Eye />}
				</InputGroupButton>
			</InputGroupAddon>
		</InputGroup>
	)
}

export { InputPassword }
