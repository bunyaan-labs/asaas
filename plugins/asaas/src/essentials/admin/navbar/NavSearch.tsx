'use client'

import React, { useState, useEffect } from 'react'

export function NavSearch() {
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    // Get all nav links in the DOM
    const navLinks = document.querySelectorAll('.nav__link')

    navLinks.forEach((link) => {
      // Exclude group headers if they share the nav__link class
      if (link.classList.contains('nav-group__toggle')) return

      const labelElement = link.querySelector('.nav__link-label')
      const text = labelElement?.textContent?.toLowerCase() || link.textContent?.toLowerCase() || ''

      // Find the closest wrapper (usually a list item) but ensure it's not the group container itself
      const parentLi = link.closest('li')
      const isGroup = parentLi?.classList.contains('nav-group')
      const elementToHide = parentLi && !isGroup ? parentLi : link

      const el = elementToHide as HTMLElement

      if (searchTerm === '') {
        el.style.removeProperty('display')
      } else if (text.includes(searchTerm.toLowerCase())) {
        el.style.removeProperty('display')
      } else {
        el.style.setProperty('display', 'none', 'important')
      }
    })

    // Hide nav groups if all their child links are hidden
    const navGroups = document.querySelectorAll('.nav-group')
    navGroups.forEach((group) => {
      const g = group as HTMLElement
      if (searchTerm === '') {
        g.style.removeProperty('display')
      } else {
        // Find all links in this group that are NOT hidden
        const allLinks = Array.from(group.querySelectorAll('.nav__link:not(.nav-group__toggle)'))

        const hasVisibleLinks = allLinks.some((link) => {
          const parentLi = link.closest('li')
          const isGroup = parentLi?.classList.contains('nav-group')
          const el = parentLi && !isGroup ? parentLi : link
          return (el as HTMLElement).style.display !== 'none'
        })

        if (!hasVisibleLinks) {
          g.style.setProperty('display', 'none', 'important')
        } else {
          g.style.removeProperty('display')
        }
      }
    })
  }, [searchTerm])

  return (
    <div
      style={{
        width: '100%',
        padding: '0 var(--base)',
        marginTop: '48px',
        marginBottom: 'var(--base)',
      }}
    >
      <style>{`
        .navSearch-hidden {
          display: none !important;
        }
        .navSearch-input::placeholder {
          color: var(--theme-elevation-400, #888);
          opacity: 0.8;
        }
      `}</style>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {/* Search Icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            position: 'absolute',
            left: '0.75rem',
            color: 'var(--theme-elevation-400, #888)',
            pointerEvents: 'none',
          }}
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>

        <input
          type="text"
          className="navSearch-input"
          placeholder="Search collections..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: '100%',
            padding: '0.5rem 0.75rem 0.5rem 2.35rem',
            fontSize: '0.85rem',
            lineHeight: '1.25rem',
            borderRadius: '6px',
            border: '1px solid var(--theme-elevation-200, #383838)',
            backgroundColor: 'var(--theme-elevation-100, var(--theme-elevation-50, #1e1e1e))',
            color: 'var(--theme-text, #fff)',
            outline: 'none',
            transition: 'all 0.2s ease-in-out',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
          }}
          onFocus={(e) => {
            e.target.style.borderColor = 'var(--theme-elevation-400, #777)'
            e.target.style.boxShadow =
              '0 0 0 2px var(--theme-elevation-150, rgba(255, 255, 255, 0.1))'
          }}
          onBlur={(e) => {
            e.target.style.borderColor = 'var(--theme-elevation-200, #383838)'
            e.target.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)'
          }}
        />

        {/* Clear Button */}
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            style={{
              position: 'absolute',
              right: '0.6rem',
              background: 'transparent',
              border: 'none',
              color: 'var(--theme-elevation-400, #888)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '2px',
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="m15 9-6 6" />
              <path d="m9 9 6 6" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
