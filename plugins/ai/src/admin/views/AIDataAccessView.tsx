'use client'

import { useEffect, useState } from 'react'
// Gutter is exported from @payloadcms/ui v3.90
// TODO: DefaultTemplate is not available in @payloadcms/ui v3.90 — using plain div wrapper
import { Gutter } from '@payloadcms/ui'
import { getDataAccessSummaryAction } from '@bunyaan/payload-ai/client'
import type { DataAccessPolicySummary } from '../../actions/settings.action'

// ---------------------------------------------------------------------------
// Color-coded chip for access level
// ---------------------------------------------------------------------------

function AccessChip({ level }: { level: string }) {
  const colorMap: Record<string, string> = {
    none: 'ai-access-chip--grey',
    read: 'ai-access-chip--blue',
    propose: 'ai-access-chip--green',
  }
  return (
    <span className={`ai-access-chip ${colorMap[level] ?? 'ai-access-chip--grey'}`}>
      {level}
    </span>
  )
}

// ---------------------------------------------------------------------------
// AIDataAccessView
// ---------------------------------------------------------------------------

export function AIDataAccessView() {
  const [policies, setPolicies] = useState<DataAccessPolicySummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getDataAccessSummaryAction().then((res) => {
      if (res.ok && res.policies) {
        setPolicies(res.policies)
      } else {
        setError(res.error ?? 'Failed to load data access policies')
      }
      setLoading(false)
    })
  }, [])

  return (
    /* TODO: Replace outer div with DefaultTemplate when available in @payloadcms/ui */
    <div className="ai-data-access-view">
      <Gutter>
        <h1 className="ai-data-access-view__title">AI Data Access Policies</h1>

        <p className="ai-data-access-view__note">
          Runtime overrides via AI Settings &gt; Data Access are planned for Phase 3.
        </p>

        {loading && <p className="ai-data-access-view__loading">Loading policies…</p>}

        {error && <p className="ai-data-access-view__error">{error}</p>}

        {!loading && !error && (
          <table className="ai-data-access-view__table">
            <thead>
              <tr>
                <th>Collection</th>
                <th>Access Level</th>
                <th>Excluded Fields</th>
                <th>Drafts</th>
              </tr>
            </thead>
            <tbody>
              {policies.map((policy) => (
                <tr key={policy.slug}>
                  <td>
                    <code>{policy.slug}</code>
                    {policy.description && (
                      <p className="ai-data-access-view__description">{policy.description}</p>
                    )}
                  </td>
                  <td>
                    <AccessChip level={policy.access} />
                  </td>
                  <td>
                    {policy.excludeFields.length > 0
                      ? policy.excludeFields.join(', ')
                      : <span className="ai-data-access-view__none">—</span>
                    }
                  </td>
                  <td>
                    <span className={policy.supportsDrafts ? 'ai-badge--yes' : 'ai-badge--no'}>
                      {policy.supportsDrafts ? 'Yes' : 'No'}
                    </span>
                  </td>
                </tr>
              ))}
              {policies.length === 0 && (
                <tr>
                  <td colSpan={4}>No collections are accessible to the AI agent.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </Gutter>
    </div>
  )
}
