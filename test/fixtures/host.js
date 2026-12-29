import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PROMPT_ORDER, PROMPT_SECTION, PROMPT_TEXT } from '../../src/index.js'

const cwd = process.cwd()
const host = process.env.DSH_INSTALL_DIR
const requireHost = createRequire(join(host, 'package.json'))
const { runProfile } = await import(pathToFileURL(join(host, 'lib/profile-boot.js')))
const { createLaunchEnvironmentSnapshot } = await import(pathToFileURL(requireHost.resolve('@deepseek-ai/dsh-launch-environment')))
const { renderPrompt } = await import(pathToFileURL(requireHost.resolve('@deepseek-ai/dsh-system-prompt')))

const patch = readFileSync(new URL('../../cordis.patch.yml', import.meta.url), 'utf8')
const entry = new URL('../../src/index.js', import.meta.url).href
const disabled = ['sdk-app-startup', 'sdk-jsonrpc-server', 'schedule', 'hmr']
writeFileSync('probe.yml', [
  patch.replaceAll('@gooftoken/dsh-gun-mu', entry),
  ...disabled.map(id => `- id: ${id}\n  disabled: true`),
].join('\n'))

const { ctx } = await runProfile({
  profile: 'sdk-preset',
  args: [],
  patchFiles: ['probe.yml'],
  environment: createLaunchEnvironmentSnapshot([{ source: 'process', values: process.env }]),
})
const { ToolStep } = requireHost('@deepseek-ai/dsh-tools/pipeline')
const handles = []

try {
  const handle = await ctx.agents.create({
    sessionId: `session-${crypto.randomUUID()}`,
    meta: { cwd },
    agentOptions: { provider: 'probe', model: 'probe' },
    setup: async scope => { await ctx.agentPresets.mount(scope, 'standard') },
  })
  handles.push(handle)
  const { agent } = handle
  const toolStep = ToolStep.capture(ctx.tools, agent)
  const assembled = await agent.ctx.systemPrompt.assemble({
    scope: agent,
    session: agent.session,
    modelSelection: agent.model.current(),
    toolStep,
  })

  const matches = assembled.sections.filter(section => section.name === PROMPT_SECTION)
  assert.equal(matches.length, 1)
  assert.equal(matches[0].text, PROMPT_TEXT)
  assert.equal(matches[0].order, PROMPT_ORDER)
  assert.equal(matches[0].interpolate, false)
  assert.equal(assembled.sections.filter(section => section.text === PROMPT_TEXT).length, 1)

  const rendered = renderPrompt(assembled)
  assert.equal(rendered.split(PROMPT_TEXT).length - 1, 1)
  console.log('dsh-gun-mu host probe passed')
} finally {
  for (const handle of handles.reverse()) await handle.dispose()
  await ctx.fiber.dispose()
}
