import type { MetricCollectorDefinition } from '../types'

const collectorRegistry = new Map<string, MetricCollectorDefinition>()

export function registerMetricCollector(collector: MetricCollectorDefinition): void {
  collectorRegistry.set(collector.id, collector)
}

export function unregisterMetricCollector(id: string): void {
  collectorRegistry.delete(id)
}

export function getRegisteredMetricCollectors(): MetricCollectorDefinition[] {
  return Array.from(collectorRegistry.values())
}

export function clearMetricCollectors(): void {
  collectorRegistry.clear()
}
