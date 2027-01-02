// File: AdvanceScreenSession: NotificationValues: the notifications region of the session and its transitions.
// @unit      UF-87   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.
// Generated region after it: the notification roster from docs/spec/_source/notification-reasons.json (tables T-233, T-234). Do not edit by hand; npm run gen.

import { assertNever, regionTable, stepByTable, type EffectBuilders, type Step } from '../step-by-table/step-by-table'

export interface StandingNotification {
  readonly reason: string
  readonly affectedCount: number | null
  readonly callerName?: string | null
  readonly fieldName?: string | null
  readonly characterLimit?: number | null
}

export interface NotificationValuesStateCarried {
  readonly standing: readonly StandingNotification[]
}

export interface NotificationValuesEventCarried {
  readonly reason: string
  readonly affectedCount: number | null
  readonly callerName: string | null
  readonly fieldName: string | null
  readonly characterLimit: number | null
  readonly silentWatchers: number
}

interface NotificationValuesEffectPayloads {
  readonly raiseNotification: { readonly reason: 'RS-23' }
}

export type NotificationValuesEffect = {
  readonly [N in NotificationValuesEffectName]: { readonly type: N } & NotificationValuesEffectPayloads[N]
}[NotificationValuesEffectName]

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region notifications (table T-286).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type NotificationValuesKey =
  | 'notifications'
  | 'notificationDisplayStateMachine.hidden'
  | 'notificationDisplayStateMachine.shown'
  | 'changeDeliveryStateMachine.idle'
  | 'changeDeliveryStateMachine.delivering'

export type NotificationDisplayState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'shown'; readonly standing: NotificationValuesStateCarried['standing'] }

export type ChangeDeliveryState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'delivering' }

export interface NotificationValues {
  readonly currentNotificationDisplayState: NotificationDisplayState
  readonly currentChangeDeliveryState: ChangeDeliveryState
}

export type NotificationValuesAxes = Omit<NotificationValues, never>

export type NotificationValuesEvent =
  | { readonly type: 'notificationRaised'; readonly reason: NotificationValuesEventCarried['reason']; readonly affectedCount: NotificationValuesEventCarried['affectedCount']; readonly callerName: NotificationValuesEventCarried['callerName']; readonly fieldName: NotificationValuesEventCarried['fieldName']; readonly characterLimit: NotificationValuesEventCarried['characterLimit'] }
  | { readonly type: 'notificationTimeElapsed'; readonly reason: NotificationValuesEventCarried['reason'] }
  | { readonly type: 'newestNotificationDismissAsked' }
  | { readonly type: 'notificationDismissPressed'; readonly reason: NotificationValuesEventCarried['reason']; readonly callerName: NotificationValuesEventCarried['callerName'] }
  | { readonly type: 'documentReplaced' }
  | { readonly type: 'changeDelivered'; readonly silentWatchers: NotificationValuesEventCarried['silentWatchers'] }

export type NotificationValuesEffectName =
  | 'raiseNotification'

export type NotificationValuesGuardName =
  | 'hasSilentWatcher'
  | 'isHiddenReason'
  | 'isLeavingNone'
  | 'isLeavingSome'
  | 'isOnlyOneStanding'
  | 'isSameReasonStanding'
  | 'isTimedCard'

const notificationDisplayStateMachine: { readonly initial: NotificationDisplayState } = {
  initial: { kind: 'hidden' },
}

const changeDeliveryStateMachine: { readonly initial: ChangeDeliveryState } = {
  initial: { kind: 'idle' },
}

const NOTIFICATION_VALUES_INITIAL_AXES: NotificationValuesAxes = {
  currentNotificationDisplayState: notificationDisplayStateMachine.initial,
  currentChangeDeliveryState: changeDeliveryStateMachine.initial,
}

