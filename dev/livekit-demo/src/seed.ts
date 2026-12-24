import { runSeedCli } from '@bunyaan/asaas/seed'
import { seedPlatformShowcasePages } from './seed/seedPlatformShowcasePages'

runSeedCli(() => import('./payload.config').then((m) => m.default), {
  onAfterSeed: async ({ payload, selection }) => {
    if (selection.all || selection.pages) {
      await seedPlatformShowcasePages(payload, { override: selection.override })
    }
  },
})
