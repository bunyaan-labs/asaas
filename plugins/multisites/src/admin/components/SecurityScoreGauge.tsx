'use client'

import React from 'react'

export interface SecurityScoreGaugeProps {
  score?: number | null
  openIssues?: number
}

export const SecurityScoreGauge: React.FC<SecurityScoreGaugeProps> = ({
  score = 100,
  openIssues = 0,
}) => {
  const safeScore = Math.max(0, Math.min(100, Math.round(Number(score ?? 100))))
  const tierClass =
    safeScore >= 85
      ? 'multisites-pill--online'
      : safeScore >= 60
        ? 'multisites-pill--degraded'
        : 'multisites-pill--offline'

  return (
    <span
      className={`multisites-pill ${tierClass}`}
      aria-label={`Security score ${safeScore} out of 100`}
      data-score={safeScore}
    >
      <strong>{safeScore}/100</strong>
      {openIssues > 0 ? <span>({openIssues})</span> : null}
    </span>
  )
}
