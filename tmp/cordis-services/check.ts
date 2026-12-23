import { spawn } from 'node:child_process'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = dirname(fileURLToPath(import.meta.url))
const launcher = join(dir, '../../vendor/cordis/bin.js')
const defaultConfig = readFileSync(join(dir, 'cordis.default.yml'), 'utf8')

function run(configName: string): Promise<{ code: number | null; output: string }> {
  copyFileSync(join(dir, configName), join(dir, 'cordis.yml'))
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', launcher], {
      cwd: dir,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString() })
    child.stderr.on('data', (chunk: Buffer) => { output += chunk.toString() })
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      reject(new Error(`${configName} did not exit\n${output}`))
    }, 8000)
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code, output })
    })
  })
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

try {
  const main = await run('cordis.yml')
  assert(main.code === 0, `default exited ${main.code}\n${main.output}`)
  assert(main.output.includes('[required] Hello, Ada!'), main.output)
  assert(main.output.includes('[required] recorded=1 counter=2'), main.output)
  assert(main.output.includes('[optional] labNotes=absent'), main.output)
  assert(main.output.includes('[optional] labCounter='), main.output)

  const notes = await run('cordis.notes.yml')
  assert(notes.code === 0, `notes exited ${notes.code}\n${notes.output}`)
  assert(notes.output.includes('[optional] labNotes=notes provider is loaded'), notes.output)

  const missing = await run('cordis.missing.yml')
  assert(missing.code === 0, `missing exited ${missing.code}\n${missing.output}`)
  assert(missing.output.includes('consumer is PENDING'), missing.output)
  assert(!missing.output.includes('[required] Hello, Ada!'), missing.output)

  const isolated = await run('cordis.isolate.yml')
  assert(isolated.code === 0, `isolate exited ${isolated.code}\n${isolated.output}`)
  assert(isolated.output.includes('[isolate] A saw A:1'), isolated.output)
  assert(isolated.output.includes('[isolate] B saw B:1'), isolated.output)

  console.log('cordis-services: all compositions passed')
} finally {
  writeFileSync(join(dir, 'cordis.yml'), defaultConfig)
}
