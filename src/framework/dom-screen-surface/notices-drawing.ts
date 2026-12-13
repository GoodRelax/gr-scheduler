// File: DomScreenSurface: the notices and the confirmation, drawn in the manner of table T-037.
// @unit      UF-110  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { Confirmation, Notice } from '../../adapter/screen-renderer/screen-renderer'
import {
  CONFIRMATION_ANSWER_ATTRIBUTE,
  NOTICE_BOX_ATTRIBUTE,
  NOTICE_BOX_REASON_SEPARATOR,
  NOTICE_DISMISS_KEY_ATTRIBUTE,
  NOT_STORED_CONFIRMATION_RULE_SIZES,
  PAINT,
  ROLE,
  STYLE,
  entryStyle,
  made,
  part,
} from './dom-screen-surface'

const CONFIRMATION_PART_ATTRIBUTE = 'data-confirmation-part'

type LinkedWords = Exclude<NonNullable<Notice['nextStepLinks']>[number], null>

export const LINK_TARGET = '_blank'

export const LINK_RELATION = 'noopener noreferrer'

const LINK_KEPT_FROM_INPUT: readonly string[] = ['pointerdown', 'pointerup']

const LINK_OPENING_KEY = 'Enter'

// Why: a press kept from the input source is never captured to the root, so the browser's own click acts (FR-069).
/** @purity non-pure */
export function keepFromInput(element: HTMLElement): void {
  for (const type of LINK_KEPT_FROM_INPUT) element.addEventListener(type, (event) => event.stopPropagation())
  element.addEventListener('keydown', /** @purity non-pure */ (event) => {
    if ((event as KeyboardEvent).key === LINK_OPENING_KEY) event.stopPropagation()
  })
}

// Spec: FR-073, FR-069, CN-6, IMPS-1010, IMPS-1011, IMPS-1089, IMPS-1090
// Why: the help passes its own look (FR-036, S-503); the header branding and the notices keep STYLE.noticeLink.
/** @purity non-pure */
export function linkElement(
  host: Document,
  address: string,
  words: string = address,
  look: string = STYLE.noticeLink,
): HTMLElement {
  const link = made(host, 'a', look)
  link.setAttribute('href', address)
  link.setAttribute('target', LINK_TARGET)
  link.setAttribute('rel', LINK_RELATION)
  link.textContent = words
  keepFromInput(link)
  return link
}

// Spec: FR-073
/** @purity non-pure */
export function nextStepElement(host: Document, text: string, link?: LinkedWords | null): HTMLElement {
  const line = made(host, 'div', STYLE.noticeNextStep)
  if (link === undefined || link === null) {
    line.textContent = text
    return line
  }
  const before = made(host, 'span', '')
  before.textContent = link.before
  const after = made(host, 'span', '')
  after.textContent = link.after
  line.append(before, linkElement(host, link.address), after)
  return line
}

// Spec: NT-2, FR-076
/** @purity non-pure */
export function dismissButtonElement(host: Document, text: string, keyAttribute: string, key: string): HTMLElement {
  const dismiss = made(host, 'button', entryStyle() + STYLE.noticeDismiss)
  dismiss.setAttribute('type', 'button')
  dismiss.setAttribute(keyAttribute, key)
  dismiss.textContent = text
  return dismiss
}

// Spec: NT-1, NT-3a, NT-8, NT-5, NT-6, NT-9
/** @purity non-pure */
export function noticeElement(host: Document, notice: Notice): HTMLElement {
  const drawn = made(host, 'div', STYLE.notice)
  drawn.setAttribute('data-manner', notice.manner)
  drawn.setAttribute('role', 'status')
  drawn.setAttribute(NOTICE_BOX_ATTRIBUTE, notice.raisedNotices.map((one) => one.reason).join(NOTICE_BOX_REASON_SEPARATOR))
  const text = made(host, 'div', '')
  text.textContent = notice.text
  drawn.append(text)
  if (notice.affectedCount !== null) {
    const count = made(host, 'div', '')
    count.textContent = String(notice.affectedCount)
    drawn.append(count)
    drawn.setAttribute('data-affected-count', String(notice.affectedCount))
  }
  notice.nextSteps.forEach(/** @purity non-pure */ (step, index) => {
    drawn.append(nextStepElement(host, step, notice.nextStepLinks?.[index]))
  })
  drawn.append(dismissButtonElement(host, notice.dismissText, NOTICE_DISMISS_KEY_ATTRIBUTE, notice.dismissKey))
  return drawn
}