const NOTIFICATION_VALUES_GUARDS = {
  hasSilentWatcher: (event: Extract<NotificationValuesEvent, { readonly type: 'changeDelivered' }>): boolean =>
    (event.silentWatchers ?? NaN) > 0,
  isHiddenReason: (event: Extract<NotificationValuesEvent, { readonly type: 'notificationRaised' }>): boolean =>
    notificationDisplay(event.reason) === 'hide',
  isLeavingNone: (values: NotificationValues, event: Extract<NotificationValuesEvent, { readonly type: 'notificationDismissPressed' }>): boolean => {
    const notificationDisplayStanding =
      values.currentNotificationDisplayState.kind === 'shown' ? values.currentNotificationDisplayState.standing
      : null
    return (reasonsOf(notificationDisplayStanding) as readonly unknown[]).includes(event.reason)
      && notificationDisplayStanding?.length === 1
  },
  isLeavingSome: (values: NotificationValues, event: Extract<NotificationValuesEvent, { readonly type: 'notificationDismissPressed' }>): boolean => {
    const notificationDisplayStanding =
      values.currentNotificationDisplayState.kind === 'shown' ? values.currentNotificationDisplayState.standing
      : null
    return (reasonsOf(notificationDisplayStanding) as readonly unknown[]).includes(event.reason)
      && (notificationDisplayStanding?.length ?? NaN) > 1
  },
  isOnlyOneStanding: (values: NotificationValues): boolean => {
    const notificationDisplayStanding =
      values.currentNotificationDisplayState.kind === 'shown' ? values.currentNotificationDisplayState.standing
      : null
    return notificationDisplayStanding?.length === 1
  },
  isSameReasonStanding: (values: NotificationValues, event: Extract<NotificationValuesEvent, { readonly type: 'notificationRaised' }>): boolean => {
    const notificationDisplayStanding =
      values.currentNotificationDisplayState.kind === 'shown' ? values.currentNotificationDisplayState.standing
      : null
    return (standingKeysOf(notificationDisplayStanding) as readonly unknown[]).includes(standingKey(event.reason, event.callerName))
  },
  isTimedCard: (values: NotificationValues, event: Extract<NotificationValuesEvent, { readonly type: 'notificationTimeElapsed' }>): boolean => {
    const notificationDisplayStanding =
      values.currentNotificationDisplayState.kind === 'shown' ? values.currentNotificationDisplayState.standing
      : null
    return notificationDisplay(event.reason) === 'autoDismiss'
      && (reasonsOf(notificationDisplayStanding) as readonly unknown[]).includes(event.reason)
  },
}

const REGION_TABLE = regionTable<NotificationValues, NotificationValuesEvent, NotificationValuesEffect, NotificationValuesGuardName, NotificationValuesTableParts>({
  machines: [
    {
      name: 'notificationDisplayStateMachine',
      holder: 'currentNotificationDisplayState',
      states: {
        hidden: {},
        shown: { carries: ['standing'] },
      },
      cells: {
        notificationRaised: {
          hidden: [
            { guard: [{ name: 'isHiddenReason' }], to: 'hidden' },
            { guard: [{ name: 'isHiddenReason', not: true }], to: 'shown' },
          ],
          shown: [
            { guard: [{ name: 'isHiddenReason' }], to: 'shown' },
            { guard: [{ name: 'isHiddenReason', not: true }, { name: 'isSameReasonStanding' }], to: 'shown' },
            { guard: [{ name: 'isHiddenReason', not: true }, { name: 'isSameReasonStanding', not: true }], to: 'shown' },
          ],
        },
        notificationTimeElapsed: {
          shown: [
            { guard: [{ name: 'isTimedCard' }, { name: 'isOnlyOneStanding' }], to: 'hidden' },
            { guard: [{ name: 'isTimedCard' }, { name: 'isOnlyOneStanding', not: true }], to: 'shown' },
          ],
        },
        newestNotificationDismissAsked: {
          shown: [
            { guard: [{ name: 'isOnlyOneStanding' }], to: 'hidden' },
            { guard: [{ name: 'isOnlyOneStanding', not: true }], to: 'shown' },
          ],
        },
        notificationDismissPressed: {
          shown: [
            { guard: [{ name: 'isLeavingNone' }], to: 'hidden' },
            { guard: [{ name: 'isLeavingSome' }], to: 'shown' },
          ],
        },
      },
    },
    {
      name: 'changeDeliveryStateMachine',
      holder: 'currentChangeDeliveryState',
      states: {
        idle: {},
        delivering: {},
      },
      cells: {
        documentReplaced: {
          idle: [
            { to: 'delivering' },
          ],
        },
        changeDelivered: {
          delivering: [
            { guard: [{ name: 'hasSilentWatcher', not: true }], to: 'idle' },
            { guard: [{ name: 'hasSilentWatcher' }], to: 'idle', effect: { type: 'raiseNotification', reason: 'RS-23' } },
          ],
        },
      },
    },
  ],
  root: {},
  guards: {
    hasSilentWatcher: (_values, event) => NOTIFICATION_VALUES_GUARDS.hasSilentWatcher(event as Extract<NotificationValuesEvent, { readonly type: 'changeDelivered' }>),
    isHiddenReason: (_values, event) => NOTIFICATION_VALUES_GUARDS.isHiddenReason(event as Extract<NotificationValuesEvent, { readonly type: 'notificationRaised' }>),
    isLeavingNone: (values, event) => NOTIFICATION_VALUES_GUARDS.isLeavingNone(values, event as Extract<NotificationValuesEvent, { readonly type: 'notificationDismissPressed' }>),
    isLeavingSome: (values, event) => NOTIFICATION_VALUES_GUARDS.isLeavingSome(values, event as Extract<NotificationValuesEvent, { readonly type: 'notificationDismissPressed' }>),
    isOnlyOneStanding: (values, _event) => NOTIFICATION_VALUES_GUARDS.isOnlyOneStanding(values),
    isSameReasonStanding: (values, event) => NOTIFICATION_VALUES_GUARDS.isSameReasonStanding(values, event as Extract<NotificationValuesEvent, { readonly type: 'notificationRaised' }>),
    isTimedCard: (values, event) => NOTIFICATION_VALUES_GUARDS.isTimedCard(values, event as Extract<NotificationValuesEvent, { readonly type: 'notificationTimeElapsed' }>),
  },
})

