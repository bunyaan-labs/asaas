import React from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: vi.fn() }))
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()), cookies: vi.fn(async () => ({ get: () => undefined })) }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), forward: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  redirect: vi.fn(),
  notFound: vi.fn(),
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => React.createElement('a', { href, ...props }, children),
}))
vi.mock('next/image', () => ({
  default: ({ src, alt, ...props }: any) => React.createElement('img', { src, alt, ...props }),
}))
vi.mock('@delmaredigital/payload-better-auth', () => ({
  getServerSession: vi.fn(async () => null),
}))
vi.mock('@bunyaan/payload-marketing/client', () => ({
  AdsenseBlock: () => null,
}))
vi.mock('@bunyaan/payload-frontend-editor/client', () => ({
  useFrontendEdit: () => ({ canEdit: false, editModeActive: false, locale: 'en' }),
  EditableText: ({ value, placeholder }: any) => React.createElement('span', null, value || placeholder || ''),
  EditableImage: () => null,
  EditableBackground: ({ children }: any) => React.createElement('div', null, children),
}))

import { defaultBlockComponents } from './RenderBlocks'
import { NotFoundBlock } from './blocks/not-found/Component'
import { OfflineBlock } from './blocks/offline/Component'
import { PublicProfileBlock } from '../accounts/blocks/public-profile/Component'
import { UserDashboardBlock } from '../accounts/blocks/user-dashboard/Component'
import { OrderListBlock } from '../accounts/blocks/order-list/Component'
import { AddressListBlock } from '../accounts/blocks/address-list/Component'
import { NotificationsListBlock } from '../accounts/blocks/notifications-list/Component'
import { BookingsListBlock } from '../accounts/blocks/bookings-list/Component'
import { FavouritesListBlock } from '../accounts/blocks/favourites-list/Component'
import { findBlockComponent } from '../export/blocksRegistry'

describe('defaultBlockComponents & RenderBlocks registration', () => {
  it('registers NotFound, Offline, PublicProfile, and account blocks in defaultBlockComponents', () => {
    expect(findBlockComponent('notFound', undefined, defaultBlockComponents)).toBe(NotFoundBlock)
    expect(findBlockComponent('not-found', undefined, defaultBlockComponents)).toBe(NotFoundBlock)
    expect(findBlockComponent('offline', undefined, defaultBlockComponents)).toBe(OfflineBlock)
    expect(findBlockComponent('publicProfile', undefined, defaultBlockComponents)).toBe(PublicProfileBlock)
    expect(findBlockComponent('public-profile', undefined, defaultBlockComponents)).toBe(PublicProfileBlock)
    expect(findBlockComponent('userDashboard', undefined, defaultBlockComponents)).toBe(UserDashboardBlock)
    expect(findBlockComponent('orderList', undefined, defaultBlockComponents)).toBe(OrderListBlock)
    expect(findBlockComponent('addressList', undefined, defaultBlockComponents)).toBe(AddressListBlock)
    expect(findBlockComponent('notificationsList', undefined, defaultBlockComponents)).toBe(NotificationsListBlock)
    expect(findBlockComponent('bookingsList', undefined, defaultBlockComponents)).toBe(BookingsListBlock)
    expect(findBlockComponent('favouritesList', undefined, defaultBlockComponents)).toBe(FavouritesListBlock)
  })
})
