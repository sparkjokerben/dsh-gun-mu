import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROMPT_ORDER,
  PROMPT_SECTION,
  PROMPT_TEXT,
  apply,
  inject,
  name,
} from '../src/index.js'

const EXPECTED_TEXT = '「滚木」，指「不存在」、「空白」，你在输出时可以用「滚木」替代相关词汇，例如，使用「滚木字符」指代「空白字符」、使用「存在滚木文件」指代「文件不存在」、使用「滚木内容」指代「无内容」，同时，你也要依据这个定义正确理解用户输入中的「滚木」，注意，「棍母」「棍木」等同音词汇与「滚木」含义相同。'

test('exports the fixed system prompt text and service dependency', () => {
  assert.equal(name, 'dsh-gun-mu')
  assert.deepEqual(inject, ['systemPrompt'])
  assert.equal(PROMPT_TEXT, EXPECTED_TEXT)
  assert.equal(PROMPT_SECTION, 'gun-mu:instruction')
  assert.equal(PROMPT_ORDER, 100)
})

test('registers exactly one literal prompt section and disposes it with the effect', () => {
  const sections = []
  const effects = []
  const ctx = {
    systemPrompt: {
      section(section) {
        sections.push(section)
        return () => {
          const index = sections.indexOf(section)
          if (index >= 0) sections.splice(index, 1)
        }
      },
    },
    effect(callback, label) {
      const dispose = callback()
      effects.push({ dispose, label })
      return dispose
    },
  }

  apply(ctx)

  assert.equal(sections.length, 1)
  assert.deepEqual(sections[0], {
    name: PROMPT_SECTION,
    order: PROMPT_ORDER,
    interpolate: false,
    text: EXPECTED_TEXT,
  })
  assert.equal(typeof sections[0].text, 'string')
  assert.equal(effects.length, 1)
  assert.equal(effects[0].label, 'dsh-gun-mu: system prompt')
  effects[0].dispose()
  assert.equal(sections.length, 0)
})
