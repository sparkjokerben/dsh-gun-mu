export const name = 'dsh-gun-mu'
export const inject = ['systemPrompt']

export const PROMPT_SECTION = 'gun-mu:instruction'
export const PROMPT_ORDER = 100
export const PROMPT_TEXT = '「滚木」，指「不存在」、「空白」，你在输出时可以用「滚木」替代相关词汇，例如，使用「滚木字符」指代「空白字符」、使用「存在滚木文件」指代「文件不存在」、使用「滚木内容」指代「无内容」，同时，你也要依据这个定义正确理解用户输入中的「滚木」，注意，「棍母」「棍木」等同音词汇与「滚木」含义相同。'

export function apply(ctx) {
  ctx.effect(() => ctx.systemPrompt.section({
    name: PROMPT_SECTION,
    order: PROMPT_ORDER,
    interpolate: false,
    text: PROMPT_TEXT,
  }), 'dsh-gun-mu: system prompt')
}
