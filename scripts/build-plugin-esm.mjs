#!/usr/bin/env node

import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const repoRoot = resolve(__dirname, '..')
const pluginDir = process.cwd()
const srcDir = join(pluginDir, 'src')
const distDir = join(pluginDir, 'dist')

const copyAsaasStyles = process.argv.includes('--copy-asaas-styles')

const ASSET_EXTENSIONS = new Set([
  '.css',
  '.scss',
  '.sass',
  '.json',
  '.ejs',
  '.mjs',
  '.cjs',
  '.d.mts',
  '.d.cts',
  '.png',
  '.jpg',
  '.jpeg',
  '.svg',
  '.woff',
  '.woff2',
])

const NON_JS_EXTENSIONS = new Set([
  '.css',
  '.scss',
  '.sass',
  '.json',
  '.ejs',
  '.mjs',
  '.cjs',
  '.png',
  '.jpg',
  '.jpeg',
  '.svg',
  '.woff',
  '.woff2',
])

function findBinary(packageName, subpath) {
  const candidates = [
    join(pluginDir, 'node_modules', packageName, subpath),
    join(repoRoot, 'node_modules', packageName, subpath),
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }

  const pnpmDir = join(repoRoot, 'node_modules', '.pnpm')
  if (existsSync(pnpmDir)) {
    const prefix = packageName.replace('/', '+') + '@'
    for (const entry of readdirSync(pnpmDir)) {
      if (entry.startsWith(prefix)) {
        const candidate = join(pnpmDir, entry, 'node_modules', packageName, subpath)
        if (existsSync(candidate)) return candidate
      }
    }
  }

  throw new Error(`Unable to locate ${packageName}/${subpath}`)
}

function walkDir(dir, visitor) {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      walkDir(fullPath, visitor)
    } else if (entry.isFile()) {
      visitor(fullPath)
    }
  }
}

function isTestFile(relPath) {
  const norm = relPath.replace(/\\/g, '/')
  return (
    norm.includes('/__tests__/') ||
    norm.startsWith('__tests__/') ||
    norm.includes('/test/') ||
    norm.startsWith('test/') ||
    /\.(test|spec)\.[^.]+$/.test(norm)
  )
}

function readTsConfigJson(filePath) {
  const tsEntry = findBinary('typescript', 'lib/typescript.js')
  const require = createRequire(import.meta.url)
  const ts = require(tsEntry)
  const result = ts.readConfigFile(filePath, (p) => readFileSync(p, 'utf8'))
  if (result.error) {
    throw new Error(`Failed to parse ${filePath}: ${ts.flattenDiagnosticMessageText(result.error.messageText, '\n')}`)
  }
  return result.config
}

function buildResolvedTsConfigPaths(tsconfigPath) {
  const seen = new Set()
  const merged = { compilerOptions: {} }

  function mergeConfig(filePath) {
    const abs = resolve(filePath)
    if (seen.has(abs) || !existsSync(abs)) return
    seen.add(abs)
    const cfg = readTsConfigJson(abs)
    if (cfg.extends) {
      const parentPath = resolve(dirname(abs), cfg.extends.endsWith('.json') ? cfg.extends : `${cfg.extends}.json`)
      mergeConfig(parentPath)
    }
    if (cfg.compilerOptions) {
      merged.compilerOptions = {
        ...merged.compilerOptions,
        ...cfg.compilerOptions,
      }
    }
  }

  mergeConfig(tsconfigPath)
  return merged
}

/**
 * Extract leading directive ('use client' or 'use server') from JS/TS source,
 * skipping comments, blank lines, and /// <reference> directives.
 */
function getLeadingDirective(source) {
  let i = 0
  const len = source.length

  while (i < len) {
    // Skip whitespace
    while (i < len && /\s/.test(source[i])) i++
    if (i >= len) break

    // Skip line comments
    if (source[i] === '/' && source[i + 1] === '/') {
      while (i < len && source[i] !== '\n') i++
      continue
    }

    // Skip block comments
    if (source[i] === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2)
      if (end === -1) break
      i = end + 2
      continue
    }

    // Check for directive string literal
    const quote = source[i]
    if (quote === "'" || quote === '"') {
      const end = source.indexOf(quote, i + 1)
      if (end === -1) break
      const literal = source.slice(i + 1, end)
      if (literal === 'use client' || literal === 'use server') {
        return literal
      }
      // Keep scanning if it's e.g. "use strict"
      if (literal === 'use strict') {
        i = end + 1
        if (source[i] === ';') i++
        continue
      }
    }

    break
  }

  return null
}

