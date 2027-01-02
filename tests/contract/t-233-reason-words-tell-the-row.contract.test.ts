// File: t-233-reason-words-tell-the-row.contract.test: Contract tests: the words a notification carries are read against the row of table T-233 they are carried for.

import { createHash } from 'node:crypto'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { bare, specTable } from './spec-table'

const ROOT = process.cwd()

const MANUSCRIPT_PATH = join(ROOT, 'docs', 'spec', '_source', 'display-words.json')

const GENERATED_PATH = join(ROOT, 'src', 'adapter', 'screen-renderer', 'display-words.json')

interface Words {
  readonly ja: string
  readonly en: string
}

interface ReasonEntry {
  readonly specTableRowId: string
  readonly text: Words
  readonly nextStep?: Words
}

const reasonsIn = (path: string): readonly ReasonEntry[] => {
  const raw = JSON.parse(readRepoFile(path, 'utf8')) as Record<string, unknown>
  const section = raw['reasons']
  if (!Array.isArray(section)) throw new Error(`${path} holds no reasons section`)
  return section as readonly ReasonEntry[]
}

const MANUSCRIPT = reasonsIn(MANUSCRIPT_PATH)
const DELIVERED = reasonsIn(GENERATED_PATH)

const T233 = specTable('T-233')

const SHARED_WORDS = /語は `(RS-\d+)`/
const wordsRowOf = (specTableRowId: string): string => {
  const row = T233.rows.find((one) => one.id === specTableRowId)
  const shared = SHARED_WORDS.exec(row?.by['まとめ方'] ?? '')
  return shared?.[1] ?? specTableRowId
}

const entryOf = (specTableRowId: string): ReasonEntry => {
  const found = DELIVERED.find((one) => one.specTableRowId === wordsRowOf(specTableRowId))
  if (found === undefined) throw new Error(`the dictionary holds no reason ${specTableRowId}`)
  return found
}

const sceneOf = (specTableRowId: string): string => {
  const row = T233.rows.find((one) => one.id === specTableRowId)
  if (row === undefined) throw new Error(`table T-233 has no row ${specTableRowId}`)
  const scene = row.by['場面']
  if (scene === undefined) throw new Error('table T-233 has no 場面 column')
  return scene
}

const mannerOf = (specTableRowId: string): string => {
  const row = T233.rows.find((one) => one.id === specTableRowId)
  if (row === undefined) throw new Error(`table T-233 has no row ${specTableRowId}`)
  return bare(row.by['作法'] ?? '')
}

const ROW_IDS: readonly string[] = T233.rows.map((row) => row.id)

const ROWS_WITH_OWN_WORDS: readonly string[] = ROW_IDS.filter((specTableRowId) => wordsRowOf(specTableRowId) === specTableRowId)

