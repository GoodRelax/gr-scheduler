// File: jdg-3412-the-written-grs-json-keeps-the-schema-key-order.test: JDG-3412: the GRS JSON that GRS writes puts every object's keys in the order the published schema names them.
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { readRepoFile } from '../spec-files'

type Node = Readonly<Record<string, unknown>>

const ROOT = process.cwd()
// Spec: FR-024, DR-4
const SCHEMA = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as Node
const DEFS = SCHEMA['$defs'] as Readonly<Record<string, Node>>

const SAMPLE_FOLDER = join(ROOT, 'demo', 'server-sync', 'schedule-data')
const SAMPLES: readonly string[] = [
  join(ROOT, 'src', 'framework', 'single-html-shell', 'startup-template.json'),
  join(ROOT, 'tests', 'fixtures', 'measuring-document.json'),
  ...readdirSync(SAMPLE_FOLDER).filter((name) => name.endsWith('.json')).sort().map((name) => join(SAMPLE_FOLDER, name)),
]

// Summary: The helper shall tell whether a value is a plain object.
function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Summary: The helper shall follow the $ref of a schema node to the node of $defs it names.
function resolved(node: Node | undefined): Node | undefined {
  let at = node
  for (let steps = 0; at !== undefined && typeof at['$ref'] === 'string' && steps <= Object.keys(DEFS).length; steps += 1) {
    at = DEFS[(at['$ref'] as string).replace('#/$defs/', '')]
  }
  return at
}

// Summary: The helper shall list the parts of a node that may name properties: the node, its allOf parts and its anyOf alternatives.
function partsOf(node: Node): readonly Node[] {
  const listed = (key: string): readonly Node[] =>
    Array.isArray(node[key]) ? (node[key] as Node[]).map((one) => resolved(one)).filter((one): one is Node => one !== undefined) : []
  return [node, ...listed('allOf'), ...listed('anyOf'), ...listed('oneOf')]
}

// Summary: The helper shall return the part whose properties name the most keys of the value, or undefined when no part names properties.
function shapeOf(value: Readonly<Record<string, unknown>>, node: Node): Node | undefined {
  const named = partsOf(node).filter((part) => isObject(part['properties']))
  const score = (part: Node): number => Object.keys(value).filter((key) => Object.hasOwn(part['properties'] as Node, key)).length
  return named.reduce<Node | undefined>((best, part) => (best === undefined || score(part) > score(best) ? part : best), undefined)
}

interface Walk {
  readonly faults: string[]
  objects: number
}

// Summary: The helper shall record a fault for each object whose schema-named keys break the schema order or stand after a key the schema does not name.
function walk(value: unknown, given: Node | undefined, path: string, seen: Walk): void {
  const node = resolved(given)
  if (Array.isArray(value)) {
    value.forEach((one, index) => walk(one, node === undefined ? undefined : (node['items'] as Node | undefined), `${path}[${index}]`, seen))
    return
  }
  if (!isObject(value) || node === undefined) return
  const shape = shapeOf(value, node)
  const properties = (shape?.['properties'] ?? {}) as Readonly<Record<string, Node>>
  const order = Object.keys(properties)
  const keys = Object.keys(value)
  const named = keys.filter((key) => order.includes(key))
  const firstUnnamed = keys.findIndex((key) => !order.includes(key))
  const wanted = order.filter((key) => named.includes(key))
  if (named.join(',') !== wanted.join(',')) seen.faults.push(`${path || '/'}: ${named.join(',')} -- the schema order is ${wanted.join(',')}`)
  if (firstUnnamed >= 0 && keys.slice(firstUnnamed).some((key) => order.includes(key))) {
    seen.faults.push(`${path || '/'}: the unnamed key ${keys[firstUnnamed]} stands before a key the schema names`)
  }
  if (order.length > 0) seen.objects += 1
  const values = isObject(node['additionalProperties']) ? (node['additionalProperties'] as Node) : undefined
  for (const key of keys) walk(value[key], properties[key] ?? values, `${path}/${key}`, seen)
}

// Summary: The helper shall return a copy of a JSON value with the keys of every object in reverse order.
function reversedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reversedKeys)
  if (!isObject(value)) return value
  return Object.fromEntries(Object.keys(value).reverse().map((key) => [key, reversedKeys(value[key])]))
}

// Summary: The helper shall read a sample with its keys reversed, write it again, and return the parsed written text.
function writtenAgain(path: string): unknown {
  const reversed = JSON.stringify(reversedKeys(JSON.parse(readRepoFile(path, 'utf8'))))
  const read = documentFromJson(reversed)
  if (!read.ok) throw new Error(`${path} was not read: ${JSON.stringify(read).slice(0, 300)}`)
  return JSON.parse(jsonFromDocument(read.document, { grsJsonVersion: '1.1.0', writerBuiltAt: '2026-12-26T00:00:00Z' }))
}

// Spec: JDG-3412, JDG-3423
// Why: this walk reads the published schema file, not the writer's list, and reads each sample with its keys
// reversed, so a writer that stops ordering by the schema cannot pass on the input order.
describe('JDG-3412: the written GRS JSON keeps the schema key order (FR-024, DR-4)', () => {
  it.each(SAMPLES.map((path) => [path.slice(ROOT.length + 1), path] as const))(
    'writes %s with every object in the schema order, though the keys were read reversed',
    (_name, path) => {
      const seen: Walk = { faults: [], objects: 0 }
      walk(writtenAgain(path), SCHEMA, '', seen)
      expect(seen.faults).toEqual([])
      // Why: a walk that met no object the schema names would pass for any writer.
      expect(seen.objects).toBeGreaterThan(3)
    },
  )

  it('the walk turns red on a written object whose keys leave the schema order', () => {
    const seen: Walk = { faults: [], objects: 0 }
    walk(reversedKeys(writtenAgain(SAMPLES[0]!)), SCHEMA, '', seen)
    expect(seen.faults.length).toBeGreaterThan(0)
  })

  it('$schema stays the first key of the written document (DR-4)', () => {
    expect(Object.keys(writtenAgain(SAMPLES[0]!) as object)[0]).toBe('$schema')
  })
})
