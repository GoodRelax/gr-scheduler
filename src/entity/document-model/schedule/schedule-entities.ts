// File: Schedule: the schedule group's entity types, their column tables and the default calendar.
// @unit      UF-126  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/erd.json
//   docs/spec/_source/settings.json (table T-209)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
/** ET-21 of table T-056. */
export interface ScheduleData {
  /** AT-157 */
  readonly scheduleDataTimeZone: {
    /** AT-176 */
    readonly utcOffset: StandardUtcOffset
  }
  /** AT-143 */
  readonly sourceFormat?: 'grs' | 'mspdi12' | 'mspdi15'
  /** AT-139 */
  readonly importedTopTaskOutlineLevel?: number
  /** AT-21 */
  readonly mspdiImportCount?: number
  /** AT-177 */
  readonly lastMspdiImport?: {
    /** AT-178 */
    readonly importedAt: UtcInstant
    /** AT-179 */
    readonly fileName: string
  }
  /** AT-20 */
  readonly highestIssuedUid?: number
  /** AT-180 */
  readonly project?: Project
  /** AT-181 */
  readonly calendars?: readonly Calendar[]
  /** AT-182 */
  readonly passthroughCalendars?: ReadonlyArray<{
    /** AT-183 */
    readonly precedingCalendarUid?: Uid
    /** AT-184 */
    readonly mspdiElement: MspdiElement
  }>
  /** AT-185 */
  readonly tasks?: readonly Task[]
  /** AT-186 */
  readonly passthroughTasks?: ReadonlyArray<{
    /** AT-187 */
    readonly precedingTaskUid?: Uid
    /** AT-188 */
    readonly mspdiElement: MspdiElement
  }>
  /** AT-189 */
  readonly resources?: readonly Resource[]
  /** AT-190 */
  readonly passthroughResources?: ReadonlyArray<{
    /** AT-191 */
    readonly precedingResourceUid?: Uid
    /** AT-192 */
    readonly mspdiElement: MspdiElement
  }>
  /** AT-193 */
  readonly assignments?: readonly Assignment[]
  /** AT-194 */
  readonly passthroughAssignments?: ReadonlyArray<{
    /** AT-195 */
    readonly precedingAssignmentUid?: Uid
    /** AT-196 */
    readonly mspdiElement: MspdiElement
  }>
  /** AT-197 */
  readonly taskGroups?: readonly TaskGroup[]
  /** AT-198 */
  readonly baselineTasks?: readonly BaselineTask[]
  /** AT-199 */
  readonly highlightBoxes?: readonly HighlightBox[]
  /** AT-200 */
  readonly commentBoxes?: readonly CommentBox[]
}

/** ET-1 of table T-056. */
export interface Project {
  /** AT-1 */
  readonly uid?: string
  /** AT-2 */
  readonly name?: string
  /** AT-3 */
  readonly title?: string
  /** AT-4 */
  readonly subject?: string
  /** AT-5 */
  readonly category?: string
  /** AT-6 */
  readonly company?: string
  /** AT-7 */
  readonly manager?: string
  /** AT-8 */
  readonly author?: string
  /** AT-9 */
  readonly creationDate?: DateTime
  /** AT-10 */
  readonly revision?: number
  /** AT-12 */
  readonly startDate?: DateTime
  /** AT-18 */
  readonly calendarUid?: Uid
  /** AT-154 */
  readonly defaultStartTime?: Time
  /** AT-155 */
  readonly defaultFinishTime?: Time
  /** AT-14 */
  readonly minutesPerDay?: number
  /** AT-15 */
  readonly minutesPerWeek?: number
  /** AT-16 */
  readonly daysPerMonth?: number
  /** AT-17 */
  readonly weekStartDay?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  /** AT-13 */
  readonly statusDate?: DateTime
  /** AT-201 */
  readonly grs?: {
    /** AT-22 */
    readonly passthrough: Passthrough
  }
}

/** ET-6 of table T-056. */
export interface Calendar {
  /** AT-63 */
  readonly uid: Uid
  /** AT-64 */
  readonly name?: string
  /** AT-65 */
  readonly isBaseCalendar?: boolean
  /** AT-66 */
  readonly baseCalendarUid?: Uid
  /** AT-202 */
  readonly grs?: {
    /** AT-68 */
    readonly passthrough: Passthrough
  }
  /** AT-70 */
  readonly weekDays?: readonly WeekDay[]
  /** AT-71 */
  readonly exceptions?: readonly Exception[]
}