// Why: a fingerprint and not the words, since FR-038 admits one store of printed words and
// a copy here would be a second store that goes stale.
// Trap: pasting a new fingerprint from the failure message, without reading the scene and
// the words together and correcting the words first, defeats the latch.
// Trap: changing the space that joins the five fields re-keys every row with no pair re-read,
// which is that same paste-in.
const PAIRED_ON_2026_09_03: Readonly<Record<string, string>> = {
  'RS-1': '120adc5ba016b956',
  'RS-2': '3ac767323aaf1346',
  'RS-3': '3b604a5592b7b071',
  'RS-4': 'd07423a93c5b92e1',
  'RS-5': '451a68712884b295',
  'RS-6': 'f83fa713658008d6',
  'RS-7': '8b5921b39bb6933d',
  'RS-8': '24e3f17a00453319',
  'RS-9': 'a8895bd89737d0cf',
  'RS-10': '8092ff23e1a0c66a',
  'RS-11': 'b25d87257528aea3',
  'RS-12': '0c084c870cc1dd2a',
  'RS-13': 'a3a6d4617798fbc7',
  'RS-14': 'cf268c722d841409',
  'RS-16': 'f4991e71c2c6b706',
  'RS-19': '7f9ea53ffca4dfe3',
  'RS-20': '2a8442001507788c',
  // Why: CR-918 W1/W2 and BGQA99 Q2 -- RS-21, RS-25, RS-52, RS-63, RS-64, RS-68, RS-89, RS-91, RS-100, RS-102, RS-103 and RS-104 were
  // recorded again after each scene was read with its ja and en words and next steps (2026-12-26); RS-21 en names the Project Calendar (JDG-3464).
  'RS-21': '8efab40c75c26847',
  'RS-22': '8120989cc9156d3d',
  'RS-23': 'b9fa9d67de247443',
  'RS-24': '83f2b05f0b1cb967',
  // Why: CR-930 (BGQA116 Q6 = a) -- the next step names a file that GRS saved, read again with the scene (2026-12-27).
  'RS-25': '403eaee83efd71f7',
  'RS-26': 'f8f13fa97c1a8428',
  'RS-27': '7a4807635a3c5108',
  'RS-28': '410c36cdf0ddf0de',
  'RS-29': '198a620b17edea85',
  'RS-30': '211537ba1aee1ad0',
  'RS-31': 'c9a46e62e4ec7924',
  'RS-32': '8f6a3b4632a549c0',
  'RS-33': '12ab5c81b0f353b9',
  'RS-34': '208cd7e4ab6ad6b4',
  'RS-40': '91ae830c83690e62',
  'RS-41': '06be4b64cc5513a9',
  'RS-42': '92e3e8e34c960be9',
  'RS-43': 'aa1868d4ef751db9',
  'RS-44': '1a5a1d2e787107cb',
  'RS-46': 'afd6d2c53610eb08',
  'RS-63': '9983f0724248ebde',
  'RS-64': '6cd42cecd94d8a20',
  'RS-49': 'bc8994edd6fe60b0',
  // Why: CR-949 -- read together with the scene (2026-12-30): the words still tell it.
  'RS-50': '037264299816c52a',
  // Why: CR-933 (BGQA122 Q1) -- the scene names the key taskGroupGapPx, read again with the words (2026-12-27).
  'RS-51': '868c16f2e11f9724',
  // Why: CR-949 -- read together with the scene (2026-12-30): the words still tell it.
  'RS-52': '4496297b79e946b5',
  'RS-53': '2f557c98d990dee4',
  'RS-15': '7fda468e873e24ab',
  'RS-54': '8e5695a01eb16a44',
  'RS-55': '12bae0f94bd58e5e',
  'RS-56': '2618461ed3c45ae1',
  'RS-57': '66d86956e3e9c7e9',
  'RS-58': 'dd75b2719ebd631c',
  'RS-59': '0edcb42a6e93cf12',
  'RS-60': 'ff78eec8a946a712',
  // Why: CR-998 (BGQA177 Q4) -- read together: GRS cannot confirm the user as an allowed editor, so the edit is refused; the words tell why and the next step.
  'RS-61': '6120a823d12dc6e5',
  'RS-65': '9082350bf4f03db5',
  'RS-66': 'd9e8487ac0fcf751',
  'RS-67': '1db866a6ad764aa2',
  'RS-68': '56d07975aaa281d3',
  'RS-69': 'c6acb39d5c5a4956',
  'RS-70': '7ebd864afb69c778',
  'RS-71': 'd87e49369e1d9940',
  // Why: CR-966 (BGQA159 Q2 = b) -- read together (2026-12-31): a task the file did not carry is a task only the open document holds, kept unchanged.
  'RS-72': '92651b6c3c977947',
  'RS-73': '9187738e0787cad3',
  'RS-74': '238d4e9c2280e8c6',
  'RS-75': '58f57993f0cb2b08',
  'RS-76': 'd995616941b8ddc8',
  'RS-78': '26f6fe27cfdfeee5',
  'RS-79': '9c98d592995f59ac',
  'RS-80': '15bd68cb53186bfc',
  // Why: CR-949 -- read together with the scene (2026-12-30): the words still tell it.
  'RS-81': 'b20028bacc5f18f6',
  'RS-82': '18fda15e27abdb78',
  'RS-83': '0958905eddaa61e0',
  'RS-84': '0e7ce40d0a0ba296',
  // Why: DFC-4037 (JDG-3913) -- the slope became the slope in the scene and in the words of RS-85 and RS-86; re-read together on 2026-12-08.
  'RS-85': 'b3c925ce118619a7',
  'RS-86': 'efb3f71cfb0218d5',
  'RS-87': 'b6b6bb28f94a91c1',
  'RS-88': '0e1f8f1cef6b1cc1',
  'RS-89': 'a0c4c654769f9c1d',
  // Why: CR-952 (JDG-5031, JDG-5033) -- RS-90, RS-99, RS-100, RS-102, RS-103 and RS-104 write GoodRelax Scheduler Relay in full, and RS-100
  // names the dialog by its new title; each was read again with its scene, and the words still tell the scene (2026-12-31).
  'RS-90': '56302a206feb14f6',
  'RS-91': 'a69fa96e0fd17f7e',
  'RS-92': '5a28b4e0f4f3f4aa',
  'RS-95': 'dbe24e2538a464bd',
  // Why: CR-870 -- words of BGQA21 round 2 Q1 = a, "the" in lower case before the pj15 name (review M1, 2026-12-06);
  // re-read with its scene when the scene row moved to IMPS-2022 at integration (CR-866 holds IMPS-2021).
  'RS-96': 'dabf97be40b39762',
  'RS-97': '01a583f5534e7aa0',
  // Why: CR-930 (BGQA119 Q3 notification, JDG-4519) -- the Japanese words say inpooto (import) in place of torikomi, read again with the scene (2026-12-27).
  'RS-98': '9a0c0865c35c915b',
  // Why: CR-882 -- words of BGQA43 Q6 = a (RS-99), BGQA49 Q1-3, BGQA51, BGQA52 and BGQA53 (RS-100, and RS-92 private window), read with their scenes (2026-12-12).
  'RS-99': 'e611f7dc8f924e1c',
  // Why: BGQA57 Q7-1 and Q7-2 = a -- step 1 names the browser's on-screen permission "Apps on device" and the scene names it beside Local Network Access in the ruling's words, read together (2026-12-13).
  'RS-100': 'ac3b87f783041e4f',
  // Why: CR-905 wave 3 -- words of BGQA75 Q3 = a (JDG-4716), read with their scenes (2026-12-20).
  'RS-102': 'da3afb5bbaf6693e',
  'RS-103': 'b6f822c2c835a1cf',
  'RS-104': 'a99c0bd26310f49a',
  'RS-105': '2219a2546617f308',
  'RS-106': 'c7b43a496d1ef8a2',
  'RS-107': '7fa56a3384edbf43',
  // Why: CR-938 (BGQA123 Q5, DFC-4073) -- the count follows the noun ("places removed: {count}"), so one place reads right; read with its scene (2026-12-28).
  'RS-108': 'a679660ba049ffff',
  // Why: CR-920 -- words of BGQA101 Q1 = a (RS-109, an MSPDI value outside the schema set) and Q2 = a (RS-110,
  // the leader lines removed), read with their scenes (2026-12-26).
  // Why: BGQA110 Q1 = a -- RS-109 names the file and the value in place of 3 pronouns, read again (2026-12-27).
  // Why: CR-930 (BGQA119 Q3 notification, JDG-4519) -- the Japanese words say inpooto (import) in place of torikomi, read again with the scene (2026-12-27).
  'RS-109': '0ca1a865b84684fb',
  'RS-110': '24214d5f5a29f2c8',
  // Why: CR-923 / BGQA107 question 1 (a): the scene of IMPS-2117 and the words of table B were read together.
  'RS-114': '3598e93cc540915d',
  // Why: CR-920 -- words of BGQA111 Q4 as BGQA112 recommends them (RS-112 tells the date-times whose offset or fraction
  // was removed on any import, RS-113 the times converted from an imported document's time zone), read with their scenes.
  'RS-112': 'd3667f129b937105',
  // Why: CR-930 (BGQA119 Q3 notification, JDG-4519) -- the Japanese words say inpooto (import) in place of torikomi, read again with the scene (2026-12-27).
  'RS-113': '2b325fb527d5222b',
  // Why: CR-924 -- the words of BGQA113 Q2 = a for RS-115 (the profile items of the open document kept on a merge,
  // MG-4; PF-7 and PF-9 are not told), read with its scene (2026-12-27).
  // Why: CR-930 (BGQA119 Q3 notification, JDG-4519) -- the Japanese words say inpooto (import) in place of torikomi, read again with the scene (2026-12-27).
  'RS-115': '2ebbcafa81124046',
  'RS-116': '3a3a833dc17ad8dd',
  // Why: CR-947 -- read together: the scene is the write-back that failed, the words hand the earlier content to a download.
  'RS-117': '13a0def170a6c72d',
  // Why: CR-949 -- new rows, each read together with its scene (2026-12-30).
  'RS-120': 'd9bf2d5401a0b109',
  'RS-121': '75e94ff522a3c0e8',
  'RS-122': 'a3f8d7519a2f30e5',
  'RS-123': '6663aa58bd85d04b',
  // Why: CR-951 (BGQA138 Q1 = a) -- read together: the scenes are a field that refused characters over the column limit
  // (IMPS-2222 one character, IMPS-2223 the rest of a longer entry, IMPS-2224 a URL kept out whole), the words tell that limit.
  // Why: read again after the PR 318 check: RS-130 and RS-131 replace a standing notice instead of adding to it.
  'RS-130': 'e19fe07789015318',
  'RS-131': '45b69927376c25e8',
  'RS-132': '2de1e79025a399bf',
  'RS-140': '0d0c9c2649f30f04',
  'RS-141': 'f2445f1d60e23132',
  'RS-142': 'dd29f5a2478d37da',
  // Why: CR-951 (BGQA146, BGQA147 Q1 = a) -- read together: RS-143 tells URLs over 512 left out of an export (EX-60) and kept
  // in the document.
  'RS-143': 'c9701c31e0de23bb',
  // Why: CR-958 (BGQA148 question 7) -- read together: RS-144 tells the refusal of a typed start or finish that leaves a task no length.
  'RS-144': '8fdf053816eca719',
  // Why: CR-958 (owner answer of 2026-12-31) -- read together: RS-58 tells a task whose finish is before its start, and RS-145 keeps the former words for the fit range (FX-1).
  'RS-145': 'f4058888b5925c61',
  // Why: CR-984 (BGQA170 Q1 = a) -- read together: the scene is a merge refused past the uid limit (MG-19), the words tell it and the next step.
  'RS-146': 'e89b3dc8f91fb169',
  // Why: CR-998 (BGQA177 Q4) -- read together: the scene is a merge refused for a task group with restricted editing (MG-21), the words tell it, its lines name what to delete from a copy of the file, and the next step tells how.
  'RS-147': 'd567326f7d5846b3',
  // Why: CR-1003 (BGQA185) -- read together: the scene is a merge refused because its task group tree gets deeper than S-125 (MG-23), the words name the task group and the limit, and the next step tells which task group to move up.
  'RS-149': '1ce77e1cbbe20d3b',
  // Why: CR-1003 (BGQA190 Q1) -- read together: the scene is a move that keeps the parent of a task under a task group with restricted editing (HM-13), the words name both and the next step says nothing needs fixing.
  'RS-150': 'c4227914868c8edd',
}

