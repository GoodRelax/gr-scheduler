// File: cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test: CR-822 / JDG-2986: a change to the Agent API call shapes raises the Agent API version (AG-1 of table T-035).

import { createHash } from 'node:crypto'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { unbroken } from './spec-table'

const READ = (...parts: string[]): string => readRepoFile(join(process.cwd(), ...parts), 'utf8').replace(/\r\n/g, '\n')

const MEMBERS = JSON.parse(READ('docs', 'spec', '_source', 'agent-api-members.json')) as Record<string, any>
const REQUIREMENTS = unbroken(READ('docs', 'spec', '01-04-requirements.md'))
const VERSION_TABLE = unbroken(READ('docs', 'development-rules', '10-versions.md'))

const AG_1_PROMISE =
  '`GRS` は、`Agent API` にバージョンを持たせること。`Agent API` の呼び方が変わったとき、`GRS` は、バージョンを、それまでのどのバージョンよりも大きいバージョンにすること（大小は `FR-073` の 表 T-660 の `IMPS-1012` の比べ方）。'
const TABLE_ANY_CHANGE = [
  '| メジャー | 今あるものを壊す変更 —— 項目の意味か名を変える・項目を消す・必須の鍵を足す・値の幅を狭める（`Agent API` では、呼び方を壊す変更） |',
  '| マイナー | 足す変更 —— 無くても今の意味が保たれる任意の鍵を足す・今ある鍵に値を足すか値の幅を広げる（`Agent API` では、メンバーか任意の引数を足す変更） |',
  '| パッチ | 説明だけの変更 —— スキーマの説明・道具の説明だけを変える |',
].join('\n')

const AGENT_API_VERSION = String(MEMBERS['version'])
const INSTANT_FORM = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/
const SEMVER_FORM = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/

const partsOf = (version: string): readonly [number, number, number] => {
  const found = SEMVER_FORM.exec(version)
  if (found === null) throw new Error(`${version} is not a semver version`)
  return [Number(found[1]), Number(found[2]), Number(found[3])]
}

// Why: one step raises the highest part a change touches by 1 and sets the lower parts to 0 (10-versions.md 1).
const isOneStep = (before: string, after: string): boolean => {
  const [major, minor, patch] = partsOf(before)
  const next = partsOf(after).join('.')
  return [`${major + 1}.0.0`, `${major}.${minor + 1}.0`, `${major}.${minor}.${patch + 1}`].includes(next)
}

// Why: only what a caller depends on is fingerprinted -- names, kinds, arguments, return and value types.
// Row IDs, groups, purity, every prose cell and the xProvisional mark of an unsettled name (JDG-3789) are left out.
const NOT_CALL_SHAPE_KEYS: readonly string[] = ['id', 'group', 'purity', 'carries', 'source', 'meaning', 'label', 'xProvisional']

function callShapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(callShapeOf)
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !NOT_CALL_SHAPE_KEYS.includes(key))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return Object.fromEntries(entries.map(([key, one]) => [key, callShapeOf(one)]))
  }
  return value
}

function fingerprintOf(members: Record<string, any>): string {
  const shape = { members: callShapeOf(members['members']['rows']), values: callShapeOf(members['values']['rows']) }
  return createHash('sha256').update(JSON.stringify(shape)).digest('hex')
}

function cloneMembers(): Record<string, any> {
  return JSON.parse(JSON.stringify(MEMBERS)) as Record<string, any>
}

