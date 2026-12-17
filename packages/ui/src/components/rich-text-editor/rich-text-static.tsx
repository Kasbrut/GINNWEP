import { createStaticEditor, PlateStatic } from 'platejs/static'
import { getRichTextEditorPlugins } from '#components/rich-text-editor/rich-text-editor'
import {
	createRichTextValue,
	type RichTextValue,
	richTextValueToPlateValue
} from './value'

export function RichTextStatic(props: {
	value: string | RichTextValue
	className?: string
}) {
	const value = richTextValueToPlateValue(
		typeof props.value === 'string'
			? createRichTextValue(props.value)
			: props.value
	)
	const editor = createStaticEditor({
		plugins: getRichTextEditorPlugins(),
		value
	})

	return (
		<PlateStatic
			className={props.className}
			editor={editor}
			value={value}
		/>
	)
}
