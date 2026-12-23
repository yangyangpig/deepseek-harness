let seq = 0

/** Print one numbered greet-demo trace line. */
export function greetTrace(step: string, detail?: string): void {
  seq += 1
  const n = String(seq).padStart(2, '0')
  console.log(detail === undefined ? `[greet ${n}] ${step}` : `[greet ${n}] ${step} ${detail}`)
}

/** Join text blocks for compact trace output. */
export function greetText(content: readonly { type: string; text?: string }[]): string {
  return content.filter(block => block.type === 'text').map(block => block.text ?? '').join('')
}