function resolveRelativeExtension(jsFilePath, specifier) {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
    return specifier
  }

  // Undo erroneous `.js` appended by tsc-alias onto non-JS asset extensions (e.g. `.css.js`)
  for (const nonJsExt of NON_JS_EXTENSIONS) {
    if (specifier.endsWith(`${nonJsExt}.js`)) {
      return specifier.slice(0, -3)
    }
  }

  // Already has a known extension
  const knownExts = ['.js', '.mjs', '.cjs', ...NON_JS_EXTENSIONS]
  if (knownExts.some((ext) => specifier.endsWith(ext))) {
    return specifier
  }

  const baseDir = dirname(jsFilePath)
  const targetBase = resolve(baseDir, specifier)

  if (existsSync(targetBase + '.js') && statSync(targetBase + '.js').isFile()) {
    return specifier + '.js'
  }
  if (existsSync(join(targetBase, 'index.js')) && statSync(join(targetBase, 'index.js')).isFile()) {
    return specifier.replace(/\/$/, '') + '/index.js'
  }
  if (existsSync(targetBase + '.mjs') && statSync(targetBase + '.mjs').isFile()) {
    return specifier + '.mjs'
  }
  if (existsSync(targetBase + '.cjs') && statSync(targetBase + '.cjs').isFile()) {
    return specifier + '.cjs'
  }

  return specifier
}