/** ET-7 of table T-056. */
export interface WeekDay {
  /** AT-73 */
  readonly dayType: 1 | 2 | 3 | 4 | 5 | 6 | 7
  /** AT-74 */
  readonly dayWorking?: boolean
  /** AT-203 */
  readonly grs?: {
    /** AT-75 */
    readonly passthrough: Passthrough
  }
  /** AT-158 */
  readonly workingTimes?: readonly WorkingTime[]
}

/** ET-8 of table T-056. */
export interface Exception {
  /** AT-78 */
  readonly name?: string
  /** AT-79 */
  readonly fromDate?: DateTime
  /** AT-80 */
  readonly toDate?: DateTime
  /** AT-81 */
  readonly dayWorking?: boolean
  /** AT-82 */
  readonly type?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  /** AT-204 */
  readonly period?: number
  /** AT-205 */
  readonly grs?: {
    /** AT-83 */
    readonly passthrough: Passthrough
  }
  /** AT-159 */
  readonly workingTimes?: readonly WorkingTime[]
}

/** ET-19 of table T-056. */
export interface WorkingTime {
  /** AT-161 */
  readonly fromTime?: Time
  /** AT-162 */
  readonly toTime?: Time
}

/** ET-2 of table T-056. */
export interface Task {
  // Trap: the milestone rule reaches into grs.style; the type keeps taskShape and milestoneShape
  //   both optional -- the validator judges the rule.
  /** AT-24 */
  readonly uid: Uid
  /** AT-27 */
  readonly name?: string
  /** AT-28 */
  readonly start: DateTime
  /** AT-29 */
  readonly finish: DateTime
  /** AT-141 */
  readonly stop?: DateTime
  /** AT-37 */
  readonly resume?: DateTime
  /** AT-38 */
  readonly resumeValid?: boolean
  /** AT-30 */
  readonly milestone?: boolean
  /** AT-39 */
  readonly percentComplete?: number
  /** AT-34 */
  readonly actualStart?: DateTime
  /** AT-36 */
  readonly actualFinish?: DateTime
  /** AT-33 */
  readonly calendarUid?: Uid
  /** AT-31 */
  readonly deadline?: DateTime
  /** AT-206 */
  readonly hyperlink?: string
  /** AT-207 */
  readonly hyperlinkAddress?: string
  /** AT-32 */
  readonly notes?: string
  /** AT-25 */
  readonly parentTaskUid?: Uid
  /** AT-26 */
  readonly siblingIndex?: number
  /** AT-208 */
  readonly grs: {
    /** AT-40 */
    readonly startSlopeElapsedMinutes?: number
    /** AT-41 */
    readonly finishSlopeElapsedMinutes?: number
    /** AT-209 */
    readonly style: TaskStyle
    /** AT-61 */
    readonly taskGroupId: Uuid
    /** AT-210 */
    readonly importOrigin?: ImportOrigin
    /** AT-43 */
    readonly passthrough?: Passthrough
    readonly mspdiImport?: {
      readonly progressInMspdiFile: Readonly<Partial<Record<
        'ActualStart' | 'ActualFinish' | 'Stop' | 'Resume' | 'ResumeValid' | 'PercentComplete' | 'ActualDuration',
        string
      >>>
      readonly grsProgressAtImport: Readonly<Pick<
        Task,
        'start' | 'finish' | 'milestone' | 'actualStart' | 'actualFinish' | 'stop' | 'resume' | 'resumeValid'
      >> & {
        readonly percentComplete: number
        readonly actualWorkingMinutes?: number
      }
    }
  }
  /** AT-42 */
  readonly predecessorLinks?: readonly PredecessorLink[]
}

/** ET-3 of table T-056. */
export interface PredecessorLink {
  /** AT-45 */
  readonly predecessorUid: Uid
  /** AT-46 */
  readonly type: 0 | 1 | 2 | 3
  /** AT-47 */
  readonly linkLag?: number
  /** AT-48 */
  readonly lagFormat?:
    | 3
    | 4
    | 5
    | 6
    | 7
    | 8
    | 9
    | 10
    | 11
    | 12
    | 19
    | 20
    | 35
    | 36
    | 37
    | 38
    | 39
    | 40
    | 41
    | 42
    | 43
    | 44
    | 51
    | 52
  /** AT-211 */
  readonly grs?: {
    /** AT-49 */
    readonly passthrough: Passthrough
  }
}

/** ET-12 of table T-056. */
export interface ImportOrigin {
  /** AT-106 */
  readonly sourceProjectUid?: string
  /** AT-107 */
  readonly sourceTaskUid: number
  /** AT-109 */
  readonly importSessionId: Uuid
  /** AT-108 */
  readonly mspdiImportCountWhenLastIncluded: number
}

