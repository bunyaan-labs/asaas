'use client'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select'
import { useLocale } from '../../hooks/useLocale'

export type CategoryOption = { id: string; title: string }

export interface CategoryFilterProps {
  categories: CategoryOption[]
  placeholder?: string
}

export function CategoryFilter({
  categories,
  placeholder = 'All Categories',
}: CategoryFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { dir } = useLocale()

  const currentCategory = searchParams.get('category') || 'all'

  const handleValueChange = (val: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (val && val !== 'all') {
      params.set('category', val)
    } else {
      params.delete('category')
    }

    const qs = params.toString()
    router.replace(`${pathname}${qs ? `?${qs}` : ''}`, { scroll: false })
  }

  if (!categories || categories.length === 0) return null

  return (
    <div dir={dir}>
      <Select value={currentCategory} onValueChange={handleValueChange}>
        <SelectTrigger className="w-full sm:w-[220px]">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{placeholder}</SelectItem>
          {categories.map((cat) => (
            <SelectItem key={cat.id} value={cat.id}>
              {cat.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
