'use client'

import { useCallback, useState } from 'react'

export function usePasswordStrength() {
  const [strength, setStrength] = useState(0)

  const evaluate = useCallback((value: string) => {
    let s = 0
    if (value.length >= 8) s++
    if (/[A-Z]/.test(value)) s++
    if (/[a-z]/.test(value)) s++
    if (/\d/.test(value)) s++
    if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(value)) s++
    setStrength(s)
    return s
  }, [])

  return { strength, evaluate }
}

export default usePasswordStrength