type NotificationValuesTableParts = {
  readonly carried: {
    readonly 'notificationDisplayStateMachine.shown': (values: NotificationValues, event: Extract<NotificationValuesEvent, { readonly type: 'notificationRaised' | 'notificationTimeElapsed' | 'newestNotificationDismissAsked' | 'notificationDismissPressed' }>) => Pick<NotificationValuesStateCarried, 'standing'>
  }
  readonly effects: EffectBuilders<NotificationValues, NotificationValuesEvent, NotificationValuesEffect, Record<never, never>>
  readonly root: Record<never, never>
}
// </generated>

// <generated -- do not edit by hand>
// From docs/spec/_source/notification-reasons.json (tables T-233 and T-234) and the rows of table T-220.
// Rebuild: npm run gen (tools/generate_notification_reasons.py).

// Spec: T-233
export type ReasonRow =
  | 'RS-1'
  | 'RS-2'
  | 'RS-3'
  | 'RS-4'
  | 'RS-5'
  | 'RS-6'
  | 'RS-7'
  | 'RS-8'
  | 'RS-9'
  | 'RS-10'
  | 'RS-11'
  | 'RS-12'
  | 'RS-13'
  | 'RS-14'
  | 'RS-78'
  | 'RS-79'
  | 'RS-80'
  | 'RS-81'
  | 'RS-120'
  | 'RS-140'
  | 'RS-122'
  | 'RS-123'
  | 'RS-146'
  | 'RS-149'
  | 'RS-150'
  | 'RS-147'
  | 'RS-96'
  | 'RS-109'
  | 'RS-112'
  | 'RS-113'
  | 'RS-16'
  | 'RS-19'
  | 'RS-105'
  | 'RS-20'
  | 'RS-21'
  | 'RS-22'
  | 'RS-23'
  | 'RS-24'
  | 'RS-25'
  | 'RS-26'
  | 'RS-27'
  | 'RS-28'
  | 'RS-29'
  | 'RS-30'
  | 'RS-31'
  | 'RS-32'
  | 'RS-33'
  | 'RS-34'
  | 'RS-40'
  | 'RS-41'
  | 'RS-42'
  | 'RS-43'
  | 'RS-44'
  | 'RS-46'
  | 'RS-63'
  | 'RS-64'
  | 'RS-91'
  | 'RS-49'
  | 'RS-50'
  | 'RS-121'
  | 'RS-142'
  | 'RS-141'
  | 'RS-51'
  | 'RS-52'
  | 'RS-89'
  | 'RS-90'
  | 'RS-104'
  | 'RS-106'
  | 'RS-107'
  | 'RS-53'
  | 'RS-54'
  | 'RS-55'
  | 'RS-95'
  | 'RS-56'
  | 'RS-57'
  | 'RS-58'
  | 'RS-144'
  | 'RS-145'
  | 'RS-82'
  | 'RS-83'
  | 'RS-84'
  | 'RS-85'
  | 'RS-86'
  | 'RS-87'
  | 'RS-88'
  | 'RS-59'
  | 'RS-60'
  | 'RS-61'
  | 'RS-66'
  | 'RS-65'
  | 'RS-67'
  | 'RS-68'
  | 'RS-69'
  | 'RS-70'
  | 'RS-71'
  | 'RS-72'
  | 'RS-73'
  | 'RS-114'
  | 'RS-115'
  | 'RS-74'
  | 'RS-75'
  | 'RS-76'
  | 'RS-117'
  | 'RS-92'
  | 'RS-97'
  | 'RS-98'
  | 'RS-110'
  | 'RS-116'
  | 'RS-108'
  | 'RS-99'
  | 'RS-100'
  | 'RS-102'
  | 'RS-103'
  | 'RS-130'
  | 'RS-131'
  | 'RS-132'
  | 'RS-143'
  | 'RS-15'

