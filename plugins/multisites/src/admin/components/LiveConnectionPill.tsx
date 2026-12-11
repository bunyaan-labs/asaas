'use client'

import React from 'react'
import type {
  LiveConnectionMode,
  LivePresenceMember,
} from '../../client/hooks/useMultisitesLive'
import { getMultisitesTranslations } from '../../i18n'

export interface LiveConnectionPillProps {
  mode: LiveConnectionMode
  presenceMembers?: LivePresenceMember[]
  locale?: string
  settingsHref?: string
}

export const LiveConnectionPill: React.FC<LiveConnectionPillProps> = ({
  mode,
  presenceMembers = [],
  locale,
  settingsHref = '/admin/globals/notification-settings',
}) => {
  const t = getMultisitesTranslations(locale).realtime

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
      {mode === 'live' ? (
        <span className="multisites-pill multisites-pill--online" data-connection-mode="live">
          <span className="multisites-dot multisites-dot--pulse" aria-hidden="true" />
          <span>{t.liveCloud}</span>
        </span>
      ) : mode === 'connecting' ? (
        <span className="multisites-pill multisites-pill--warning" data-connection-mode="connecting">
          <span className="multisites-dot" aria-hidden="true" />
          <span>{t.connecting}</span>
        </span>
      ) : (
        <a
          href={settingsHref}
          className="multisites-pill"
          style={{ textDecoration: 'none' }}
          data-connection-mode="polling"
        >
          <span className="multisites-dot" aria-hidden="true" />
          <span>
            {t.pollingMode} · {t.enableLiveCta} →
          </span>
        </a>
      )}

      {presenceMembers.length > 0 ? (
        <span className="multisites-pill" title={presenceMembers.map((m) => m.email || m.id).join(', ')}>
          <span>
            {presenceMembers.length} {t.operatorsOnline}
          </span>
        </span>
      ) : null}
    </div>
  )
}
