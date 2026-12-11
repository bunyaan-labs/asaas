'use client'

import * as React from 'react'
import dynamicIconImports from 'lucide-react/dist/esm/dynamicIconImports.mjs'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  ArrowDownRight,
  Award,
  BadgeCheck,
  Bell,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Boxes,
  Building,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ChevronsUpDown,
  ChevronUp,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleDot,
  CircleHelp,
  CircleX,
  Clock,
  Code,
  Code2,
  Coffee,
  Compass,
  Copy,
  Cpu,
  CreditCard,
  Database,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Flame,
  Folder,
  FolderPlus,
  FolderTree,
  Gift,
  Globe,
  Hammer,
  Heart,
  HeartHandshake,
  House,
  Image as ImageIcon,
  Info,
  Key,
  KeyRound,
  Laptop,
  Layers,
  Lightbulb,
  Link as LinkIconLucide,
  Link2,
  ListChecks,
  Loader,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquare,
  Minus,
  Moon,
  MoreHorizontal,
  MousePointerClick,
  Package,
  PackageOpen,
  Paperclip,
  Pause,
  Pencil,
  Phone,
  Play,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  StarOff,
  Sun,
  Sunset,
  Tag,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Truck,
  Undo2,
  Upload,
  User,
  UserCheck,
  UserPlus,
  Users,
  Video,
  WandSparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react'

export interface AsaasIconProps {
  type?: 'none' | 'media' | 'name' | null
  media?: string | { id?: string | number; url?: string | null; filename?: string | null; alt?: string | null } | null
  name?: string | null
  color?: string | null
  className?: string
  style?: React.CSSProperties
}

type IconComponent = React.ComponentType<{ className?: string; style?: React.CSSProperties }>

/**
 * Static icon registry — **never** whole-icon-set imports.
 *
 * ⚠️ Performance contract: this file must not import from `react-icons/<set>`.
 * `react-icons@5` ships only per-set index files (e.g. `lu/index.js` = 809 KB,
 * `pi/index.js` ≈ 10 MB in dev), so every whole-set import becomes a multi-megabyte
 * client chunk that is not tree-shaken in dev — the cause of the `/admin`
 * "Aw, Snap! Out of Memory" crash. Icons come from `lucide-react` instead, which
 * ships one tiny module per icon and tree-shakes in dev as well.
 *
 * Keys cover every name form stored in content or used in this workspace:
 * - the canonical `Lu*` names (legacy `react-icons/lu`),
 * - bare `lucide-react` names (`Star`),
 * - a handful of legacy aliases from other react-icons families that appear in
 *   existing CMS values (e.g. `MdMenu`, `IoHome`, `CiCircleMore`).
 *
 * Unknown names render nothing (never a set download). Server-side rendering of
 * arbitrary icon names is the documented follow-up (`docs/` — dev bundle report).
 */
