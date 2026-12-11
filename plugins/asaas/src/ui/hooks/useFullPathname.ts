'use client'

import { usePathname, useSearchParams } from 'next/navigation'

export const useFullPathname = () => {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const params = searchParams ? searchParams.toString() : ''
  const fullPathname = params ? `${pathname}?${params}` : pathname

  return fullPathname
}

export default useFullPathname
