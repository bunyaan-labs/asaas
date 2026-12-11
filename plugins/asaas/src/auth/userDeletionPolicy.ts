import type { CollectionConfig, Payload, TypeWithID } from 'payload'

type UserDeletionStrategy = 'anonymize' | 'delete' | 'keep' | 'reassign'

type LocalizedLabel = {
  ar: string
  en: string
}

type UserRelationField = {
  hasMany: boolean
  path: string
  unique: boolean
}

type ManagedCollectionDefinition = {
  allowedStrategies: UserDeletionStrategy[]
  defaultStrategy: UserDeletionStrategy
  labels: LocalizedLabel
  relationFields: UserRelationField[]
  slug: string
}

type RawPolicy = {
  collection?: string
  replacementUser?: string | TypeWithID | null
  strategy?: UserDeletionStrategy | null
}

type ResolvedPolicy = {
  collection: string
  replacementUserId?: string
  strategy: UserDeletionStrategy
}

const SYSTEM_COLLECTIONS = new Set(['accounts', 'sessions', 'users'])

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const toTitleCase = (slug: string) =>
  slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')

const getCollectionLabels = (collection: CollectionConfig): LocalizedLabel => {
  const singular = collection.labels?.singular

  if (singular && typeof singular === 'object' && 'en' in singular && 'ar' in singular) {
    return {
      en: String(singular.en || toTitleCase(collection.slug)),
      ar: String(singular.ar || singular.en || toTitleCase(collection.slug)),
    }
  }

  const fallback = toTitleCase(collection.slug)

  return {
    en: fallback,
    ar: fallback,
  }
}

const extractUserRelationFields = (
  fields: unknown[] | undefined,
  parentPath = '',
): UserRelationField[] => {
  if (!Array.isArray(fields)) {
    return []
  }

  return fields.flatMap((field): UserRelationField[] => {
    if (!isRecord(field)) {
      return []
    }

    const fieldType = typeof field.type === 'string' ? field.type : undefined
    const fieldName = typeof field.name === 'string' ? field.name : ''
    const nextPath = fieldName
      ? parentPath
        ? `${parentPath}.${fieldName}`
        : fieldName
      : parentPath

    const relationTo = field.relationTo
    const isUserRelationship =
      fieldType === 'relationship' &&
      (relationTo === 'users' || (Array.isArray(relationTo) && relationTo.includes('users')))

    const relationFields =
      isUserRelationship && nextPath
        ? [
            {
              path: nextPath,
              hasMany: field.hasMany === true,
              unique: field.unique === true,
            },
          ]
        : []

    const nestedFieldContainers: UserRelationField[] = []

    if (Array.isArray(field.fields)) {
      nestedFieldContainers.push(...extractUserRelationFields(field.fields, nextPath))
    }

    if (Array.isArray(field.tabs)) {
      for (const tab of field.tabs) {
        if (!isRecord(tab)) continue
        const tabName = typeof tab.name === 'string' ? tab.name : ''
        const tabPath = tabName ? (nextPath ? `${nextPath}.${tabName}` : tabName) : nextPath
        nestedFieldContainers.push(
          ...extractUserRelationFields(tab.fields as unknown[] | undefined, tabPath),
        )
      }
    }

    if (Array.isArray(field.blocks)) {
      for (const block of field.blocks) {
        if (!isRecord(block)) continue
        nestedFieldContainers.push(
          ...extractUserRelationFields(block.fields as unknown[] | undefined, nextPath),
        )
      }
    }

    return [...relationFields, ...nestedFieldContainers]
  })
}

export const getManagedUserCollections = (
  collections: CollectionConfig[] | undefined,
): ManagedCollectionDefinition[] => {
  if (!Array.isArray(collections)) {
    return []
  }

  return collections
    .filter((collection) => !SYSTEM_COLLECTIONS.has(collection.slug))
    .map((collection) => {
      const relationFields = extractUserRelationFields(collection.fields as unknown[] | undefined)

      if (!relationFields.length) {
        return null
      }

      return {
        slug: collection.slug,
        labels: getCollectionLabels(collection),
        relationFields,
        defaultStrategy: 'keep',
        allowedStrategies: ['keep', 'delete', 'anonymize', 'reassign'],
      }
    })
    .filter((value): value is ManagedCollectionDefinition => Boolean(value))
    .sort((a, b) => a.slug.localeCompare(b.slug))
}

export const getDefaultUserDeletionPolicies = (collections: CollectionConfig[] | undefined) =>
  getManagedUserCollections(collections).map((collection) => ({
    collection: collection.slug,
    strategy: collection.defaultStrategy,
  }))

