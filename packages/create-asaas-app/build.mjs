import path from 'node:path'
import { fileURLToPath } from 'node:url'
import esbuild from '../../node_modules/.pnpm/esbuild@0.28.1/node_modules/esbuild/lib/main.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

async function build() {
  await esbuild.build({
    entryPoints: [path.join(__dirname, 'src/index.ts')],
    bundle: true,
    platform: 'node',
    target: 'node18',
    format: 'esm',
    outfile: path.join(__dirname, 'dist/index.js'),
    banner: {
      js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);',
    },
    external: [
      'node:*',
    ],
    minify: false,
    sourcemap: false,
  })
  console.log('✅ create-asaas-app successfully bundled with esbuild!')
}

build().catch((err) => {
  console.error(err)
  process.exit(1)
})