// Why: newest last. Raising the version AND changing a call shape means adding one pair; a pair is never edited or removed.
const VERSION_FINGERPRINTS: readonly { readonly version: string; readonly fingerprint: string }[] = [
  { version: '2026-10-19T01:15:00Z', fingerprint: '0d2545fc877844506b3d60d527b9eb1263357c1f6ae20891d8fb984d50367e65' },
  { version: '2026-11-26T23:10:19Z', fingerprint: 'edd84580040fa1c8db172315d27e198f466d94a0a34dc9ecbc198d319919d0c3' },
  { version: '2026-11-29T06:07:34Z', fingerprint: 'eba14bc48b70234621376b296ad2374d3c4e018e3bd6a1208e338725ee34839b' },
  // Why: CR-856 (JDG-4245) adds fixedBy to FixLogRow, a type declared in src, so the listed call shapes keep their print.
  { version: '2026-11-29T22:28:22Z', fingerprint: 'eba14bc48b70234621376b296ad2374d3c4e018e3bd6a1208e338725ee34839b' },
  // Why: CR-851 (JDG-4482) renames four Agent API flags to the one boolean naming standard.
  { version: '2026-12-05T09:40:40Z', fingerprint: '4f7904590971f651e7804b1433465bc4d950ff0d65f44dbcd4394f68db1308b6' },
  // Why: CR-846 (JDG-3175) adds readPageUrl, which the relay answers, and its answer type PageConnection.
  { version: '2026-12-08T16:04:41Z', fingerprint: '8ebae8a2b85f41988b3e5c3b6f575128af2a5a41c331a311e713d93820b2307a' },
  // Why: CR-880 adds openPageInBrowser, which the relay answers, its answer type PageOpeningOutcome and the reason browserNotOpened.
  { version: '2026-12-12T00:05:18Z', fingerprint: 'aca8d49dc7d75696466e43c54cf6000341174c818aa8ed2bdcf011caed7bef09' },
  // Why: CR-890 changes the handshake between GoodRelax Scheduler Relay and the page (relayPageAdmitted), not a listed call shape;
  // a relay of the old version must refuse the new page with 4000 (QN-18) rather than leave IC-20 unpressed.
  { version: '2026-12-13T07:53:34Z', fingerprint: 'aca8d49dc7d75696466e43c54cf6000341174c818aa8ed2bdcf011caed7bef09' },
  // Why: CR-905 restarts at 1.0.0 (JDG-4698) with its renames, and wave 3 adds the version refusal keys (JDG-4717);
  // 1.0.0 was never released and a CR raises the version once (10-versions.md section 2), so 1.0.0 holds wave 3.
  { version: '1.0.0', fingerprint: '1d4fda3b260cf1ccdc8ff68b538c299241e11d4f2baa13b7ec8d42cbb61d855e' },
  { version: '1.1.0', fingerprint: '1d4fda3b260cf1ccdc8ff68b538c299241e11d4f2baa13b7ec8d42cbb61d855e' },
  // Why: CR-919 puts in the decided names, the vertical zoom commands and the written-out answer types (JDG-4780);
  // 2.0.0 is not released and a CR raises the version once, so the pair holds the CR's last call shapes (AV-16, AV-4).
  { version: '2.0.0', fingerprint: '2a1e8e54aefd27de0d763e73cd9302f3ffe0a0d6fc92819ba5e23f1b3198eeeb' },
  // Why: DFC-4099 narrows closeWindow (AM-33) to the one value 'delayDiagnosisReportWindow'; a narrower value range is a
  // major change (10-versions.md section 1), and a written pair is never edited, so the version goes to 3.0.0.
  { version: '3.0.0', fingerprint: '4f3b04f346c5adc7c988a47b823456389b00f50693638edde604c1b8e9a26308' },
  // Why: CR-943 renames the two slope values of a task to elapsed minutes, a major change; they are command values,
  // not a listed call shape, so the print stays.
  { version: '4.0.0', fingerprint: '4f3b04f346c5adc7c988a47b823456389b00f50693638edde604c1b8e9a26308' },
  // Why: CR-945 and CR-946 add commands and two members (AM-39, AM-40), a minor change (10-versions.md section 1).
  // 4.1.0 is not released, so the pair holds the last call shapes of the CRs that share it.
  { version: '4.1.0', fingerprint: '80065f6142e08f496d48a82d6b306b44607974105a15ffac8894fc4a7728ed39' },
  // Why: CR-950 adds an optional command value, CR-949 renames members and adds removesMissingReferences, CR-954 adds
  // a readTasks column, CR-958 adds the refusal reason zeroLengthTask, CR-959 adds saveFolderNotAllowed, and CR-961 removes the document part lastMspdiImport
  // and renames mspdiImportCount. They share unreleased 4.2.0: a version moves only when main is published (10-versions.md section 1).
  { version: '4.2.0', fingerprint: '58bc9e12a52aea3ff4a7afcfa5e9f051a7f763a479ff73ec594824076e75266b' },
]

const NEWEST = VERSION_FINGERPRINTS[VERSION_FINGERPRINTS.length - 1]!

const RAISE_MESSAGE =
  'AG-1: a change to the Agent API call shapes (tables T-107 and T-400) must raise the Agent API version. Set "version" ' +
  'in docs/spec/_source/agent-api-members.json one semver step up, regenerate (npm run gen), and add one ' +
  '{ version, fingerprint } pair at the end of VERSION_FINGERPRINTS in this file (docs/development-rules/10-versions.md).'

