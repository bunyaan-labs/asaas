export const fetcher = async <T>(
  url: string,
  dataObjName?: string | null,
  body?: any,
  options?: RequestInit,
): Promise<T | null | undefined> => {
  const method = options?.method || 'GET'
  const fetchOptions: RequestInit = {
    method,
    ...(method !== 'GET' ? { body: JSON.stringify(body) } : {}),
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  }

  try {
    const response = await fetch(url, fetchOptions)

    const result = await response.json()

    if (result.errors) {
      throw new Error(result.errors[0].message)
    }
    if (response.ok) {
      if (dataObjName) {
        return result[dataObjName] as T
      }
      return result as T
    }
  } catch (error: unknown) {
    throw new Error(error as string)
  }
}

export default fetcher
