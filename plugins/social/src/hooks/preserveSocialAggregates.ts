import type { CollectionBeforeChangeHook } from 'payload'

/**
 * beforeChange hook (on target collections): makes the injected `social`
 * aggregate group effectively read-only at the API level.
 *
 * The group fields are marked `admin.readOnly`, but that only affects the
 * admin UI — any `update` operation (admin panel save, REST, Local API) can
 * still write or clear the group.
 *
 * The plugin's own aggregate maintenance (the toggle endpoints and the
 * recalculate hooks) always updates target documents with
 * `context: { skipSocialHooks: true }`, so this hook uses that flag as the
 * signal to let legitimate aggregate writes through. Any other update has
 * its incoming `social` data discarded in favour of the stored values.
 */
export const createPreserveSocialAggregates = (): CollectionBeforeChangeHook => {
  return ({ context, data, operation, originalDoc }) => {
    if (operation !== 'update' || !data) {
      return data
    }

    // Plugin-internal aggregate write — allow through
    if ((context as Record<string, unknown> | undefined)?.skipSocialHooks) {
      return data
    }

    if (originalDoc?.social) {
      // Preserve the stored aggregates — they are maintained exclusively by
      // the plugin's endpoints and hooks.
      data.social = originalDoc.social
    } else if ('social' in data) {
      // Document predates the aggregate fields — strip any incoming data so
      // the group can't be set arbitrarily outside the plugin.
      delete data.social
    }

    return data
  }
}