export const mergeUserDeletionPoliciesWithCollections = ({
  collections,
  policies,
}: {
  collections: CollectionConfig[] | undefined
  policies: RawPolicy[] | null | undefined
}) => {
  const defaults = getDefaultUserDeletionPolicies(collections)
  const existingPolicies = Array.isArray(policies) ? policies : []
  const policyMap = new Map<string, RawPolicy>()

  for (const policy of existingPolicies) {
    if (!policy?.collection) {
      continue
    }

    policyMap.set(policy.collection, policy)
  }

  return defaults.map((defaultPolicy) => ({
    ...defaultPolicy,
    ...policyMap.get(defaultPolicy.collection),
  }))
}

const deleteSystemAuthRecords = async (payload: Payload, userId: string) => {
  for (const collection of ['accounts', 'sessions']) {
    if (!(collection in payload.collections)) {
      continue
    }

    const docs = await payload.find({
      collection: collection as keyof typeof payload.collections,
      depth: 0,
      limit: 200,
      overrideAccess: true,
      pagination: false,
      where: {
        user: {
          equals: userId,
        },
      },
    })

    for (const doc of docs.docs) {
      await payload.delete({
        collection: collection as keyof typeof payload.collections,
        where: {
          id: {
            equals: doc.id,
          },
        },
        overrideAccess: true,
      })
    }
  }
}

const getRelationshipId = (value: string | TypeWithID | null | undefined): string | undefined => {
  if (!value) return undefined
  if (typeof value === 'string') return value
  return value.id ? String(value.id) : undefined
}

const loadTargetUserId = async ({
  anonymousUser,
  deletedUserId,
  replacementUserId,
  strategy,
}: {
  anonymousUser?: string | TypeWithID | null
  deletedUserId: string
  replacementUserId?: string
  strategy: UserDeletionStrategy
}) => {
  if (strategy === 'reassign') {
    if (!replacementUserId) {
      throw new Error('A replacement user must be selected for reassign strategies.')
    }

    if (replacementUserId === deletedUserId) {
      throw new Error('Replacement user cannot be the same user being deleted.')
    }

    return replacementUserId
  }

  if (strategy === 'anonymize') {
    const anonymousUserId = getRelationshipId(anonymousUser)

    if (!anonymousUserId) {
      throw new Error('Please select an anonymous user in Auth Settings before deleting this user.')
    }

    if (anonymousUserId === deletedUserId) {
      throw new Error('Anonymous user cannot be the same user being deleted.')
    }

    return anonymousUserId
  }

  return undefined
}

export const normalizePolicies = ({
  collections,
  rawPolicies,
}: {
  collections: CollectionConfig[] | undefined
  rawPolicies: RawPolicy[] | null | undefined
}): ResolvedPolicy[] => {
  const managedCollections = getManagedUserCollections(collections)
  const managedCollectionMap = new Map(managedCollections.map((item) => [item.slug, item]))
  const overrides = new Map<string, RawPolicy>()

  for (const policy of rawPolicies || []) {
    if (!policy?.collection || !managedCollectionMap.has(policy.collection)) {
      continue
    }

    overrides.set(policy.collection, policy)
  }

  return managedCollections.map((definition) => {
    const override = overrides.get(definition.slug)
    const requestedStrategy = override?.strategy || definition.defaultStrategy
    const strategy = definition.allowedStrategies.includes(requestedStrategy)
      ? requestedStrategy
      : definition.defaultStrategy

    return {
      collection: definition.slug,
      strategy,
      replacementUserId: getRelationshipId(override?.replacementUser),
    }
  })
}

const deleteProfileAvatars = async (payload: Payload, docs: TypeWithID[]) => {
  if (!('profile-media' in payload.collections)) {
    return
  }

  const avatarIds = docs
    .map((doc) => getRelationshipId((doc as { avatar?: string | TypeWithID | null }).avatar))
    .filter((value): value is string => Boolean(value))

  for (const avatarId of avatarIds) {
    await payload.delete({
      collection: 'profile-media',
      id: avatarId,
      overrideAccess: true,
    })
  }
}

const deleteProfilesForUser = async ({ payload, userId }: { payload: Payload; userId: string }) => {
  if (!('profiles' in payload.collections)) {
    return
  }

  const profiles = await payload.find({
    collection: 'profiles',
    depth: 0,
    limit: 200,
    overrideAccess: true,
    pagination: false,
    where: {
      user: {
        equals: userId,
      },
    },
  })

  if (!profiles.docs.length) {
    return
  }

  await deleteProfileAvatars(payload, profiles.docs as TypeWithID[])

  await payload.delete({
    collection: 'profiles',
    where: {
      id: {
        in: profiles.docs.map((profile) => String(profile.id)),
      },
    },
    overrideAccess: true,
  })
}

const getValueAtPath = (value: unknown, path: string): unknown => {
  return path.split('.').reduce<unknown>((current, segment) => {
    if (!isRecord(current)) {
      return undefined
    }

    return current[segment]
  }, value)
}

