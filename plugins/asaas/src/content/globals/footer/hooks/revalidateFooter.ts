import type { GlobalAfterChangeHook } from 'payload'
import { createRevalidateGlobalHook } from '../../header/hooks/revalidateHeader'

export const revalidateFooter: GlobalAfterChangeHook = createRevalidateGlobalHook('footer')
