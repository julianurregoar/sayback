import { globSync } from 'node:fs'
import { relative } from 'node:path'

// Node reports only loaded modules. Require every production file to appear.
export default async function* gate(source) {
  let reported = false
  for await (const event of source) {
    if (event.type !== 'test:coverage') continue
    reported = true
    const files = new Map(
      event.data.summary.files.map((file) => [relative(process.cwd(), file.path), file]),
    )
    for (const path of globSync('src/**/*.ts', { exclude: ['**/*.test.ts', '**/*.d.ts'] })) {
      if (!files.has(path)) {
        process.exitCode = 1
        yield 'Missing API coverage for ' + path + '\n'
      }
    }
    const security = [...files].filter(([path]) =>
      /^(src\/(auth|http|limits|operation|schema)\.ts|src\/(storage|resolvers)\/|src\/services\/(coach|city|practice)\.ts)/.test(
        path,
      ),
    )
    let covered = 0
    let total = 0
    for (const [, file] of security) {
      covered += file.coveredBranchCount
      total += file.totalBranchCount
    }
    if (!total || covered * 100 < total * 95) process.exitCode = 1
    yield (
      'Security branches: ' +
      covered +
      '/' +
      total +
      ' (' +
      ((100 * covered) / total).toFixed(2) +
      '%, minimum 95%)\n'
    )
  }
  if (!reported) {
    process.exitCode = 1
    yield 'Missing API coverage report\n'
  }
}