const ICONS: Record<string, IconComponent> = {
  ArrowDown,
  ArrowLeft,
  LuArrowLeft: ArrowLeft,
  ArrowRight,
  LuArrowRight: ArrowRight,
  ArrowUp,
  ArrowUpDown,
  LuArrowUpDown: ArrowUpDown,
  ArrowUpRight,
  ArrowDownRight,
  Award,
  BadgeCheck,
  Bell,
  Bookmark,
  LuBookmark: Bookmark,
  BookmarkCheck,
  LuBookmarkCheck: BookmarkCheck,
  BookOpen,
  Boxes,
  LuBoxes: Boxes,
  Building,
  LuBuilding: Building,
  Calendar,
  LuCalendar: Calendar,
  CalendarCheck,
  LuCalendarCheck: CalendarCheck,
  CalendarDays,
  LuCalendarDays: CalendarDays,
  CalendarOff,
  LuCalendarOff: CalendarOff,
  Check,
  LuCheck: Check,
  CheckCircle: CircleCheck,
  CheckCircle2: CircleCheck,
  ChevronDown,
  LuChevronDown: ChevronDown,
  ChevronLeft,
  LuChevronLeft: ChevronLeft,
  ChevronRight,
  LuChevronRight: ChevronRight,
  ChevronsRight,
  ChevronsUpDown,
  LuChevronsUpDown: ChevronsUpDown,
  ChevronUp,
  LuChevronUp: ChevronUp,
  Circle,
  LuCircle: Circle,
  CircleAlert,
  AlertCircle: CircleAlert,
  LuCircleAlert: CircleAlert,
  CircleCheck,
  LuCircleCheck: CircleCheck,
  CircleDot,
  LuCircleDot: CircleDot,
  CircleHelp,
  HelpCircle: CircleHelp,
  CircleX,
  LuCircleX: CircleX,
  Clock,
  LuClock: Clock,
  Code,
  Code2,
  Coffee,
  LuCoffee: Coffee,
  Compass,
  Copy,
  LuCopy: Copy,
  Cpu,
  CreditCard,
  LuCreditCard: CreditCard,
  Database,
  DollarSign,
  LuDollarSign: DollarSign,
  Download,
  ExternalLink,
  LuExternalLink: ExternalLink,
  Eye,
  FileText,
  LuFileText: FileText,
  Filter,
  LuFilter: Filter,
  Flame,
  Folder,
  LuFolder: Folder,
  FolderPlus,
  LuFolderPlus: FolderPlus,
  FolderTree,
  LuFolderTree: FolderTree,
  Gift,
  Globe,
  LuGlobe: Globe,
  Hammer,
  Heart,
  LuHeart: Heart,
  HeartHandshake,
  Home: House,
  House,
  LuHouse: House,
  Image: ImageIcon,
  LuImage: ImageIcon,
  Info,
  LuInfo: Info,
  Key,
  KeyRound,
  Laptop,
  LuLaptop: Laptop,
  Layers,
  LuLayers: Layers,
  Lightbulb,
  Link: LinkIconLucide,
  LinkIcon: LinkIconLucide,
  Link2,
  ListChecks,
  Loader,
  LuLoader: Loader,
  Lock,
  LuLock: Lock,
  LogOut,
  LuLogOut: LogOut,
  Mail,
  LuMail: Mail,
  MapPin,
  LuMapPin: MapPin,
  Menu,
  LuMenu: Menu,
  MdMenu: Menu,
  MessageCircle,
  MessageSquare,
  Minus,
  LuMinus: Minus,
  Moon,
  LuMoon: Moon,
  MoreHorizontal,
  LuMoreHorizontal: MoreHorizontal,
  CiCircleMore: MoreHorizontal,
  MousePointerClick,
  Package,
  LuPackage: Package,
  PackageOpen,
  LuPackageOpen: PackageOpen,
  Paperclip,
  Pause,
  Pencil,
  LuPencil: Pencil,
  Phone,
  LuPhone: Phone,
  Play,
  Plus,
  LuPlus: Plus,
  Printer,
  LuPrinter: Printer,
  Receipt,
  LuReceipt: Receipt,
  RefreshCw,
  LuRefreshCw: RefreshCw,
  Rocket,
  RotateCcw,
  LuRotateCcw: RotateCcw,
  Search,
  LuSearch: Search,
  Send,
  Settings,
  Share2,
  Share: Share2,
  LuShare2: Share2,
  Shield,
  ShieldCheck,
  LuShieldCheck: ShieldCheck,
  Shirt,
  LuShirt: Shirt,
  ShoppingBag,
  LuShoppingBag: ShoppingBag,
  ShoppingCart,
  LuShoppingCart: ShoppingCart,
  Sliders: SlidersHorizontal,
  SlidersHorizontal,
  LuSlidersHorizontal: SlidersHorizontal,
  Smartphone,
  LuSmartphone: Smartphone,
  Sparkles,
  LuSparkles: Sparkles,
  Star,
  LuStar: Star,
  StarOff,
  LuStarOff: StarOff,
  Sun,
  LuSun: Sun,
  Sunset,
  LuSunset: Sunset,
  Tag,
  LuTag: Tag,
  Terminal,
  ThumbsDown,
  LuThumbsDown: ThumbsDown,
  ThumbsUp,
  LuThumbsUp: ThumbsUp,
  Trash: Trash2,
  Trash2,
  LuTrash2: Trash2,
  Truck,
  LuTruck: Truck,
  Undo2,
  LuUndo2: Undo2,
  Upload,
  User,
  LuUser: User,
  UserCheck,
  LuUserCheck: UserCheck,
  UserPlus,
  Users,
  LuUsers: Users,
  Video,
  Wand2: WandSparkles,
  WandSparkles,
  Wrench,
  X,
  LuX: X,
  Zap,
  LuZap: Zap,

  // Legacy aliases from other react-icons families commonly stored in CMS values
  IoHome: House,
  IoGlobeOutline: Globe,
}

const NORMALIZED_ICONS: Record<string, IconComponent> = Object.entries(ICONS).reduce<
  Record<string, IconComponent>
>((acc, [key, icon]) => {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (normalized && !acc[normalized]) {
    acc[normalized] = icon
  }
  return acc
}, {})

const DYNAMIC_ICON_KEYS: Record<string, string> = Object.keys(dynamicIconImports).reduce<
  Record<string, string>
