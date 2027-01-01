// File: cr-1002-the-ai-app-reads-a-mark-on-every-tool.contract.test: contract cases for the MCP marks of table T-775 and the text an AI reads before it deletes.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { mcpToolList } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'

const READ_ONLY = { readOnlyHint: true }
const CHANGES_VIEW = { readOnlyHint: false, destructiveHint: false }
const MAY_DELETE = { readOnlyHint: false, destructiveHint: true }

// Why: written out from table T-775, not read from the manuscript, so a mark that moves there turns this red.
const MARKS: Readonly<Record<string, object>> = {
  pageAgentApiVersion: READ_ONLY,
  newestKnownGrsJsonVersion: READ_ONLY,
  readPageUrl: READ_ONLY,
  readSchema: READ_ONLY,
  readHowToConvertScheduleToGrsJson: READ_ONLY,
  readDocument: READ_ONLY,
  readStamp: READ_ONLY,
  readSelection: READ_ONLY,
  readSearchRows: READ_ONLY,
  readTasks: READ_ONLY,
  validateDocument: READ_ONLY,
  readTableRows: READ_ONLY,
  readDrawnTasks: READ_ONLY,
  readDelayDiagnosis: READ_ONLY,
  watchChanges: READ_ONLY,
  openPageInBrowser: CHANGES_VIEW,
  requestOpenFile: CHANGES_VIEW,
  focusTask: CHANGES_VIEW,
  showOnlyTasks: CHANGES_VIEW,
  runDelayDiagnosis: CHANGES_VIEW,
  closeWindow: CHANGES_VIEW,
  closePropertiesPanel: CHANGES_VIEW,
  applyCommands: MAY_DELETE,
  importDocument: MAY_DELETE,
  reopenFile: MAY_DELETE,
  applyFixProposals: MAY_DELETE,
  undoEdit: MAY_DELETE,
  redoEdit: MAY_DELETE,
  exportJson: MAY_DELETE,
  exportMspdi: MAY_DELETE,
  exportSvg: MAY_DELETE,
  exportPng: MAY_DELETE,
  exportEmbeddedHtml: MAY_DELETE,
  exportFixLogTsv: MAY_DELETE,
}

// Why: the owner chose these sentences word for word (BGQA178, question 1).
const ASK_BEFORE_DELETING =
  'Before you delete a task group, a task with child tasks, or tasks that you chose yourself, ask the person once per request. ' +
  'In the question, list the names of the task groups and the tasks that disappear, and point out the task groups that the person is not allowed to edit. ' +
  'When the person agrees, delete every listed item: deleteTaskGroup also deletes a task group that the person is not allowed to edit. ' +
  'Do not ask when the person named the tasks and none of the tasks has child tasks, or when the person told you in this conversation not to ask. ' +
  'The person can undo a deletion.'

const commandNames = (): readonly string[] => {
  const schema = JSON.parse(readFileSync(join(process.cwd(), 'docs/spec/_source/grs-commands.schema.json'), 'utf8'))
  return Object.values<any>(schema.$defs).flatMap((one) => one.properties?.type?.const ?? [])
}

// Spec: AG-18, T-775
it('SCN-972 AG-18: every tool carries the marks of table T-775, and a new tool without a row here is red @UC-012.OK', () => {
  const held = Object.fromEntries(mcpToolList().map((tool) => [tool.name, tool.annotations]))
  expect(held).toEqual(MARKS)
})

// Spec: AG-18, CM-7, CM-27
it('SCN-972 AG-18: the tool that takes the delete commands is marked as one that may delete @UC-012.OK', () => {
  expect(commandNames()).toEqual(expect.arrayContaining(['deleteTask', 'deleteTaskGroup']))
  const takers = mcpToolList().filter((tool) => /"delete[A-Z]/.test(JSON.stringify(tool.inputSchema)))
  expect(takers.map((tool) => [tool.name, tool.annotations])).toEqual([['applyCommands', MAY_DELETE]])
})

// Spec: AG-17
it('SCN-973 AG-17: the description of applyCommands tells the AI to ask before it deletes @UC-012.OK', () => {
  const description = mcpToolList().find((tool) => tool.name === 'applyCommands')!.description
  expect(description.split('\n')).toContain(ASK_BEFORE_DELETING)
})

// Spec: AG-16
it('SCN-974 AG-16: no tool and no command opens the Agent API, changes the save folders or removes the watermark @UC-012.OK', () => {
  const names = [...mcpToolList().map((tool) => tool.name), ...commandNames()]
  expect(names.filter((name) => /watermark|unlock|password|agentApi(?!Version)|relay|saveFolder|allowedFolder|overwrite/i.test(name))).toEqual([])
  const keys = mcpToolList().flatMap((tool) => Object.keys(tool.inputSchema.properties))
  expect(keys.filter((key) => /watermark|unlock|password|relayAddress|saveFolder|allowedFolder/i.test(key))).toEqual([])
})