/** ET-9 of table T-056. */
export interface Resource {
  /** AT-85 */
  readonly uid: Uid
  /** AT-86 */
  readonly name?: string
  /** AT-87 */
  readonly type?: 0 | 1
  /** AT-88 */
  readonly isCostResource?: boolean
  /** AT-89 */
  readonly calendarUid?: Uid
  /** AT-212 */
  readonly grs?: {
    /** AT-90 */
    readonly passthrough: Passthrough
  }
}

/** ET-10 of table T-056. */
export interface Assignment {
  /** AT-92 */
  readonly uid: Uid
  /** AT-93 */
  readonly taskUid?: Uid
  /** AT-94 */
  readonly resourceUid?: Uid
  /** AT-213 */
  readonly grs?: {
    /** AT-95 */
    readonly passthrough: Passthrough
  }
}

/** ET-4 of table T-056. */
export interface TaskGroup {
  /** AT-51 */
  readonly id: Uuid
  /** AT-53 */
  readonly name?: string
  /** AT-52 */
  readonly parentTaskGroupId?: Uuid
  /** AT-55 */
  readonly siblingIndex?: number
  /** AT-58 */
  readonly style?: TaskGroupStyle
  /** AT-59 */
  readonly minHeightPx?: number
  /** AT-54 */
  readonly representativeTaskUid?: Uid
  /** AT-214 */
  readonly hyperlinkAddress?: string
  /** AT-215 */
  readonly hyperlink?: string
  /** AT-153 */
  readonly showMode?: 'shown' | 'hidden' | 'automatic' | 'hiddenUntilZoomIn'
  /** AT-144 */
  readonly allowedEditorGroupName?: string
}

/** ET-18 of table T-056. */
export interface BaselineTask {
  /** AT-134 */
  readonly uid: Uid
  /** AT-135 */
  readonly name?: string
  /** AT-136 */
  readonly start: DateTime
  /** AT-137 */
  readonly finish: DateTime
  /** AT-138 */
  readonly milestone?: boolean
}

/** ET-14 of table T-056. */
export interface HighlightBox {
  /** AT-116 */
  readonly id: Uuid
  /** AT-216 */
  readonly style: HighlightBoxStyle
  /** AT-117 */
  readonly firstDay: Day
  /** AT-118 */
  readonly lastDay: Day
  /** AT-119 */
  readonly firstTaskGroupId: Uuid
  /** AT-120 */
  readonly lastTaskGroupId: Uuid
}

/** ET-13 of table T-056. */
export interface CommentBox {
  /** AT-110 */
  readonly id: Uuid
  /** AT-112 */
  readonly text?: string
  /** AT-217 */
  readonly style: CommentBoxStyle
  /** AT-218 */
  readonly leaderTarget: LeaderTarget
  /** AT-115 */
  readonly bodyOffsetPx: {
    /** AT-219 */
    readonly dx: number
    /** AT-220 */
    readonly dy: number
  }
  /** AT-221 */
  readonly hyperlinkAddress?: string
  /** AT-222 */
  readonly hyperlink?: string
}

/** ET-22 of table T-056. */
export type LeaderTarget =
  | {
      /** AT-223 */
      readonly type: 'freePoint'
      /** AT-113 */
      readonly dateTime: DateTime
      /** AT-114 */
      readonly taskGroupId: Uuid
      /** AT-163 */
      readonly taskGroupTopOffsetPercent: number
    }
  | {
      /** AT-223 */
      readonly type: 'task'
      /** AT-164 */
      readonly taskUid: Uid
      /** AT-165 */
      readonly snapPart: 'planBar' | 'actualBar' | 'milestoneMark'
      /** AT-167 */
      readonly snapPoint:
        | 'topLeftCorner'
        | 'topMiddle'
        | 'topRightCorner'
        | 'rightMiddle'
        | 'bottomRightCorner'
        | 'bottomMiddle'
        | 'bottomLeftCorner'
        | 'leftMiddle'
    }
  | {
      /** AT-223 */
      readonly type: 'highlightBox'
      /** AT-166 */
      readonly highlightBoxId: Uuid
      /** AT-167 */
      readonly snapPoint:
        | 'topLeftCorner'
        | 'topMiddle'
        | 'topRightCorner'
        | 'rightMiddle'
        | 'bottomRightCorner'
        | 'bottomMiddle'
        | 'bottomLeftCorner'
        | 'leftMiddle'
    }

