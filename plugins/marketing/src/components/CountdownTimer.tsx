'use client'

import React, { useState, useEffect } from 'react'

export interface CountdownTimerProps {
  dueDate: string | Date
  textColor?: string
  className?: string
  onExpire?: () => void
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  dueDate,
  textColor,
  className,
  onExpire,
}) => {
  const [timeLeft, setTimeLeft] = useState<{ d: number; h: number; m: number; s: number } | null>(
    null,
  )

  useEffect(() => {
    const targetDate = new Date(dueDate).getTime()

    const updateTimer = () => {
      const now = new Date().getTime()
      const difference = targetDate - now

      if (difference <= 0) {
        setTimeLeft({ d: 0, h: 0, m: 0, s: 0 })
        onExpire?.()
        return
      }

      const d = Math.floor(difference / (1000 * 60 * 60 * 24))
      const h = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const m = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60))
      const s = Math.floor((difference % (1000 * 60)) / 1000)

      setTimeLeft({ d, h, m, s })
    }

    updateTimer() // initial call
    const interval = setInterval(updateTimer, 1000)

    return () => clearInterval(interval)
  }, [dueDate, onExpire])

  if (!timeLeft) return null

  const format = (num: number) => num.toString().padStart(2, '0')
  const showDays = timeLeft.d > 0
  const showHours = timeLeft.h > 0 || showDays

  return (
    <div
      className={
        className || 'inline-flex items-center gap-1 mx-3 font-mono text-xs tracking-wider'
      }
      style={{ color: textColor || 'inherit' }}
    >
      {showDays && <span>{format(timeLeft.d)}:</span>}
      {showHours && <span>{format(timeLeft.h)}:</span>}
      <span>{format(timeLeft.m)}</span>:<span>{format(timeLeft.s)}</span>
    </div>
  )
}
