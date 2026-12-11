'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { CountdownTimer, type CountdownTimerProps } from './CountdownTimer'

export interface AnnouncementBarProps {
  announcements: any[]
  interval?: number
  countdownComponent?: React.ComponentType<CountdownTimerProps | any>
  renderAnnouncement?: (announcement: any, index: number, isActive: boolean) => React.ReactNode
}

export const AnnouncementBar = ({
  announcements,
  interval = 10000,
  countdownComponent,
  renderAnnouncement,
}: AnnouncementBarProps) => {
  const [currentIndex, setCurrentIndex] = useState(0)

  useEffect(() => {
    if (!Array.isArray(announcements) || announcements.length <= 1) return

    const intervalId = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % announcements.length)
    }, interval)

    return () => clearInterval(intervalId)
  }, [announcements, interval])

  if (!Array.isArray(announcements) || announcements.length === 0) return null

  const getHref = (link: any) => {
    if (!link) return '#'
    if (link.type === 'custom') return link.url || '#'
    if (link.type === 'reference' && link.reference?.value?.slug) {
      return `/${link.reference.value.slug}`
    }
    return '#'
  }

  return (
    <div className="grid w-full z-50">
      {announcements.map((announcement, index) => {
        const isActive = index === currentIndex
        // When becoming active: fade in over 1000ms with a 500ms delay
        // When becoming inactive: fade out over 1000ms immediately (0 delay)
        const opacityClass = isActive ? 'opacity-100 delay-[500ms]' : 'opacity-0 delay-0'

        const href = announcement.link ? getHref(announcement.link) : '#'
        const newTab = announcement.link?.newTab
        const hasValidLink =
          announcement.link &&
          (announcement.link.type === 'custom'
            ? !!announcement.link.url
            : !!announcement.link.reference)

        if (typeof renderAnnouncement === 'function') {
          return renderAnnouncement(announcement, index, isActive)
        }

        const Countdown = countdownComponent || CountdownTimer

        return (
          <div
            key={announcement.id || index}
            className={`col-start-1 row-start-1 relative flex items-center justify-center w-full min-h-10 py-2 px-4 transition-all duration-1000 ease-in-out ${opacityClass} ${isActive ? 'z-10' : 'z-0 pointer-events-none'}`}
            style={{ backgroundColor: announcement.backgroundColor || '#000000' }}
          >
            <div className="w-full flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-base md:text-sm font-medium text-center">
              {hasValidLink ? (
                <Link
                  href={href}
                  target={newTab ? '_blank' : undefined}
                  rel={newTab ? 'noopener noreferrer' : undefined}
                  className="hover:underline focus:outline-none"
                  style={{ color: announcement.textColor || '#ffffff' }}
                >
                  {announcement.title}
                </Link>
              ) : (
                <span style={{ color: announcement.textColor || '#ffffff' }}>
                  {announcement.title}
                </span>
              )}

              {announcement.enableCountdown && announcement.showUntil && (
                <Countdown dueDate={announcement.showUntil} textColor={announcement.textColor} />
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
