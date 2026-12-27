// File: cr-768-c-the-tree-judgments-are-generated.contract.test: CR-768 part C spec-only cases: the task group tree's guard judgments are generated from the manuscript (SD-5, T-328).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { specTable, unbroken } from './spec-table'


const SPEC = join(process.cwd(), 'docs', 'spec')
const DESIGN = unbroken(readRepoFile(join(SPEC, '05-07-design.md'), 'utf8'))
const SD_5_GENERATES =
  'その領域は、出来事・状態遷移表・状態遷移図・状態の一覧と、ガードの名の型・ガードごとの判定・遷移表の定数だけを生成する'
const SD_5_ONE_INPUT =
  '判定は 1 つの入力（升が木の状態を決めるタスクグループ —— 根の升では無い ——、出来事が運ぶ値、式が呼ぶ名の付いた関数）を受け、遷移の関数は升のガードの名でその表から引く'

// Spec: SD-5, T-250
describe('SD-5, 5.5: the clauses this file is driven by', () => {
  it('SD-5 says the tree region generates its guard names and its judgments, each taking one input', () => {
    const sd5 = specTable('T-250').rows.find((r) => r.id === 'SD-5')?.cells.join(' ') ?? ''
    expect(sd5).toContain(SD_5_GENERATES)
    expect(sd5).toContain(SD_5_ONE_INPUT)
    expect(DESIGN).toContain('領域ごとに、ガードと同じ名の判定を 1 つずつ持つ表をその式から生成し、遷移の関数はその表を通して呼ぶ')
  })

})
