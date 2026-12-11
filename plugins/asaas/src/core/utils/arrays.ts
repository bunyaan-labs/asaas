/**
 * Returns a new array containing only the last N items of the input array.
 * If the array is shorter than max, it returns the original array.
 */
export const clampArray = <T>(items: T[], max: number): T[] => {
  if (items.length <= max) return items
  return items.slice(items.length - max)
}

/**
 * Normalizes a raw data point into a standard { key, views } object.
 */
export const normalizePoint = (key: unknown, views: unknown) => ({
  key: typeof key === 'string' ? key : '',
  views: Number(views ?? 0) || 0,
})

/**
 * Normalizes an unknown array into an array of { key, views } points.
 */
export const normalizeArray = (arr: unknown, keyField: string) => {
  if (!Array.isArray(arr)) return []
  return arr.map((x: any) => normalizePoint(x?.[keyField], x?.views)).filter((x) => x.key)
}