// Spec: NT-7, WM-7, AG-14, QN-12
/** @purity non-pure */
export function confirmationAnswerElement(
  host: Document,
  answer: Confirmation['answers'][number],
): HTMLElement {
  const drawn = made(host, 'button', entryStyle() + STYLE.confirmationAnswer)
  drawn.setAttribute('type', 'button')
  drawn.setAttribute(CONFIRMATION_ANSWER_ATTRIBUTE, answer.answer)
  // Why: no aria-label: the spans give the name; a copy would stop following the dictionary.
  const initial = made(host, 'span', answer.isKeyAnswered ? STYLE.confirmationAnswerInitial : '')
  initial.textContent = answer.text.slice(0, 1)
  const rest = made(host, 'span', '')
  rest.textContent = answer.text.slice(1)
  drawn.append(initial, rest)
  return drawn
}

// Spec: U-55, NT-7, FR-032, FR-076, T-258, CQ-4, IMPS-258, IMPS-259, IMPS-260, IMPS-263, IMPS-264, CQ-1, CQ-3, IMPS-1138
/** @purity non-pure */
export function confirmationElement(host: Document, confirmation: Confirmation): HTMLElement {
  const at = confirmation.at
  const placed = at === undefined ? '' : `left:${at.x}px;top:${at.y}px;transform:none;`
  const drawn = part(host, 'div', ROLE.confirmation, STYLE.confirmation + placed)
  drawn.setAttribute('role', 'alertdialog')
  drawn.setAttribute('aria-modal', 'true')
  drawn.setAttribute('data-manner', confirmation.manner)

  const text = made(host, 'div', 'white-space:pre-line;')
  text.textContent = confirmation.text

  const items = confirmation.items.map(/** @purity non-pure */ (item) => {
    const line = made(host, 'div', STYLE.confirmationItem)
    line.setAttribute('data-unnamed', String(item.name === null))
    line.setAttribute('data-shown-on-another-task-group', String(item.isShownOnAnotherTaskGroup))
    // Trap: set the text before appending the mark; the textContent setter replaces every child.
    line.textContent = item.name
    if (item.isShownOnAnotherTaskGroup) {
      const mark = made(host, 'span', STYLE.confirmationMark)
      mark.textContent = confirmation.shownOnAnotherTaskGroupMark
      line.append(mark)
    }
    return line
  })

  const answers = made(host, 'div', STYLE.confirmationHeaderAnswers)
  for (const answer of confirmation.answers) {
    answers.append(confirmationAnswerElement(host, answer))
  }

  const header = made(host, 'div', STYLE.confirmationHeader)
  header.setAttribute(CONFIRMATION_PART_ATTRIBUTE, 'header')
  header.replaceChildren(text, answers)
  if (items.length === 0) {
    drawn.replaceChildren(header)
    return drawn
  }

  const rule = made(host, 'div', confirmationRuleStyle())
  rule.setAttribute(CONFIRMATION_PART_ATTRIBUTE, 'rule')
  const names = made(host, 'div', STYLE.confirmationNames)
  names.setAttribute(CONFIRMATION_PART_ATTRIBUTE, 'list')
  names.replaceChildren(...items)
  drawn.replaceChildren(header, rule, names)
  return drawn
}

// Spec: CQ-2, S-242
/** @purity pure */
function confirmationRuleStyle(): string {
  const thickness = NOT_STORED_CONFIRMATION_RULE_SIZES['S-242']
  // Why: the negative side margins undo STOPPING_BOX's padding, so the rule spans the whole face.
  return (
    `flex:none;align-self:stretch;height:${thickness}px;margin:0.5em -1em;` +
    `background:${PAINT.rule};pointer-events:none;`
  )
}