const setValueAtPath = (target: Record<string, unknown>, path: string, value: unknown) => {
  const segments = path.split('.')
  let cursor: Record<string, unknown> = target

  for (const segment of segments.slice(0, -1)) {
    if (!isRecord(cursor[segment])) {
      cursor[segment] = {}
    }

    cursor = cursor[segment] as Record<string, unknown>
  }

  cursor[segments[segments.length - 1]] = value
}

const buildWhereClause = (relationFields: UserRelationField[], userId: string) => {
  if (relationFields.length === 1) {
    return {
      [relationFields[0].path]: {
        equals: userId,
      },
    }
  }

  return {
    or: relationFields.map((field) => ({
      [field.path]: {
        equals: userId,
      },
    })),
  }
}

const updateRelationValue = ({
  currentValue,
  deletedUserId,
  field,
  targetUserId,
}: {
  currentValue: unknown
  deletedUserId: string
  field: UserRelationField
  targetUserId: string
}) => {
  if (field.hasMany) {
    const currentValues = Array.isArray(currentValue) ? currentValue : []
    const normalizedValues = currentValues
      .map((item) => getRelationshipId(item as string | TypeWithID | null | undefined))
      .filter((value): value is string => Boolean(value))

    if (!normalizedValues.includes(deletedUserId)) {
      return undefined
    }

    const nextValues = normalizedValues.map((value) =>
      value === deletedUserId ? targetUserId : value,
    )

    return [...new Set(nextValues)]
  }

  const normalizedValue = getRelationshipId(currentValue as string | TypeWithID | null | undefined)

  if (normalizedValue !== deletedUserId) {
    return undefined
  }

  return targetUserId
}

const applyPolicy = async ({
  anonymousUser,
  collection,
  deletedUserId,
  payload,
  replacementUserId,
  strategy,
}: {
  anonymousUser?: string | TypeWithID | null
  collection: ManagedCollectionDefinition
  deletedUserId: string
  payload: Payload
  replacementUserId?: string
  strategy: UserDeletionStrategy
}) => {
  if (strategy === 'keep') {
    return
  }

  const docs = await payload.find({
    collection: collection.slug as keyof typeof payload.collections,
    depth: 0,
    limit: 500,
    overrideAccess: true,
    pagination: false,
    where: buildWhereClause(collection.relationFields, deletedUserId),
  })

  if (!docs.docs.length) {
    return
  }

  if (strategy === 'delete') {
    if (collection.slug === 'profiles') {
      await deleteProfilesForUser({
        payload,
        userId: deletedUserId,
      })
      return
    }

    for (const doc of docs.docs) {
      await payload.delete({
        collection: collection.slug as keyof typeof payload.collections,
        id: doc.id,
        overrideAccess: true,
      })
    }

    return
  }

  const targetUserId = await loadTargetUserId({
    anonymousUser,
    deletedUserId,
    replacementUserId,
    strategy,
  })

  if (!targetUserId) {
    return
  }

  for (const doc of docs.docs) {
    const data: Record<string, unknown> = {}

    for (const relationField of collection.relationFields) {
      const nextValue = updateRelationValue({
        currentValue: getValueAtPath(doc, relationField.path),
        deletedUserId,
        field: relationField,
        targetUserId,
      })

      if (typeof nextValue === 'undefined') {
        continue
      }

      setValueAtPath(data, relationField.path, nextValue)
    }

    if (!Object.keys(data).length) {
      continue
    }

    await payload.update({
      collection: collection.slug as keyof typeof payload.collections,
      id: doc.id,
      data,
      depth: 0,
      overrideAccess: true,
    })
  }
}

export const handleUserDeletionData = async ({
  payload,
  userId,
}: {
  payload: Payload
  userId: string
}) => {
  const authSettings = (await payload.findGlobal({
    slug: 'auth-settings',
    depth: 0,
    overrideAccess: true,
  })) as {
    userDeletionHandling?: {
      anonymousUser?: string | TypeWithID | null
      policies?: RawPolicy[] | null
    } | null
  }

  const managedCollections = getManagedUserCollections(payload.config.collections)
  const managedCollectionMap = new Map(managedCollections.map((item) => [item.slug, item]))
  const policies = normalizePolicies({
    collections: payload.config.collections,
    rawPolicies: authSettings.userDeletionHandling?.policies,
  })

  for (const policy of policies) {
    const definition = managedCollectionMap.get(policy.collection)

    if (!definition) {
      continue
    }

    await applyPolicy({
      payload,
      deletedUserId: userId,
      collection: definition,
      strategy: policy.strategy,
      replacementUserId: policy.replacementUserId,
      anonymousUser: authSettings.userDeletionHandling?.anonymousUser,
    })
  }

  await deleteSystemAuthRecords(payload, userId)
}