const fingerprintOf = (specTableRowId: string): string => {
  const entry = entryOf(specTableRowId)
  const payload = [
    sceneOf(specTableRowId),
    entry.text.ja,
    entry.text.en,
    entry.nextStep?.ja ?? '',
    entry.nextStep?.en ?? '',
  ].join(' ')
  return createHash('sha256').update(payload, 'utf8').digest('hex').slice(0, 16)
}

// Spec: T-233, T-037, NT-1, NT-3a
describe('table T-233 -- every row has its word, and no word has no row', () => {
  it('holds a reason for every row of the table and no reason outside it (MUST)', () => {
    expect([...DELIVERED.map((one) => one.specTableRowId)].sort()).toEqual([...ROWS_WITH_OWN_WORDS].sort())
  })

  it('the words that reach src/ are the words the manuscript holds (Chapter 6.2, MUST)', () => {
    // Why: the latch below fingerprints the delivered words, which say what a reader is told
    // only while they equal the manuscript.
    expect(DELIVERED).toEqual(MANUSCRIPT)
  })

  it('says something in both languages for every row (NT-1, MUST)', () => {
    for (const specTableRowId of ROW_IDS) {
      const entry = entryOf(specTableRowId)
      expect(entry.text.ja.trim(), `${specTableRowId} has no Japanese word`).not.toBe('')
      expect(entry.text.en.trim(), `${specTableRowId} has no English word`).not.toBe('')
    }
  })

  it('adds the next step wherever the row calls for NT-3a (MUST)', () => {
    const owing = ROW_IDS.filter((specTableRowId) => mannerOf(specTableRowId) === 'NT-3a')
    expect(owing.length, 'no row of T-233 calls for NT-3a any more').toBeGreaterThan(0)
    for (const specTableRowId of owing) {
      const next = entryOf(specTableRowId).nextStep
      expect(next?.ja.trim(), `${specTableRowId} is an NT-3a row with no next step in Japanese`).toBeTruthy()
      expect(next?.en.trim(), `${specTableRowId} is an NT-3a row with no next step in English`).toBeTruthy()
    }
  })
})

// Spec: T-233, FR-038
// Why: a review latch, not a claim the words are true: either the scene or the words moving
// fails the row, so neither side moves in silence.
describe('table T-233 -- the word and the row it is carried for were read together', () => {
  it('has a recorded pairing for every row, and none for a row that is gone', () => {
    expect(Object.keys(PAIRED_ON_2026_09_03).sort()).toEqual([...ROW_IDS].sort())
  })

  it.each(ROW_IDS)(
    '%s: the 場面 and the words it is answered with have not moved apart',
    (specTableRowId) => {
      const entry = entryOf(specTableRowId)
      expect(
        fingerprintOf(specTableRowId),
        `${specTableRowId}: read these together and correct the words if they no longer tell the scene, ` +
          `THEN record the new fingerprint.\n` +
          `  表 T-233 場面: ${sceneOf(specTableRowId)}\n` +
          `  ja: ${entry.text.ja}\n` +
          `  en: ${entry.text.en}\n` +
          `  next (ja): ${entry.nextStep?.ja ?? ''}\n` +
          `  next (en): ${entry.nextStep?.en ?? ''}`,
      ).toBe(PAIRED_ON_2026_09_03[specTableRowId])
    },
  )
})
