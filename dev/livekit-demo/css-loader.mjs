import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const appRoot = path.dirname(fileURLToPath(import.meta.url))
const payloadConfigUrl = pathToFileURL(path.resolve(appRoot, 'src/payload.config.ts')).href

export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@payload-config') {
    return nextResolve(payloadConfigUrl, context)
  }
  if (
    specifier.endsWith('.css') ||
    specifier.endsWith('.scss') ||
    specifier.includes('.css?') ||
    specifier.includes('.scss?')
  ) {
    const resolved = await nextResolve(specifier, context)
    return {
      ...resolved,
      format: 'module',
      shortCircuit: true,
    }
  }
  return nextResolve(specifier, context)
}

export async function load(url, context, nextLoad) {
  if (
    url.endsWith('.css') ||
    url.endsWith('.scss') ||
    url.includes('.css') ||
    url.includes('.scss')
  ) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default new Proxy({}, { get: (_, prop) => prop });',
    }
  }
  return nextLoad(url, context)
}
