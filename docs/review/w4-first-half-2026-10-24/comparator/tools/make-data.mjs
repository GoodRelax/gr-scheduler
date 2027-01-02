// node tools/make-data.mjs <pre-split-checkout-root>
//
// Builds the kit's fixed inputs (data/) from the PRE-SPLIT tree, once. The frame-loop part reads only
// these copies, never the checkout under test, so a split tree is driven with the same documents and
// the same entry list as the baseline.
//
//   data/inputs/startup-template.json               <- src/framework/single-html-shell/startup-template.json
//   data/inputs/empty-document.json                 <- src/framework/single-html-shell/empty-document.json
//   data/inputs/sample-small-website-renewal.en.xml <- sample-schedule/sample-small-website-renewal.en.xml
//   data/spec-tables.json                           <- table T-109 of docs/spec/_assets/tbl-glossary.md
//
// spec-tables.json is { "T-109": [ { id, cells } ] } where cells are the row's cells after the row id
// (cells[0] is the surface column, whose backticked names the entry cases click on).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = dirname(dirname(fileURLToPath(import.meta.url)))
const root = resolve(process.argv[2] ?? '')
const inputs = join(KIT, 'data', 'inputs')
mkdirSync(inputs, { recursive: true })
for (const [from, name] of [
  ['src/framework/single-html-shell/startup-template.json', 'startup-template.json'],
  ['src/framework/single-html-shell/empty-document.json', 'empty-document.json'],
  ['sample-schedule/sample-small-website-renewal.en.xml', 'sample-small-website-renewal.en.xml'],
]) {
  copyFileSync(join(root, from), join(inputs, name))
}

const glossary = readFileSync(join(root, 'docs', 'spec', '_assets', 'tbl-glossary.md'), 'utf8').split(/\r?\n/)
const head = glossary.findIndex((line) => line.startsWith('**') && line.includes('T-109'))
if (head < 0) throw new Error('table T-109 not found')
const rows = []
for (let at = head + 1; at < glossary.length; at += 1) {
  const line = glossary[at]
  if (line.trim() === '' && rows.length > 0) break
  if (!line.startsWith('| ')) continue
  const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
  const id = cells[0] ?? ''
  if (!/^IC-\d+[a-z]?$/.test(id)) continue
  rows.push({ id, cells: cells.slice(1) })
}
writeFileSync(join(KIT, 'data', 'spec-tables.json'), JSON.stringify({ 'T-109': rows }, null, 1) + '\n')
console.log(`data written: T-109 rows ${rows.length}`)
