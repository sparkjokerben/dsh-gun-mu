#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const packageDir = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const problems = []

async function readText(name) {
  try {
    return await readFile(join(packageDir, name), 'utf8')
  } catch (error) {
    problems.push(`${name} is missing or unreadable: ${error.message}`)
    return undefined
  }
}

let manifest = {}
try {
  manifest = JSON.parse((await readText('package.json')) ?? '{}')
} catch (error) {
  problems.push(`package.json is invalid: ${error.message}`)
}

if (manifest.name !== '@gooftoken/dsh-gun-mu') problems.push(`unexpected package name: ${String(manifest.name)}`)
if (!/^\d+\.\d+\.\d+/.test(manifest.version)) problems.push(`unexpected version: ${String(manifest.version)}`)
if (manifest.license !== 'Apache-2.0') problems.push('license must be Apache-2.0')
if (manifest.dsh?.bundle?.patch !== './cordis.patch.yml') problems.push('dsh.bundle.patch must be "./cordis.patch.yml"')
if (manifest.icon !== './assets/icon.jpg' || manifest.exports?.['./icon'] !== './assets/icon.jpg') {
  problems.push('icon must point at assets/icon.jpg')
}
if (manifest.exports?.['.'] !== './src/index.js') problems.push('the plugin entry must be exported at "."')

const entry = await readText('src/index.js')
if (entry !== undefined) {
  const plugin = await import(pathToFileURL(join(packageDir, 'src/index.js')).href)
  if (typeof plugin.apply !== 'function') problems.push('apply must be exported')
  if (plugin.name !== 'dsh-gun-mu') problems.push(`unexpected plugin name: ${String(plugin.name)}`)
  if (!Array.isArray(plugin.inject) || plugin.inject.length !== 1 || plugin.inject[0] !== 'systemPrompt') {
    problems.push('inject must be ["systemPrompt"]')
  }
  if (typeof plugin.PROMPT_TEXT !== 'string' || !plugin.PROMPT_TEXT.includes('「棍母」「棍木」等同音词汇与「滚木」含义相同。')) {
    problems.push('PROMPT_TEXT must contain the fixed gun-mu sentence')
  }
  if (plugin.Config !== undefined) problems.push('this plugin must not expose configuration')
}

const patch = await readText('cordis.patch.yml')
if (patch !== undefined && (!patch.includes('id: dsh-gun-mu') || !patch.includes("name: '@gooftoken/dsh-gun-mu'"))) {
  problems.push('cordis.patch.yml must insert id dsh-gun-mu with the package entry')
}

const releaseWorkflow = await readText('.github/workflows/release.yml')
if (releaseWorkflow !== undefined) {
  if (!releaseWorkflow.includes('id-token: write')) problems.push('.github/workflows/release.yml must enable GitHub OIDC')
  if (!releaseWorkflow.includes('npm run test:run') || !releaseWorkflow.includes('npm run test:dist')) {
    problems.push('.github/workflows/release.yml must run package tests and distribution smoke')
  }
  if (!releaseWorkflow.includes('@gooftoken/dsh-gun-mu') || !releaseWorkflow.includes('npm publish --access public')) {
    problems.push('.github/workflows/release.yml must publish this package publicly')
  }
}

for (const locale of ['en', 'zh']) {
  const name = `locale/${locale}.json`
  const text = await readText(name)
  if (text === undefined) continue
  try {
    const meta = JSON.parse(text).meta ?? {}
    if (typeof meta.title !== 'string' || meta.title.trim() === '') problems.push(`${name}: meta.title must be non-empty`)
    if (typeof meta.description !== 'string' || meta.description.trim() === '') problems.push(`${name}: meta.description must be non-empty`)
    if (meta.detail !== undefined) problems.push(`${name}: meta.detail is not used without a feature image`)
  } catch (error) {
    problems.push(`${name} is invalid: ${error.message}`)
  }
}

try {
  const iconPath = join(packageDir, 'assets/icon.jpg')
  const icon = await readFile(iconPath)
  if (icon.length > 256 * 1024) problems.push(`assets/icon.jpg is too large: ${icon.length} bytes`)
  if (icon.length < 4 || icon[0] !== 0xff || icon[1] !== 0xd8 || icon.at(-2) !== 0xff || icon.at(-1) !== 0xd9) {
    problems.push('assets/icon.jpg must be a valid JPEG image')
  }
} catch (error) {
  problems.push(`assets/icon.jpg is missing or unreadable: ${error.message}`)
}

if (problems.length > 0) {
  console.error(`dsh-gun-mu dist failed:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log('dsh-gun-mu dist OK')