// Spec: T-220
export type InvariantRow =
  | 'IV-1'
  | 'IV-2'
  | 'IV-3'
  | 'IV-4'
  | 'IV-5'
  | 'IV-6'
  | 'IV-23'
  | 'IV-7'
  | 'IV-17'
  | 'IV-9'
  | 'IV-10'
  | 'IV-11'
  | 'IV-12'
  | 'IV-14'
  | 'IV-15'
  | 'IV-16'
  | 'IV-19'
  | 'IV-18'
  | 'IV-20'
  | 'IV-21'
  | 'IV-22'
  | 'IV-24'
  | 'IV-25'
  | 'IV-26'
  | 'IV-27'
  | 'IV-28'
  | 'IV-29'

// Spec: FR-076
export type NotificationReason = ReasonRow | InvariantRow

// Spec: T-234
export type QuestionRow =
  | 'QN-1'
  | 'QN-2'
  | 'QN-3'
  | 'QN-4'
  | 'QN-5'
  | 'QN-9'
  | 'QN-10'
  | 'QN-11'
  | 'QN-12'
  | 'QN-14'
  | 'QN-15'
  | 'QN-16'
  | 'QN-17'
  | 'QN-18'
  | 'QN-19'
  | 'QN-20'
  | 'QN-21'
  | 'QN-22'
  | 'QN-30'
  | 'QN-23'
  | 'QN-8'

// Spec: T-037
export type NotificationManner =
  | 'NT-1'
  | 'NT-3'
  | 'NT-3a'
  | 'NT-4'
  | 'NT-5'
  | 'NT-6'

// Spec: T-233, T-037
export const NOTIFICATION_MANNER_OF_REASON: Readonly<Record<NotificationReason, NotificationManner>> = {
  'RS-1': 'NT-3a',
  'RS-2': 'NT-3a',
  'RS-3': 'NT-3a',
  'RS-4': 'NT-1',
  'RS-5': 'NT-1',
  'RS-6': 'NT-1',
  'RS-7': 'NT-1',
  'RS-8': 'NT-1',
  'RS-9': 'NT-1',
  'RS-10': 'NT-1',
  'RS-11': 'NT-1',
  'RS-12': 'NT-1',
  'RS-13': 'NT-1',
  'RS-14': 'NT-1',
  'RS-78': 'NT-6',
  'RS-79': 'NT-6',
  'RS-80': 'NT-6',
  'RS-81': 'NT-1',
  'RS-120': 'NT-1',
  'RS-140': 'NT-1',
  'RS-122': 'NT-1',
  'RS-123': 'NT-1',
  'RS-146': 'NT-6',
  'RS-149': 'NT-6',
  'RS-150': 'NT-5',
  'RS-147': 'NT-6',
  'RS-96': 'NT-1',
  'RS-109': 'NT-1',
  'RS-112': 'NT-5',
  'RS-113': 'NT-5',
  'RS-16': 'NT-5',
  'RS-19': 'NT-4',
  'RS-105': 'NT-4',
  'RS-20': 'NT-5',
  'RS-21': 'NT-1',
  'RS-22': 'NT-5',
  'RS-23': 'NT-3a',
  'RS-24': 'NT-3a',
  'RS-25': 'NT-1',
  'RS-26': 'NT-1',
  'RS-27': 'NT-1',
  'RS-28': 'NT-1',
  'RS-29': 'NT-1',
  'RS-30': 'NT-1',
  'RS-31': 'NT-1',
  'RS-32': 'NT-1',
  'RS-33': 'NT-1',
  'RS-34': 'NT-1',
  'RS-40': 'NT-3a',
  'RS-41': 'NT-3a',
  'RS-42': 'NT-3a',
  'RS-43': 'NT-3a',
  'RS-44': 'NT-1',
  'RS-46': 'NT-3a',
  'RS-63': 'NT-5',
  'RS-64': 'NT-1',
  'RS-91': 'NT-1',
  'RS-49': 'NT-3',
  'RS-50': 'NT-5',
  'RS-121': 'NT-5',
  'RS-142': 'NT-5',
  'RS-141': 'NT-5',
  'RS-51': 'NT-5',
  'RS-52': 'NT-3',
  'RS-89': 'NT-3',
  'RS-90': 'NT-5',
  'RS-104': 'NT-3a',
  'RS-106': 'NT-5',
  'RS-107': 'NT-5',
  'RS-53': 'NT-1',
  'RS-54': 'NT-1',
  'RS-55': 'NT-1',
  'RS-95': 'NT-1',
  'RS-56': 'NT-1',
  'RS-57': 'NT-1',
  'RS-58': 'NT-1',
  'RS-144': 'NT-1',
  'RS-145': 'NT-1',
  'RS-82': 'NT-1',
  'RS-83': 'NT-1',
  'RS-84': 'NT-1',
  'RS-85': 'NT-1',
  'RS-86': 'NT-1',
  'RS-87': 'NT-1',
  'RS-88': 'NT-1',
  'RS-59': 'NT-3a',
  'RS-60': 'NT-5',
  'RS-61': 'NT-1',
  'RS-66': 'NT-3a',
  'RS-65': 'NT-5',
  'RS-67': 'NT-1',
  'RS-68': 'NT-5',
  'RS-69': 'NT-1',
  'RS-70': 'NT-1',
  'RS-71': 'NT-3',
  'RS-72': 'NT-5',
  'RS-73': 'NT-5',
  'RS-114': 'NT-5',
  'RS-115': 'NT-5',
  'RS-74': 'NT-1',
  'RS-75': 'NT-3a',
  'RS-76': 'NT-3a',
  'RS-117': 'NT-3a',
  'RS-92': 'NT-5',
  'RS-97': 'NT-1',
  'RS-98': 'NT-5',
  'RS-110': 'NT-5',
  'RS-116': 'NT-5',
  'RS-108': 'NT-5',
  'RS-99': 'NT-3a',
  'RS-100': 'NT-3a',
  'RS-102': 'NT-5',
  'RS-103': 'NT-5',
  'RS-130': 'NT-1',
  'RS-131': 'NT-5',
  'RS-132': 'NT-1',
  'RS-143': 'NT-5',
  'RS-15': 'NT-3a',
  'IV-1': 'NT-1',
  'IV-2': 'NT-1',
  'IV-3': 'NT-1',
  'IV-4': 'NT-1',
  'IV-5': 'NT-1',
  'IV-6': 'NT-1',
  'IV-23': 'NT-1',
  'IV-7': 'NT-1',
  'IV-17': 'NT-1',
  'IV-9': 'NT-1',
  'IV-10': 'NT-1',
  'IV-11': 'NT-1',
  'IV-12': 'NT-1',
  'IV-14': 'NT-1',
  'IV-15': 'NT-1',
  'IV-16': 'NT-1',
  'IV-19': 'NT-1',
  'IV-18': 'NT-1',
  'IV-20': 'NT-1',
  'IV-21': 'NT-1',
  'IV-22': 'NT-1',
  'IV-24': 'NT-1',
  'IV-25': 'NT-1',
  'IV-26': 'NT-1',
  'IV-27': 'NT-1',
  'IV-28': 'NT-1',
  'IV-29': 'NT-1',
}

