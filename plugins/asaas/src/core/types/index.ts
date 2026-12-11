export const Roles = {
  Admin: 'admin',
  Editor: 'editor',
  Member: 'member',
} as const

export type Roles = (typeof Roles)[keyof typeof Roles]

export type AppLocale = 'en' | 'ar' | string

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface AddressModel {
  id?: string
  street?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  isDefault?: boolean
}

export interface CartItemModel {
  id: string
  product: string | any
  quantity: number
  price: number
  selectedVariants?: Record<string, string>
}