function fixRelativeImportsInDist() {
  const importExportRe = /((?:from|import)\s*\(\s*|from\s+|import\s+)(['"])([^'"]+)\2/g

  walkDir(distDir, (filePath) => {
    if (!filePath.endsWith('.js') && !filePath.endsWith('.d.ts')) return

    const original = readFileSync(filePath, 'utf8')
    const updated = original.replace(importExportRe, (full, prefix, quote, spec) => {
      if (!spec.startsWith('./') && !spec.startsWith('../')) {
        return full
      }
      const nextSpec = filePath.endsWith('.js')
        ? resolveRelativeExtension(filePath, spec)
        : stripBrokenNonJsExtension(spec)
      return `${prefix}${quote}${nextSpec}${quote}`
    })

    if (updated !== original) {
      writeFileSync(filePath, updated, 'utf8')
    }
  })
}

function stripBrokenNonJsExtension(specifier) {
  for (const nonJsExt of NON_JS_EXTENSIONS) {
    if (specifier.endsWith(`${nonJsExt}.js`)) {
      return specifier.slice(0, -3)
    }
  }
  return specifier
}

function copyRuntimeAssets() {
  walkDir(srcDir, (srcFile) => {
    const rel = relative(srcDir, srcFile)
    if (isTestFile(rel)) return
    const name = rel.toLowerCase()
    if (name.endsWith('stylemock.js')) return

    const matchesAsset =
      ASSET_EXTENSIONS.has(extname(name)) ||
      name.endsWith('.d.mts') ||
      name.endsWith('.d.cts')

    if (!matchesAsset) return

    const destFile = join(distDir, rel)
    mkdirSync(dirname(destFile), { recursive: true })
    copyFileSync(srcFile, destFile)
  })
}

function copyAsaasThemeStyles() {
  const globalsSrc = join(srcDir, 'theme', 'asaas-globals.css')
  if (existsSync(globalsSrc)) {
    let css = readFileSync(globalsSrc, 'utf8')
    css = css
      .replace(/^@source\s+['"]\.\.\/['"];/m, "@source './';")
      .replace(/^@source\s+['"]\.\.\/\.\.\/\.\.\/plugins['"];/m, "@source '../../';")
    writeFileSync(join(distDir, 'globals.css'), css, 'utf8')
  }

  // Build self-contained dist/admin.scss by inlining the 4 admin stylesheets
  // so Turbopack/sass-loader never has to resolve sub-@use across .pnpm symlinks.
  const adminScssParts = [
    join(srcDir, 'theme', 'admin', 'asaas-custom.scss'),
    join(srcDir, 'theme', 'admin', 'asaas-icons.scss'),
    join(srcDir, 'theme', 'admin', 'widgets.scss'),
    join(srcDir, 'ecommerce', 'admin', 'bulk-editor', 'bulk-editor.scss'),
  ]
  const combinedAdminScss = adminScssParts
    .filter((partPath) => existsSync(partPath))
    .map((partPath) => readFileSync(partPath, 'utf8'))
    .join('\n\n')
  if (combinedAdminScss) {
    writeFileSync(join(distDir, 'admin.scss'), combinedAdminScss, 'utf8')
  }

  const themeDir = join(srcDir, 'theme')
  const stylesOutDir = join(distDir, 'styles')
  if (existsSync(themeDir)) {
    walkDir(themeDir, (srcFile) => {
      const ext = extname(srcFile).toLowerCase()
      if (ext !== '.css' && ext !== '.scss') return
      const rel = relative(themeDir, srcFile)
      const destFile = join(stylesOutDir, rel)
      mkdirSync(dirname(destFile), { recursive: true })
      copyFileSync(srcFile, destFile)
    })
  }
}

function collectExportTargets(node, out = []) {
  if (typeof node === 'string') {
    out.push(node)
  } else if (node && typeof node === 'object') {
    for (const val of Object.values(node)) {
      collectExportTargets(val, out)
    }
  }
  return out
}

function verifyBuild(pkgJson) {
  const errors = []

  // 1. Verify 1:1 directive preservation between src/ and dist/
  walkDir(srcDir, (srcFile) => {
    const rel = relative(srcDir, srcFile)
    if (isTestFile(rel)) return
    if (!srcFile.endsWith('.ts') && !srcFile.endsWith('.tsx')) return
    if (srcFile.endsWith('.d.ts')) return

    const distJs = join(distDir, rel.replace(/\.tsx?$/, '.js'))
    if (!existsSync(distJs)) {
      errors.push(`Missing compiled JS output for ${rel}: expected ${relative(pluginDir, distJs)}`)
      return
    }

    const srcDirective = getLeadingDirective(readFileSync(srcFile, 'utf8'))
    const distDirective = getLeadingDirective(readFileSync(distJs, 'utf8'))

    if (srcDirective !== distDirective) {
      errors.push(
        `Directive mismatch in ${relative(pluginDir, distJs)}: src had ${srcDirective ?? 'none'}, dist had ${distDirective ?? 'none'}`,
      )
    }
  })

  // 2. Verify no leftover internal aliases, /src/ relative leaks, or broken .css.js/.json.js imports in dist/**/*.js
  const badAliasRe = /(?:from|import)\s*\(?\s*['"](?:@\/|@asaas\/)/
  const badSrcRelRe = /(?:from|import)\s*\(?\s*['"]\.\.?\/[^'"]*\/src\//
  const badAssetRe = /\.(?:css|scss|sass|json|ejs)\.js['"]/
  walkDir(distDir, (distFile) => {
    if (!distFile.endsWith('.js')) return
    const raw = readFileSync(distFile, 'utf8')
    const codeOnly = raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
    if (badAliasRe.test(codeOnly)) {
      errors.push(`Unresolved internal alias in ${relative(pluginDir, distFile)}`)
    }
    if (badSrcRelRe.test(codeOnly)) {
      errors.push(`Relative import pointing into /src/ in ${relative(pluginDir, distFile)}`)
    }
    if (badAssetRe.test(codeOnly)) {
      errors.push(`Broken non-JS extension rewrite in ${relative(pluginDir, distFile)}`)
    }
  })

  // 3. Verify all non-wildcard publishConfig.exports targets exist
  const pubExports = pkgJson.publishConfig?.exports
  if (pubExports) {
    for (const [subpath, target] of Object.entries(pubExports)) {
      const targets = collectExportTargets(target)
      for (const relTarget of targets) {
        if (relTarget.includes('*')) continue
        const absTarget = resolve(pluginDir, relTarget)
        if (!existsSync(absTarget)) {
          errors.push(`publishConfig.exports["${subpath}"] target missing: ${relTarget}`)
        }
      }
    }
  }

  if (pkgJson.publishConfig?.main && !existsSync(resolve(pluginDir, pkgJson.publishConfig.main))) {
    errors.push(`publishConfig.main missing: ${pkgJson.publishConfig.main}`)
  }
  if (pkgJson.publishConfig?.types && !existsSync(resolve(pluginDir, pkgJson.publishConfig.types))) {
    errors.push(`publishConfig.types missing: ${pkgJson.publishConfig.types}`)
  }

  if (errors.length > 0) {
    console.error(`\n❌ Bundleless ESM build verification failed for ${pkgJson.name}:`)
    for (const err of errors.slice(0, 40)) {
      console.error(`  - ${err}`)
    }
    if (errors.length > 40) {
      console.error(`  ... and ${errors.length - 40} more errors.`)
    }
    process.exit(1)
  }
}

function runChecked(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  if (result.error) {
    process.stderr.write(`${result.error.message}\n`)
    process.exit(1)
  }

  if (result.status !== 0) {
    if (result.stdout) process.stderr.write(result.stdout)
    if (result.stderr) process.stderr.write(result.stderr)
    process.stderr.write(`Command failed (${result.status}): ${command} ${args.join(' ')}\n`)
    process.exit(result.status ?? 1)
  }

  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
}

function main() {
  const pkgJsonPath = join(pluginDir, 'package.json')
  const pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8'))
  const tsconfigBuildPath = join(pluginDir, 'tsconfig.build.json')

  if (!existsSync(tsconfigBuildPath)) {
    throw new Error(`Missing tsconfig.build.json in ${pluginDir}`)
  }

  const tscBin = findBinary('typescript', 'bin/tsc')
  const tscAliasBin = findBinary('tsc-alias', 'dist/bin/index.js')

  console.log(`🔨 Building ${pkgJson.name} (bundleless 1:1 ESM)...`)
  rmSync(distDir, { recursive: true, force: true })

  // 1. Compile TypeScript 1:1 into dist/
  runChecked(process.execPath, [tscBin, '-p', 'tsconfig.build.json'], pluginDir)

  // 2. Copy runtime non-TS assets before tsc-alias so .mjs/.json/.css/.scss exist in dist/
  copyRuntimeAssets()

  // 3. Rewrite ONLY internal source path aliases (@/*, @asaas/*) and resolve full ESM extensions.
  //    Filter out external package path overrides (like @payloadcms/ui -> ../../dev/asaas-demo/...)
  //    so tsc-alias never rewrites npm imports into relative monorepo paths.
  const resolvedConfig = buildResolvedTsConfigPaths(tsconfigBuildPath)
  const rawPaths = resolvedConfig.compilerOptions.paths || {}
  const internalPaths = {}
  for (const [alias, targets] of Object.entries(rawPaths)) {
    if (!Array.isArray(targets)) continue
    const srcTargets = targets.filter((t) => t.startsWith('./src') || t.startsWith('src'))
    if (srcTargets.length > 0) {
      internalPaths[alias] = srcTargets
    }
  }

  const tempAliasConfigPath = join(pluginDir, '.tsconfig.tsc-alias.tmp.json')
  try {
    writeFileSync(
      tempAliasConfigPath,
      JSON.stringify(
        {
          extends: './tsconfig.build.json',
          compilerOptions: {
            paths: internalPaths,
          },
        },
        null,
        2,
      ),
      'utf8',
    )

    runChecked(
      process.execPath,
      [tscAliasBin, '-p', '.tsconfig.tsc-alias.tmp.json', '--resolve-full-paths'],
      pluginDir,
    )
  } finally {
    rmSync(tempAliasConfigPath, { force: true })
  }

  // 4. Copy Asaas theme exports if requested
  if (copyAsaasStyles || pkgJson.name === '@bunyaan/asaas') {
    copyAsaasThemeStyles()
  }

  // 5. Fix any relative extensions (undo .css.js, resolve extensionless side-effect imports)
  fixRelativeImportsInDist()

  // 6. Verify directives, imports, and publishConfig.exports targets
  verifyBuild(pkgJson)

  console.log(`✅ Built and verified ${pkgJson.name}`)
}

main()