// Spec: T-233, FR-076
export const NOTIFICATION_DISPLAY_OF_REASON: Readonly<Record<NotificationReason, 'show' | 'hide' | 'autoDismiss' | 'report'>> = {
  'RS-1': 'show',
  'RS-2': 'show',
  'RS-3': 'show',
  'RS-4': 'show',
  'RS-5': 'show',
  'RS-6': 'show',
  'RS-7': 'show',
  'RS-8': 'show',
  'RS-9': 'show',
  'RS-10': 'show',
  'RS-11': 'show',
  'RS-12': 'show',
  'RS-13': 'show',
  'RS-14': 'show',
  'RS-78': 'show',
  'RS-79': 'show',
  'RS-80': 'show',
  'RS-81': 'show',
  'RS-120': 'show',
  'RS-140': 'show',
  'RS-122': 'show',
  'RS-123': 'show',
  'RS-146': 'show',
  'RS-149': 'show',
  'RS-150': 'show',
  'RS-147': 'show',
  'RS-96': 'show',
  'RS-109': 'show',
  'RS-112': 'report',
  'RS-113': 'report',
  'RS-16': 'report',
  'RS-19': 'hide',
  'RS-105': 'show',
  'RS-20': 'show',
  'RS-21': 'show',
  'RS-22': 'hide',
  'RS-23': 'autoDismiss',
  'RS-24': 'show',
  'RS-25': 'show',
  'RS-26': 'show',
  'RS-27': 'hide',
  'RS-28': 'hide',
  'RS-29': 'hide',
  'RS-30': 'hide',
  'RS-31': 'hide',
  'RS-32': 'hide',
  'RS-33': 'autoDismiss',
  'RS-34': 'hide',
  'RS-40': 'hide',
  'RS-41': 'show',
  'RS-42': 'show',
  'RS-43': 'show',
  'RS-44': 'hide',
  'RS-46': 'hide',
  'RS-63': 'autoDismiss',
  'RS-64': 'show',
  'RS-91': 'show',
  'RS-49': 'hide',
  'RS-50': 'report',
  'RS-121': 'report',
  'RS-142': 'report',
  'RS-141': 'report',
  'RS-51': 'report',
  'RS-52': 'show',
  'RS-89': 'show',
  'RS-90': 'show',
  'RS-104': 'show',
  'RS-106': 'show',
  'RS-107': 'show',
  'RS-53': 'hide',
  'RS-54': 'autoDismiss',
  'RS-55': 'hide',
  'RS-95': 'autoDismiss',
  'RS-56': 'autoDismiss',
  'RS-57': 'show',
  'RS-58': 'autoDismiss',
  'RS-144': 'autoDismiss',
  'RS-145': 'autoDismiss',
  'RS-82': 'show',
  'RS-83': 'show',
  'RS-84': 'autoDismiss',
  'RS-85': 'autoDismiss',
  'RS-86': 'autoDismiss',
  'RS-87': 'autoDismiss',
  'RS-88': 'autoDismiss',
  'RS-59': 'autoDismiss',
  'RS-60': 'report',
  'RS-61': 'autoDismiss',
  'RS-66': 'autoDismiss',
  'RS-65': 'show',
  'RS-67': 'show',
  'RS-68': 'autoDismiss',
  'RS-69': 'autoDismiss',
  'RS-70': 'autoDismiss',
  'RS-71': 'report',
  'RS-72': 'report',
  'RS-73': 'report',
  'RS-114': 'report',
  'RS-115': 'report',
  'RS-74': 'hide',
  'RS-75': 'show',
  'RS-76': 'show',
  'RS-117': 'show',
  'RS-92': 'autoDismiss',
  'RS-97': 'show',
  'RS-98': 'autoDismiss',
  'RS-110': 'autoDismiss',
  'RS-116': 'autoDismiss',
  'RS-108': 'autoDismiss',
  'RS-99': 'show',
  'RS-100': 'show',
  'RS-102': 'show',
  'RS-103': 'show',
  'RS-130': 'autoDismiss',
  'RS-131': 'autoDismiss',
  'RS-132': 'show',
  'RS-143': 'show',
  'RS-15': 'show',
  'IV-1': 'show',
  'IV-2': 'show',
  'IV-3': 'show',
  'IV-4': 'show',
  'IV-5': 'show',
  'IV-6': 'show',
  'IV-23': 'show',
  'IV-7': 'show',
  'IV-17': 'show',
  'IV-9': 'show',
  'IV-10': 'show',
  'IV-11': 'show',
  'IV-12': 'show',
  'IV-14': 'show',
  'IV-15': 'show',
  'IV-16': 'show',
  'IV-19': 'show',
  'IV-18': 'show',
  'IV-20': 'show',
  'IV-21': 'show',
  'IV-22': 'show',
  'IV-24': 'show',
  'IV-25': 'show',
  'IV-26': 'show',
  'IV-27': 'show',
  'IV-28': 'show',
  'IV-29': 'show',
}

