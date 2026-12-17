import { useNavigate, useSearch } from '@tanstack/react-router'

export function useSelectedConversationId() {
	return useSearch({ from: '/(private)/chatbot/' }).conversationId
}

export function useOpenConversation() {
	const navigate = useNavigate()

	return (conversationId: string, options?: { replace?: boolean }) => {
		navigate({
			replace: options?.replace,
			to: '/chatbot',
			search: (previous) => ({ ...previous, conversationId })
		})
	}
}

export function useCloseConversation() {
	const navigate = useNavigate()

	return () => {
		navigate({
			replace: true,
			to: '/chatbot',
			search: (previous) => ({ ...previous, conversationId: undefined })
		})
	}
}