/** ET-24 of table T-056. */
export type Uid = number

/** ET-25 of table T-056. */
export type Uuid = string

/** ET-26 of table T-056. */
export type Day = string

/** ET-27 of table T-056. */
export type Time = string

/** ET-28 of table T-056. */
export type DateTime = string

/** ET-29 of table T-056. */
export type UtcInstant = string

/** ET-30 of table T-056. */
export type StandardUtcOffset =
  | '-12:00'
  | '-11:00'
  | '-10:00'
  | '-09:00'
  | '-08:00'
  | '-07:00'
  | '-06:00'
  | '-05:00'
  | '-04:00'
  | '-03:00'
  | '-02:00'
  | '-01:00'
  | '+00:00'
  | '+01:00'
  | '+02:00'
  | '+03:00'
  | '+04:00'
  | '+05:00'
  | '+05:30'
  | '+06:00'
  | '+07:00'
  | '+08:00'
  | '+09:00'
  | '+10:00'
  | '+11:00'
  | '+12:00'
  | '+13:00'

/** ET-31 of table T-056. */
export type MspdiValue = string | readonly MspdiValue[] | { readonly [key: string]: MspdiValue }

/** ET-32 of table T-056. */
export type Passthrough = { readonly [key: string]: MspdiValue }

/** ET-15 of table T-056. */
export type MspdiElement = { readonly [key: string]: MspdiValue }

/** ET-33 of table T-056. */
export interface ColorSide {
  /** AT-231 */
  readonly hexColor: string
  /** AT-232 */
  readonly isCalculatedFromOppositeColorScheme?: true
}

/** ET-34 of table T-056. */
export type Color =
  | {
      /** AT-233 */
      readonly type: 'theme'
    }
  | {
      /** AT-233 */
      readonly type: 'palette'
      /** AT-234 */
      readonly name:
        | 'white'
        | 'black'
        | 'dimGray'
        | 'lightGray'
        | 'red'
        | 'blue'
        | 'yellow'
        | 'green'
        | 'orange'
        | 'purple'
    }
  | {
      // Trap: the schema also wants one of light, dark; the type leaves them optional.
      /** AT-233 */
      readonly type: 'custom'
      /** AT-235 */
      readonly light?: ColorSide
      /** AT-236 */
      readonly dark?: ColorSide
    }

/** ET-35 of table T-056. */
export type TaskGroupColor = Color

/** ET-36 of table T-056. */
export interface Paint {
  /** AT-237 */
  readonly color: Color
  /** AT-151 */
  readonly opacityPercent?: number
}

/** ET-37 of table T-056. */
export interface Stroke {
  /** AT-238 */
  readonly color: Color
  /** AT-239 */
  readonly opacityPercent?: number
  /** AT-104 */
  readonly widthPx: number
}

/** ET-38 of table T-056. */
export interface ShapeStyle {
  /** AT-240 */
  readonly fill?: Paint
  /** AT-241 */
  readonly stroke?: Stroke
}

/** ET-11 of table T-056. */
export interface TaskStyle {
  /** AT-100 */
  readonly taskShape?: 'rectangle' | 'chevron' | 'arrow' | 'dumbbell'
  /** AT-101 */
  readonly milestoneShape?:
    | 'circle'
    | 'hexagon'
    | 'pentagon'
    | 'diamond'
    | 'square'
    | 'star'
    | 'triangleUp'
    | 'triangleDown'
    | 'file'
    | 'box'
    | 'floppyDisk'
    | 'cylinder'
    | 'meetingPeople'
    | 'smilingFace'
    | 'beerMug'
  /** AT-102 */
  readonly fill?: Paint
  /** AT-103 */
  readonly stroke?: Stroke
}

/** ET-39 of table T-056. */
export interface TaskGroupStyle {
  /** AT-242 */
  readonly color: TaskGroupColor
}

/** ET-40 of table T-056. */
export interface HighlightBoxStyle {
  /** AT-122 */
  readonly cornerRadiusPx?: number
  /** AT-146 */
  readonly fill: Paint
  /** AT-121 */
  readonly stroke?: Stroke
}

/** ET-41 of table T-056. */
export interface CommentBoxStyle {
  /** AT-150 */
  readonly fill: Paint
  /** AT-148 */
  readonly stroke?: Stroke
  /** AT-243 */
  readonly font: {
    /** AT-152 */
    readonly color: Color
    /** AT-168 */
    readonly sizePx: number
  }
}

type ColumnOf<T> = T extends unknown ? keyof T & string : never