// Spec: T-233, FR-076
export const NOTIFICATION_WORDS_ROW_OF_REASON: Readonly<Record<NotificationReason, NotificationReason>> = {
  'RS-1': 'RS-1',
  'RS-2': 'RS-2',
  'RS-3': 'RS-3',
  'RS-4': 'RS-4',
  'RS-5': 'RS-5',
  'RS-6': 'RS-6',
  'RS-7': 'RS-6',
  'RS-8': 'RS-8',
  'RS-9': 'RS-6',
  'RS-10': 'RS-10',
  'RS-11': 'RS-11',
  'RS-12': 'RS-11',
  'RS-13': 'RS-11',
  'RS-14': 'RS-14',
  'RS-78': 'RS-78',
  'RS-79': 'RS-79',
  'RS-80': 'RS-80',
  'RS-81': 'RS-81',
  'RS-120': 'RS-120',
  'RS-140': 'RS-140',
  'RS-122': 'RS-122',
  'RS-123': 'RS-123',
  'RS-146': 'RS-146',
  'RS-149': 'RS-149',
  'RS-150': 'RS-150',
  'RS-147': 'RS-147',
  'RS-96': 'RS-96',
  'RS-109': 'RS-109',
  'RS-112': 'RS-112',
  'RS-113': 'RS-113',
  'RS-16': 'RS-16',
  'RS-19': 'RS-19',
  'RS-105': 'RS-105',
  'RS-20': 'RS-20',
  'RS-21': 'RS-21',
  'RS-22': 'RS-22',
  'RS-23': 'RS-23',
  'RS-24': 'RS-24',
  'RS-25': 'RS-25',
  'RS-26': 'RS-26',
  'RS-27': 'RS-27',
  'RS-28': 'RS-28',
  'RS-29': 'RS-29',
  'RS-30': 'RS-30',
  'RS-31': 'RS-31',
  'RS-32': 'RS-32',
  'RS-33': 'RS-33',
  'RS-34': 'RS-34',
  'RS-40': 'RS-40',
  'RS-41': 'RS-41',
  'RS-42': 'RS-15',
  'RS-43': 'RS-43',
  'RS-44': 'RS-44',
  'RS-46': 'RS-46',
  'RS-63': 'RS-63',
  'RS-64': 'RS-64',
  'RS-91': 'RS-91',
  'RS-49': 'RS-49',
  'RS-50': 'RS-50',
  'RS-121': 'RS-121',
  'RS-142': 'RS-142',
  'RS-141': 'RS-141',
  'RS-51': 'RS-51',
  'RS-52': 'RS-52',
  'RS-89': 'RS-89',
  'RS-90': 'RS-90',
  'RS-104': 'RS-104',
  'RS-106': 'RS-106',
  'RS-107': 'RS-107',
  'RS-53': 'RS-53',
  'RS-54': 'RS-54',
  'RS-55': 'RS-55',
  'RS-95': 'RS-95',
  'RS-56': 'RS-56',
  'RS-57': 'RS-57',
  'RS-58': 'RS-58',
  'RS-144': 'RS-144',
  'RS-145': 'RS-145',
  'RS-82': 'RS-82',
  'RS-83': 'RS-83',
  'RS-84': 'RS-84',
  'RS-85': 'RS-85',
  'RS-86': 'RS-86',
  'RS-87': 'RS-87',
  'RS-88': 'RS-88',
  'RS-59': 'RS-59',
  'RS-60': 'RS-60',
  'RS-61': 'RS-61',
  'RS-66': 'RS-66',
  'RS-65': 'RS-65',
  'RS-67': 'RS-67',
  'RS-68': 'RS-68',
  'RS-69': 'RS-69',
  'RS-70': 'RS-70',
  'RS-71': 'RS-71',
  'RS-72': 'RS-72',
  'RS-73': 'RS-73',
  'RS-114': 'RS-114',
  'RS-115': 'RS-115',
  'RS-74': 'RS-74',
  'RS-75': 'RS-75',
  'RS-76': 'RS-76',
  'RS-117': 'RS-117',
  'RS-92': 'RS-92',
  'RS-97': 'RS-97',
  'RS-98': 'RS-98',
  'RS-110': 'RS-110',
  'RS-116': 'RS-116',
  'RS-108': 'RS-108',
  'RS-99': 'RS-99',
  'RS-100': 'RS-100',
  'RS-102': 'RS-102',
  'RS-103': 'RS-103',
  'RS-130': 'RS-130',
  'RS-131': 'RS-131',
  'RS-132': 'RS-132',
  'RS-143': 'RS-143',
  'RS-15': 'RS-15',
  'IV-1': 'IV-1',
  'IV-2': 'IV-2',
  'IV-3': 'IV-3',
  'IV-4': 'IV-4',
  'IV-5': 'IV-5',
  'IV-6': 'IV-6',
  'IV-23': 'IV-23',
  'IV-7': 'IV-7',
  'IV-17': 'RS-21',
  'IV-9': 'IV-9',
  'IV-10': 'IV-10',
  'IV-11': 'IV-11',
  'IV-12': 'IV-12',
  'IV-14': 'IV-14',
  'IV-15': 'IV-15',
  'IV-16': 'IV-16',
  'IV-19': 'IV-19',
  'IV-18': 'IV-18',
  'IV-20': 'IV-20',
  'IV-21': 'IV-21',
  'IV-22': 'IV-22',
  'IV-24': 'IV-24',
  'IV-25': 'IV-25',
  'IV-26': 'IV-26',
  'IV-27': 'IV-27',
  'IV-28': 'IV-28',
  'IV-29': 'IV-29',
}
// </generated>

