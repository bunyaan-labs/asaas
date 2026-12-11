import { User } from '@/payload-types'
import type { Permissions } from 'payload'

export type AuthProvider = 'local' | 'google' | 'facebook' | 'linkedin'

export type ResetPassword = (args: {
  password: string
  passwordConfirm: string
  token: string
}) => Promise<{ success: boolean; message: string }>

export type ForgotPassword = (args: {
  email: string
}) => Promise<{ success: boolean; message: string }>

export type Delete = (args: { userId: string }) => Promise<{ success: boolean; message: string }>

export type Create = (args: {
  email: string
  password: string
  name: string
  country: string
  acceptTerms: boolean
  avatarUrl?: string
  authProvider: AuthProvider
}) => Promise<User>

export type Update = (args: {
  email?: string
  password?: string
  name?: {
    first?: string
    last?: string
  }
  country?: string
  avatar?: string
  avatarColor?: string
  lastLogin?: string
  avatarUrl?: string
}) => Promise<User | null>

export type Login = (args: { email: string; password: string }) => Promise<User>

export type Refresh = () => Promise<User | null>

export type Logout = () => Promise<void>
export interface AuthContext {
  create: Create
  forgotPassword: ForgotPassword
  deleteUser: Delete
  login: Login
  logout: Logout
  refresh: Refresh
  permissions?: null | Permissions
  resetPassword: ResetPassword
  setPermissions: (permissions: null | Permissions) => void
  setUser: (user: null | User) => void
  user?: null | User
  isLoading: boolean
}
