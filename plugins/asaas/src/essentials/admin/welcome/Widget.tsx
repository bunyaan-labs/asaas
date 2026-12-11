import React from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { cookies, headers } from 'next/headers'
import { i18n } from '@/essentials/i18n'

export const WelcomeWidget: React.FC = async () => {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })

  const cookieStore = await cookies()
  const locale = cookieStore.get('payload-lng')?.value || 'en'
  const t = (i18n[locale as keyof typeof i18n]?.adminDashboard || i18n.en.adminDashboard) as Record<
    string,
    string
  >

  const now = new Date()
  const hour = now.getHours()
  let greeting = hour < 12 ? t.goodMorning : hour < 17 ? t.goodAfternoon : t.goodEvening

  if (user?.name) {
    const firstName = user.name.split(' ')[0]
    greeting = `${greeting}, ${firstName}`
  }

  return (
    <div className="asaas-dashboard" style={{ padding: '0 0 1rem' }}>
      <div className="asaas-dashboard__banner" style={{ marginBottom: 0 }}>
        <div className="asaas-dashboard__banner-inner">
          <div className="asaas-dashboard__banner-text">
            <span className="asaas-dashboard__greeting">{greeting} 👋</span>
            <h1 className="asaas-dashboard__title">{t.title}</h1>
            <p className="asaas-dashboard__subtitle">{t.subtitle}</p>
          </div>
          <div className="asaas-dashboard__banner-icon" aria-hidden="true">
            🚀
          </div>
        </div>
      </div>
    </div>
  )
}
