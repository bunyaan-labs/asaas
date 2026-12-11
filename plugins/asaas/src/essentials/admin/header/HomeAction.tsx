'use client'

import { Globe } from 'lucide-react'

export default function HomeAction() {
  return (
    <a
      href="/"
      target="_blank"
      rel="noopener noreferrer"
      className="admin-home-action"
      title="View Website"
    >
      <Globe size={18} />
      <span className="home-action-text">View Site</span>
    </a>
  )
}