>((acc, kebabKey) => {
  const normalized = kebabKey.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (normalized && !acc[normalized]) {
    acc[normalized] = kebabKey
  }
  return acc
}, {})

const dynamicComponentCache = new Map<string, IconComponent>()

function getLookupCandidates(rawName: string): string[] {
  const strippedJsx = rawName
    .trim()
    .replace(/^<\s*([A-Za-z0-9_:-]+)[^>]*\/?>$/, '$1')
    .replace(/^<\s*|\s*\/?>$/g, '')
    .trim()
  if (!strippedJsx) return []

  const withoutNamespace = strippedJsx.replace(/^(lucide:|lucide-)/i, '').replace(/^Lucide(?=[A-Z-])/, '')
  const candidates = new Set<string>()
  const addCandidate = (value: string) => {
    const normalized = value.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (normalized) candidates.add(normalized)
  }

  addCandidate(strippedJsx)
  addCandidate(withoutNamespace)
  addCandidate(withoutNamespace.replace(/Icon$/, ''))

  const withoutPrefix = withoutNamespace.replace(/^(Lu|Fi|Hi2?|Fa6?|Md|Io5?)(?=[A-Z-])/, '')
  addCandidate(withoutPrefix)
  addCandidate(withoutPrefix.replace(/Icon$/, ''))

  return Array.from(candidates)
}

/** Resolves a statically bundled icon component by name without pulling extra chunks. */
export function getAsaasIconComponent(name?: string | null): IconComponent | null {
  if (!name) return null
  const trimmed = name.trim()
  if (!trimmed) return null

  if (ICONS[trimmed]) return ICONS[trimmed]

  for (const candidate of getLookupCandidates(trimmed)) {
    if (NORMALIZED_ICONS[candidate]) return NORMALIZED_ICONS[candidate]
  }
  return null
}

/** Resolves any Lucide icon name (all ~2,000+ dynamicIconImports entries) to its canonical kebab-case key. */
export function getDynamicLucideIconKey(name?: string | null): string | null {
  if (!name) return null
  const trimmed = name.trim()
  if (!trimmed) return null

  if (trimmed in dynamicIconImports) return trimmed

  for (const candidate of getLookupCandidates(trimmed)) {
    if (DYNAMIC_ICON_KEYS[candidate]) return DYNAMIC_ICON_KEYS[candidate]
  }
  return null
}

/** Returns true when an icon name matches either the static registry or any Lucide icon module. */
export function hasAsaasIcon(name?: string | null): boolean {
  return Boolean(getAsaasIconComponent(name) || getDynamicLucideIconKey(name))
}

const DynamicLucideIcon: React.FC<{
  iconKey: string
  className?: string
  style?: React.CSSProperties
}> = ({ iconKey, className, style }) => {
  const [LoadedIcon, setLoadedIcon] = React.useState<IconComponent | null>(
    () => dynamicComponentCache.get(iconKey) ?? null,
  )

  React.useEffect(() => {
    const cached = dynamicComponentCache.get(iconKey)
    if (cached) {
      setLoadedIcon(() => cached)
      return
    }
    setLoadedIcon(null)

    let cancelled = false
    const loader = dynamicIconImports[iconKey]
    if (!loader) return

    loader()
      .then((mod) => {
        if (cancelled || !mod?.default) return
        dynamicComponentCache.set(iconKey, mod.default)
        setLoadedIcon(() => mod.default)
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [iconKey])

  if (!LoadedIcon) {
    return <span className={className} style={style} aria-hidden="true" />
  }

  return <LoadedIcon className={className} style={style} />
}

export const AsaasIcon = React.memo<AsaasIconProps>(
  ({ type, media, name, color, className, style }) => {
    const effectiveType = type || (media ? 'media' : name ? 'name' : 'none')
    if (effectiveType === 'none') return null

    if (effectiveType === 'media' && media) {
      const url = typeof media === 'string' ? media : media.url
      const alt = typeof media === 'object' && media ? media.alt || 'icon' : 'icon'
      if (!url) return null
      return (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={url}
          alt={alt}
          className="w-[1.25em] h-[1.25em] object-contain shrink-0"
          aria-hidden="true"
        />
      )
    }

    if (effectiveType === 'name') {
      const Icon = getAsaasIconComponent(name)
      const iconStyle = color ? { ...style, color } : style
      if (Icon) {
        return <Icon className={className} style={iconStyle} />
      }
      const dynamicKey = getDynamicLucideIconKey(name)
      if (dynamicKey) {
        return <DynamicLucideIcon iconKey={dynamicKey} className={className} style={iconStyle} />
      }
      return null
    }

    return null
  },
)

AsaasIcon.displayName = 'AsaasIcon'