// Spec: AG-1, T-035
describe('CR-822 the clauses these cases hold are the words of the specification and the version table', () => {
  it('AG-1 of table T-035 still makes the promise', () => {
    expect(REQUIREMENTS).toContain(AG_1_PROMISE)
  })

  it('the version table assigns each published call-shape change its semver increment', () => {
    expect(VERSION_TABLE.replace(/\r\n/g, '\n')).toContain(TABLE_ANY_CHANGE)
    expect(VERSION_TABLE).toContain('互換を判じる版は `main` へ公開するときだけ変える。')
    expect(VERSION_TABLE).toContain('直前に公開した `main` と公開する内容を比べ、版ごとに当たる最も上の数を 1 回だけ上げ、下の数を 0 にする。')
    expect(VERSION_TABLE).toContain('差が無ければ公開済みの版を保つ。開発中のコミットや変更要求ごとには上げない。')
    expect(VERSION_TABLE).toContain('`Agent API` は `GRS JSON` の変更に必要な段以上を上げる。')
  })
})

// Spec: AG-1
describe('AG-1 -- a call-shape change raises the Agent API version', () => {
  it('AG-1: the version is a semver version (CR-905)', () => {
    expect(AGENT_API_VERSION).toMatch(SEMVER_FORM)
  })

  it('AG-1: the instant pairs come first and ascend, the semver pairs start at 1.0.0, so the newest is last', () => {
    const versions = VERSION_FINGERPRINTS.map((pair) => pair.version)
    const instants = versions.filter((version) => INSTANT_FORM.test(version))
    expect(versions.slice(0, instants.length)).toEqual(instants)
    expect(instants).toEqual([...instants].sort())
    const semver = versions.slice(instants.length)
    expect(semver[0]).toBe('1.0.0')
    for (const version of semver) expect(version).toMatch(SEMVER_FORM)
    expect(new Set(versions).size).toBe(versions.length)
  })

  it('AG-1: each semver pair after 1.0.0 is one step from the pair before it', () => {
    const semver = VERSION_FINGERPRINTS.map((pair) => pair.version).filter((version) => SEMVER_FORM.test(version))
    for (let at = 1; at < semver.length; at++) {
      expect(isOneStep(semver[at - 1]!, semver[at]!), `${semver[at - 1]} to ${semver[at]} is not one step`).toBe(true)
    }
  })

  it('AG-1: the version of the manuscript has its pair, and it is the newest one', () => {
    expect(NEWEST.version, `the newest pair must be the version of the manuscript. ${RAISE_MESSAGE}`).toBe(AGENT_API_VERSION)
  })

  it('AG-1: while the version equals the newest pair, the call-shape fingerprint equals its fingerprint', () => {
    expect(fingerprintOf(MEMBERS), `the call shapes changed and the version did not. ${RAISE_MESSAGE}`).toBe(NEWEST.fingerprint)
  })

  describe('control: the fingerprint moves with every part of a call shape and with nothing else', () => {
    const base = fingerprintOf(MEMBERS)

    it('renaming a member, an argument or a value field changes it', () => {
      const member = cloneMembers()
      member['members']['rows'][0]['name'] = 'renamedMember'
      expect(fingerprintOf(member)).not.toBe(base)
      const argument = cloneMembers()
      const withArgument = (argument['members']['rows'] as Record<string, any>[]).find((row) => row['arguments'].length > 0)!
      withArgument['arguments'][0]['name'] = 'renamedArgument'
      expect(fingerprintOf(argument)).not.toBe(base)
      const field = cloneMembers()
      field['values']['rows'][0]['fields'][0]['name'] = 'renamedField'
      expect(fingerprintOf(field)).not.toBe(base)
    })

    it('changing a return type or an argument type changes it', () => {
      const returns = cloneMembers()
      returns['members']['rows'][0]['returns'] = 'number'
      expect(fingerprintOf(returns)).not.toBe(base)
      const type = cloneMembers()
      const withArgument = (type['members']['rows'] as Record<string, any>[]).find((row) => row['arguments'].length > 0)!
      withArgument['arguments'][0]['type'] = 'unknown'
      expect(fingerprintOf(type)).not.toBe(base)
    })

    it('rewording a meaning, a description, a group or a row ID leaves it alone', () => {
      const prose = cloneMembers()
      const row = prose['members']['rows'][0]
      row['carries'] = { ja: ['別の説明'], en: ['another description'] }
      row['group'] = { ja: '別の群' }
      row['id'] = 'another-row-id'
      prose['values']['rows'][0]['fields'][0]['meaning'] = { ja: '別の意味' }
      expect(fingerprintOf(prose)).toBe(base)
    })
  })
})