const KEPT_PARENT_TASK_REASON: NotificationReason = 'RS-150'

type NotificationStep = Step<NotificationValues, NotificationValuesEffect>

export const emptyNotificationValues: NotificationValues = { ...NOTIFICATION_VALUES_INITIAL_AXES }

// Spec: FR-076, NT-2, T-233, IMPS-1132
// Why: the guard language's notificationDisplay; the generated judgments call it by this name (SD-3).
/** @purity pure */
function notificationDisplay(reason: string): (typeof NOTIFICATION_DISPLAY_OF_REASON)[NotificationReason] | null {
  return Object.hasOwn(NOTIFICATION_DISPLAY_OF_REASON, reason) ? NOTIFICATION_DISPLAY_OF_REASON[reason as NotificationReason] : null
}

// Spec: FR-076, NT-3, T-233
/** @purity pure */
function wordsRow(reason: string): string {
  return Object.hasOwn(NOTIFICATION_WORDS_ROW_OF_REASON, reason) ? NOTIFICATION_WORDS_ROW_OF_REASON[reason as NotificationReason] : reason
}

// Spec: NT-8, NT-2
// Why: the guard language's reasonsOf; no standing notifications (the machine hidden) read as none.
/** @purity pure */
function reasonsOf(standing: readonly StandingNotification[] | null): readonly string[] {
  return standing === null ? [] : standing.map((one) => one.reason)
}

