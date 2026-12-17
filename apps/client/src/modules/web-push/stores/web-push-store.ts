import { create } from 'zustand'
import type { WebPushStatus } from '@/modules/web-push/lib/utils'

interface WebPushState {
	status: WebPushStatus
	endpoint: string | null
}

export const useWebPushStore = create<WebPushState>(() => ({
	status: 'idle',
	endpoint: null
}))
