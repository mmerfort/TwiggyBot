import { readFileSync } from 'fs'
import { parseConfig } from './parseConfig.js'

const files = process.argv.slice(2)
if (!files.length) {
  console.error('Usage: npm run check-config -- <file.toml>...')
  process.exitCode = 1
}

for (const file of files) {
  try {
    parseConfig(readFileSync(file, 'utf8'))
    console.log(`${file}: OK`)
  } catch (error) {
    console.error(`${file}: ${error instanceof Error ? error.message : error}`)
    process.exitCode = 1
  }
}
