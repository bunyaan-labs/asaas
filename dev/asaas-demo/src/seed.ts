import { runSeedCli } from '@bunyaan/asaas/seed'

runSeedCli(() => import('./payload.config').then((m) => m.default))