// Spec: NT-3, FR-076, AG-12
// Why: reasons sharing one row's words are one notification (CR-712 X-2); RS-106 and RS-107 stand once per caller name.
/** @purity pure */
function standingKey(reason: string, callerName: string | null | undefined): string {
  return JSON.stringify([wordsRow(reason), callerName ?? null])
}

// Spec: NT-3, AG-12
/** @purity pure */
function standingKeysOf(standing: readonly StandingNotification[] | null): readonly string[] {
  return standing === null ? [] : standing.map((one) => standingKey(one.reason, one.callerName))
}

/** @purity pure */
function standingOf(values: NotificationValues): readonly StandingNotification[] {
  return values.currentNotificationDisplayState.kind === 'shown' ? values.currentNotificationDisplayState.standing : []
}

// Why: with no callerName the match is by reason alone, which only notificationTimeElapsed asks for.
/** @purity pure */
function withoutReason(values: NotificationValues, reason: string, callerName?: string | null): readonly StandingNotification[] {
  const isGoing = (one: StandingNotification): boolean => one.reason === reason && (callerName === undefined || (one.callerName ?? null) === callerName)
  return standingOf(values).filter((one) => !isGoing(one))
}

// Spec: T-286, NT-3, NT-8, NT-2, FR-076, AG-12, IMPS-1132
// Why: every event that leaves the machine on `shown` writes the standing list here; a cell that keeps the notifications as they are (a hidden reason) returns the same list, so the step keeps the same state.
/** @purity pure */
function standingAfter(values: NotificationValues, event: Extract<NotificationValuesEvent, { readonly type: 'notificationRaised' | 'notificationTimeElapsed' | 'newestNotificationDismissAsked' | 'notificationDismissPressed' }>): readonly StandingNotification[] {
  const standing = standingOf(values)
  switch (event.type) {
    case 'notificationRaised': {
      if (NOTIFICATION_VALUES_GUARDS.isHiddenReason(event)) return standing
      const named = {
        ...(event.callerName == null ? {} : { callerName: event.callerName }),
        ...(event.fieldName == null ? {} : { fieldName: event.fieldName }),
        ...(event.characterLimit == null ? {} : { characterLimit: event.characterLimit }),
      }
      const raised = { reason: event.reason, affectedCount: event.affectedCount, ...named }
      const key = standingKey(event.reason, event.callerName)
      const same = standing.find((one) => standingKey(one.reason, one.callerName) === key)
      if (!NOTIFICATION_VALUES_GUARDS.isSameReasonStanding(values, event) || same === undefined) return [...standing, raised]
      // Why: the gathered notification moves to the end, so newest-first dismissal (NT-8) meets it first; a field notice and
      // RS-150 replace the count: one edit of one field (IMPS-2222, IMPS-2223), and a task moved twice counted once.
      const isCountAdded = event.fieldName == null && event.reason !== KEPT_PARENT_TASK_REASON
      const count = isCountAdded ? (same.affectedCount ?? 1) + (event.affectedCount ?? 1) : event.affectedCount
      const gathered = { reason: same.reason, affectedCount: count, ...named }
      return [...standing.filter((one) => one !== same), gathered]
    }
    case 'notificationTimeElapsed':
      return withoutReason(values, event.reason)
    case 'newestNotificationDismissAsked':
      return standing.slice(0, -1)
    case 'notificationDismissPressed':
      return withoutReason(values, event.reason, event.callerName)
    default:
      return assertNever(event)
  }
}

// Why: the standing list is the only value the notifications region builds; the one effect names its reason in the table, and the region has no root value.
const NOTIFICATION_PARTS: NotificationValuesTableParts = {
  carried: { 'notificationDisplayStateMachine.shown': (values, event) => ({ standing: standingAfter(values, event) }) },
  effects: {},
  root: {},
}

// Spec: SF-2, SF-8, SF-12, T-286
/** @purity pure */
export function stepNotificationValues(values: NotificationValues, event: NotificationValuesEvent): NotificationStep {
  return stepByTable(REGION_TABLE, NOTIFICATION_PARTS, values, event)
}