// Spec: T-058, IV-14
export const DATE_COLUMNS: {
  readonly Project: readonly ColumnOf<Project>[]
  readonly Exception: readonly ColumnOf<Exception>[]
  readonly Task: readonly ColumnOf<Task>[]
  readonly BaselineTask: readonly ColumnOf<BaselineTask>[]
  readonly HighlightBox: readonly ColumnOf<HighlightBox>[]
  readonly LeaderTarget: readonly ColumnOf<LeaderTarget>[]
} = {
  Project: ['creationDate', 'startDate', 'statusDate'],
  Exception: ['fromDate', 'toDate'],
  Task: ['start', 'finish', 'stop', 'resume', 'actualStart', 'actualFinish', 'deadline'],
  BaselineTask: ['start', 'finish'],
  HighlightBox: ['firstDay', 'lastDay'],
  LeaderTarget: ['dateTime'],
}

// Spec: T-058
export interface ColumnShape {
  readonly kind: string
  readonly choices: readonly (string | number | boolean)[] | null
  readonly min: number | null
  readonly max: number | null
  readonly isRequired: boolean
}

// Spec: T-058, T-016
export const COLUMN_SHAPES: {
  readonly Task: {
    readonly [column: string]: ColumnShape
  }
  readonly TaskGroup: {
    readonly [column: string]: ColumnShape
  }
  readonly PredecessorLink: {
    readonly [column: string]: ColumnShape
  }
  readonly CommentBox: {
    readonly [column: string]: ColumnShape
  }
  readonly HighlightBox: {
    readonly [column: string]: ColumnShape
  }
  readonly LeaderTarget: {
    readonly [column: string]: ColumnShape
  }
  readonly TaskStyle: {
    readonly [column: string]: ColumnShape
  }
  readonly TaskGroupStyle: {
    readonly [column: string]: ColumnShape
  }
  readonly HighlightBoxStyle: {
    readonly [column: string]: ColumnShape
  }
  readonly CommentBoxStyle: {
    readonly [column: string]: ColumnShape
  }
  readonly Paint: {
    readonly [column: string]: ColumnShape
  }
  readonly Stroke: {
    readonly [column: string]: ColumnShape
  }
  readonly Color: {
    readonly [column: string]: ColumnShape
  }
  readonly ColorSide: {
    readonly [column: string]: ColumnShape
  }
} = {
  Task: {
    uid: { kind: 'integer', choices: null, min: 1, max: 2147483647, isRequired: true },
    name: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    start: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    finish: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    stop: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    resume: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    resumeValid: { kind: 'boolean', choices: null, min: null, max: null, isRequired: false },
    milestone: { kind: 'boolean', choices: null, min: null, max: null, isRequired: false },
    percentComplete: { kind: 'integer', choices: null, min: 0, max: null, isRequired: false },
    actualStart: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    actualFinish: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    calendarUid: { kind: 'integer', choices: null, min: 1, max: 2147483647, isRequired: false },
    deadline: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    hyperlink: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    hyperlinkAddress: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    notes: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    parentTaskUid: { kind: 'integer', choices: null, min: 1, max: 2147483647, isRequired: false },
    siblingIndex: { kind: 'integer', choices: null, min: 0, max: null, isRequired: false },
    grs: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    'grs.startSlopeElapsedMinutes': { kind: 'integer', choices: null, min: 0, max: null, isRequired: false },
    'grs.finishSlopeElapsedMinutes': { kind: 'integer', choices: null, min: 0, max: null, isRequired: false },
    'grs.style': { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    'grs.taskGroupId': { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    'grs.importOrigin': { kind: 'object', choices: null, min: null, max: null, isRequired: false },
    'grs.passthrough': { kind: 'object', choices: null, min: null, max: null, isRequired: false },
    predecessorLinks: { kind: 'array', choices: null, min: null, max: null, isRequired: false },
  },
  TaskGroup: {
    id: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    name: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    parentTaskGroupId: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    siblingIndex: { kind: 'integer', choices: null, min: 0, max: null, isRequired: false },
    style: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
    minHeightPx: { kind: 'integer', choices: null, min: 1, max: null, isRequired: false },
    representativeTaskUid: { kind: 'integer', choices: null, min: 1, max: 2147483647, isRequired: false },
    hyperlinkAddress: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    hyperlink: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    showMode: { kind: 'string', choices: ['shown', 'hidden', 'automatic', 'hiddenUntilZoomIn'], min: null, max: null, isRequired: false },
    allowedEditorGroupName: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
  },
  PredecessorLink: {
    predecessorUid: { kind: 'integer', choices: null, min: 1, max: 2147483647, isRequired: true },
    type: { kind: 'integer', choices: [0, 1, 2, 3], min: null, max: null, isRequired: true },
    linkLag: { kind: 'integer', choices: null, min: null, max: null, isRequired: false },
    lagFormat: { kind: 'integer', choices: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 20, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 51, 52], min: null, max: null, isRequired: false },
    grs: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
    'grs.passthrough': { kind: 'object', choices: null, min: null, max: null, isRequired: true },
  },
  CommentBox: {
    id: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    text: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    style: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    leaderTarget: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    bodyOffsetPx: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    'bodyOffsetPx.dx': { kind: 'number', choices: null, min: null, max: null, isRequired: true },
    'bodyOffsetPx.dy': { kind: 'number', choices: null, min: null, max: null, isRequired: true },
    hyperlinkAddress: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    hyperlink: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
  },
  HighlightBox: {
    id: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    style: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    firstDay: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    lastDay: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    firstTaskGroupId: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    lastTaskGroupId: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
  },
  LeaderTarget: {
    type: { kind: 'string', choices: ['freePoint', 'task', 'highlightBox'], min: null, max: null, isRequired: true },
    dateTime: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    taskGroupId: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    taskGroupTopOffsetPercent: { kind: 'number', choices: null, min: 0, max: 100, isRequired: false },
    taskUid: { kind: 'integer', choices: null, min: 1, max: 2147483647, isRequired: false },
    snapPart: { kind: 'string', choices: ['planBar', 'actualBar', 'milestoneMark'], min: null, max: null, isRequired: false },
    highlightBoxId: { kind: 'string', choices: null, min: null, max: null, isRequired: false },
    snapPoint: { kind: 'string', choices: ['topLeftCorner', 'topMiddle', 'topRightCorner', 'rightMiddle', 'bottomRightCorner', 'bottomMiddle', 'bottomLeftCorner', 'leftMiddle'], min: null, max: null, isRequired: false },
  },
  TaskStyle: {
    taskShape: { kind: 'string', choices: ['rectangle', 'chevron', 'arrow', 'dumbbell'], min: null, max: null, isRequired: false },
    milestoneShape: { kind: 'string', choices: ['circle', 'hexagon', 'pentagon', 'diamond', 'square', 'star', 'triangleUp', 'triangleDown', 'file', 'box', 'floppyDisk', 'cylinder', 'meetingPeople', 'smilingFace', 'beerMug'], min: null, max: null, isRequired: false },
    fill: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
    stroke: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
  },
  TaskGroupStyle: {
    color: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
  },
  HighlightBoxStyle: {
    cornerRadiusPx: { kind: 'number', choices: null, min: 0, max: 24, isRequired: false },
    fill: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    stroke: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
  },
  CommentBoxStyle: {
    fill: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    stroke: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
    font: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    'font.color': { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    'font.sizePx': { kind: 'integer', choices: null, min: 8, max: 24, isRequired: true },
  },
  Paint: {
    color: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    opacityPercent: { kind: 'integer', choices: null, min: 0, max: 100, isRequired: false },
  },
  Stroke: {
    color: { kind: 'object', choices: null, min: null, max: null, isRequired: true },
    opacityPercent: { kind: 'integer', choices: null, min: 0, max: 100, isRequired: false },
    widthPx: { kind: 'integer', choices: null, min: 1, max: 10, isRequired: true },
  },
  Color: {
    type: { kind: 'string', choices: ['theme', 'palette', 'custom'], min: null, max: null, isRequired: true },
    name: { kind: 'string', choices: ['white', 'black', 'dimGray', 'lightGray', 'red', 'blue', 'yellow', 'green', 'orange', 'purple'], min: null, max: null, isRequired: false },
    light: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
    dark: { kind: 'object', choices: null, min: null, max: null, isRequired: false },
  },
  ColorSide: {
    hexColor: { kind: 'string', choices: null, min: null, max: null, isRequired: true },
    isCalculatedFromOppositeColorScheme: { kind: 'boolean', choices: [true], min: null, max: null, isRequired: false },
  },
}

// Spec: T-057
export interface ForeignKeyColumn {
  readonly fromColumn: string
  readonly child: string
  readonly toColumn: string
}

export interface NestedRows {
  readonly column: string
  readonly entity: string
  readonly hasManyRows: boolean
}

// Spec: T-056, T-058
export interface EntityRows {
  readonly entity: string
  readonly scheduleKey: string | null
  readonly hasManyRows: boolean
  readonly primaryKey: readonly string[]
  readonly foreignKeys: readonly ForeignKeyColumn[]
  readonly nested: readonly NestedRows[]
}

// Spec: IV-1, IV-2
// Trap: no relation of table T-057 lands these marked keys, so IV-2
// judges none of them:
//   ScheduleData.passthroughCalendars.precedingCalendarUid
//   ScheduleData.passthroughTasks.precedingTaskUid
//   ScheduleData.passthroughResources.precedingResourceUid
//   ScheduleData.passthroughAssignments.precedingAssignmentUid
export const ENTITY_ROWS: readonly EntityRows[] = [
  {
    entity: 'Project',
    scheduleKey: 'project',
    hasManyRows: false,
    primaryKey: [],
    foreignKeys: [{ fromColumn: 'calendarUid', child: 'Calendar', toColumn: 'uid' }],
    nested: [],
  },
  {
    entity: 'Calendar',
    scheduleKey: 'calendars',
    hasManyRows: true,
    primaryKey: ['uid'],
    foreignKeys: [{ fromColumn: 'baseCalendarUid', child: 'Calendar', toColumn: 'uid' }],
    nested: [
      { column: 'weekDays', entity: 'WeekDay', hasManyRows: true },
      { column: 'exceptions', entity: 'Exception', hasManyRows: true },
    ],
  },
  {
    entity: 'WeekDay',
    scheduleKey: null,
    hasManyRows: false,
    primaryKey: [],
    foreignKeys: [],
    nested: [{ column: 'workingTimes', entity: 'WorkingTime', hasManyRows: true }],
  },
  {
    entity: 'Exception',
    scheduleKey: null,
    hasManyRows: false,
    primaryKey: [],
    foreignKeys: [],
    nested: [{ column: 'workingTimes', entity: 'WorkingTime', hasManyRows: true }],
  },
  {
    entity: 'WorkingTime',
    scheduleKey: null,
    hasManyRows: false,
    primaryKey: [],
    foreignKeys: [],
    nested: [],
  },
  {
    entity: 'Task',
    scheduleKey: 'tasks',
    hasManyRows: true,
    primaryKey: ['uid'],
    foreignKeys: [
      { fromColumn: 'calendarUid', child: 'Calendar', toColumn: 'uid' },
      { fromColumn: 'parentTaskUid', child: 'Task', toColumn: 'uid' },
      { fromColumn: 'grs.taskGroupId', child: 'TaskGroup', toColumn: 'id' },
    ],
    nested: [
      { column: 'grs.importOrigin', entity: 'ImportOrigin', hasManyRows: false },
      { column: 'predecessorLinks', entity: 'PredecessorLink', hasManyRows: true },
    ],
  },
  {
    entity: 'PredecessorLink',
    scheduleKey: null,
    hasManyRows: false,
    primaryKey: [],
    foreignKeys: [{ fromColumn: 'predecessorUid', child: 'Task', toColumn: 'uid' }],
    nested: [],
  },
  {
    entity: 'ImportOrigin',
    scheduleKey: null,
    hasManyRows: false,
    primaryKey: [],
    foreignKeys: [],
    nested: [],
  },
  {
    entity: 'Resource',
    scheduleKey: 'resources',
    hasManyRows: true,
    primaryKey: ['uid'],
    foreignKeys: [{ fromColumn: 'calendarUid', child: 'Calendar', toColumn: 'uid' }],
    nested: [],
  },
  {
    entity: 'Assignment',
    scheduleKey: 'assignments',
    hasManyRows: true,
    primaryKey: ['uid'],
    foreignKeys: [
      { fromColumn: 'taskUid', child: 'Task', toColumn: 'uid' },
      { fromColumn: 'resourceUid', child: 'Resource', toColumn: 'uid' },
    ],
    nested: [],
  },
  {
    entity: 'TaskGroup',
    scheduleKey: 'taskGroups',
    hasManyRows: true,
    primaryKey: ['id'],
    foreignKeys: [
      { fromColumn: 'parentTaskGroupId', child: 'TaskGroup', toColumn: 'id' },
      { fromColumn: 'representativeTaskUid', child: 'Task', toColumn: 'uid' },
    ],
    nested: [],
  },
  {
    entity: 'BaselineTask',
    scheduleKey: 'baselineTasks',
    hasManyRows: true,
    primaryKey: ['uid'],
    foreignKeys: [],
    nested: [],
  },
  {
    entity: 'HighlightBox',
    scheduleKey: 'highlightBoxes',
    hasManyRows: true,
    primaryKey: ['id'],
    foreignKeys: [
      { fromColumn: 'firstTaskGroupId', child: 'TaskGroup', toColumn: 'id' },
      { fromColumn: 'lastTaskGroupId', child: 'TaskGroup', toColumn: 'id' },
    ],
    nested: [],
  },
  {
    entity: 'CommentBox',
    scheduleKey: 'commentBoxes',
    hasManyRows: true,
    primaryKey: ['id'],
    foreignKeys: [],
    nested: [{ column: 'leaderTarget', entity: 'LeaderTarget', hasManyRows: false }],
  },
  {
    entity: 'LeaderTarget',
    scheduleKey: null,
    hasManyRows: false,
    primaryKey: [],
    foreignKeys: [
      { fromColumn: 'taskGroupId', child: 'TaskGroup', toColumn: 'id' },
      { fromColumn: 'taskUid', child: 'Task', toColumn: 'uid' },
      { fromColumn: 'highlightBoxId', child: 'HighlightBox', toColumn: 'id' },
    ],
    nested: [],
  },
]

// Spec: T-058
export const COLUMN_DEFAULTS: {
  readonly ScheduleData: {
    readonly importedTopTaskOutlineLevel: NonNullable<ScheduleData['importedTopTaskOutlineLevel']>
    readonly mspdiImportCount: NonNullable<ScheduleData['mspdiImportCount']>
  }
  readonly Project: {
    readonly weekStartDay: NonNullable<Project['weekStartDay']>
  }
  readonly Calendar: {
    readonly isBaseCalendar: NonNullable<Calendar['isBaseCalendar']>
  }
  readonly WeekDay: {
    readonly dayWorking: NonNullable<WeekDay['dayWorking']>
  }
  readonly Exception: {
    readonly dayWorking: NonNullable<Exception['dayWorking']>
  }
  readonly Task: {
    readonly milestone: NonNullable<Task['milestone']>
  }
  readonly Resource: {
    readonly isCostResource: NonNullable<Resource['isCostResource']>
  }
  readonly TaskGroup: {
    readonly showMode: NonNullable<TaskGroup['showMode']>
  }
  readonly BaselineTask: {
    readonly milestone: NonNullable<BaselineTask['milestone']>
  }
  readonly Paint: {
    readonly opacityPercent: NonNullable<Paint['opacityPercent']>
  }
  readonly Stroke: {
    readonly opacityPercent: NonNullable<Stroke['opacityPercent']>
  }
  readonly HighlightBoxStyle: {
    readonly cornerRadiusPx: NonNullable<HighlightBoxStyle['cornerRadiusPx']>
  }
} = {
  ScheduleData: { importedTopTaskOutlineLevel: 1, mspdiImportCount: 0 },
  Project: { weekStartDay: 1 },
  Calendar: { isBaseCalendar: false },
  WeekDay: { dayWorking: false },
  Exception: { dayWorking: false },
  Task: { milestone: false },
  Resource: { isCostResource: false },
  TaskGroup: { showMode: 'automatic' },
  BaselineTask: { milestone: false },
  Paint: { opacityPercent: 100 },
  Stroke: { opacityPercent: 100 },
  HighlightBoxStyle: { cornerRadiusPx: 0 },
}

// Spec: T-209, FR-054
export const DEFAULT_CALENDAR_VALUES: {
  /** S-106, as `WeekDay.dayType` (1 = Sunday) */
  readonly 'S-106': readonly number[]
  /** S-107, as `WeekDay.dayType` (1 = Sunday) */
  readonly 'S-107': readonly number[]
  /** S-108, as `Project.weekStartDay` (0 = Sunday) */
  readonly 'S-108': number
  /** S-128, the number the row states */
  readonly 'S-128': number
  /** S-482, the time of day the row states (HH:MM:SS) */
  readonly 'S-482': string
  /** S-483, the time of day the row states (HH:MM:SS) */
  readonly 'S-483': string
  /** S-580, the working time spans the row states (HH:MM:SS) */
  readonly 'S-580': ReadonlyArray<readonly [string, string]>
} = {
  'S-106': [2, 3, 4, 5, 6],
  'S-107': [],
  'S-108': 1,
  'S-128': 480,
  'S-482': '08:00:00',
  'S-483': '17:00:00',
  'S-580': [['08:00:00', '12:00:00'], ['13:00:00', '17:00:00']],
}

// Spec: IMPS-2153, P-2
export const TASK_NOTES_MAX_LENGTH = 65535
// </generated>
