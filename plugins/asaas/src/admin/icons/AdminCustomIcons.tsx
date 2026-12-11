import React from 'react'
import { getCustomIcons, generateCustomIconsCSS } from './iconRegistry'

export function AdminCustomIcons() {
  const icons = getCustomIcons()
  const css = generateCustomIconsCSS(icons)
  if (!css.trim()) return null

  return <style dangerouslySetInnerHTML={{ __html: css }} />
}
