import { runSeedCli } from '@bunyaan/asaas/seed'
import { seedLivekitDemo } from './seed/seedLivekitDemo'

runSeedCli(() => import('./payload.config').then((m) => m.default), {
  onAfterSeed: async ({ payload, selection }) => {
    if (selection.all || selection.pages) {
      await seedLivekitDemo(payload, { override: selection.override })
    }
  },
})
