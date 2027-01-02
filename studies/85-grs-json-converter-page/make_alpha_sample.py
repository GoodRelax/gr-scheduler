# -*- coding: utf-8 -*-
"""Write alpha-sample.json: a small alpha GRS JSON document to try the sample page with.

    python studies/85-grs-json-converter-page/make_alpha_sample.py

The shape follows alphaEmptyDocument() of tests/unit/grs-json-converter/alpha-to-beta.test.ts,
with three tasks in one task group and one dependency.
"""

import io
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'alpha-sample.json')
GROUP = '11111111-1111-4111-8111-111111111111'


def task(uid, name, start, finish, deps=()):
    return {
        'uid': uid, 'parentTaskUid': None, 'wbsOrder': uid, 'name': name, 'start': start, 'finish': finish,
        'milestone': False, 'deadline': None, 'notes': None, 'calendarUid': None, 'actualStart': None,
        'stop': None, 'actualFinish': None, 'resume': None, 'resumeValid': None, 'percentComplete': 0,
        'fadeInDays': None, 'fadeOutDays': None,
        'dependencies': [{'predecessorUid': p, 'linkType': 1, 'linkLag': None, 'lagFormat': None, 'carry': {},
                          'carryElements': []} for p in deps],
        'carry': {}, 'carryElements': [],
    }


def visual(uid):
    return {'taskUid': uid, 'shapeKind': None, 'milestoneGlyph': None, 'fillColor': None,
            'strokeColor': None, 'strokeWidthPx': None}


def document():
    week = [{'ordinal': o, 'dayType': o + 1, 'dayWorking': 1 <= o <= 5, 'workingTimes': [], 'carry': {},
             'carryElements': []} for o in range(7)]
    tasks = [
        task(1, 'Plan the work', '2026-12-01T08:00:00', '2026-12-02T17:00:00'),
        task(2, 'Build it', '2026-12-03T08:00:00', '2026-12-08T17:00:00', deps=[1]),
        task(3, 'Check it', '2026-12-09T08:00:00', '2026-12-10T17:00:00', deps=[2]),
    ]
    return {
        '$schema': 'https://goodrelax.github.io/gr-scheduler/spec/_source/grs-document.schema.json',
        'schemaVersion': '2026-10-19T00:35:37Z',
        'schedule': {
            'project': {
                'id': None, 'name': 'Converter sample', 'title': None, 'subject': None, 'category': None,
                'company': None, 'manager': None, 'author': None, 'creationDate': None, 'revision': None,
                'startDate': None, 'statusDate': None, 'minutesPerDay': None, 'minutesPerWeek': None,
                'daysPerMonth': None, 'weekStartDay': 1, 'calendarUid': 1, 'defaultStartTime': None,
                'defaultFinishTime': None, 'themeHue': 214, 'parentTaskProgressToleranceDays': 1,
                'uidHighWaterMark': 3, 'importSequence': 0, 'outlineBase': 1, 'carry': {}, 'carryElements': [],
                'sourceFormat': 'grs', 'scheduleDataTimeZone': 'UTC+00:00',
            },
            'calendars': [{'uid': 1, 'name': 'Standard', 'isBaseCalendar': True, 'baseCalendarUid': None,
                           'ordinal': 0, 'carry': {}, 'carryElements': [], 'weekDays': week, 'exceptions': []}],
            'tasks': tasks, 'resources': [], 'assignments': [],
            'taskGroups': [{'id': GROUP, 'parentId': None, 'name': 'Sample group', 'derivedFromTaskUid': None,
                            'order': 0, 'treeState': 'auto', 'editPermission': None, 'color': None,
                            'minHeightPx': None}],
            'taskGroupMembers': [{'taskUid': t['uid'], 'taskGroupId': GROUP} for t in tasks],
            'taskVisuals': [visual(t['uid']) for t in tasks],
            'commentBoxes': [], 'highlightBoxes': [], 'taskOrigins': [], 'baselineTasks': [],
        },
        'documentSettings': {
            'displayScale': 100, 'displayTimeZones': [], 'fitSpanFinish': None, 'fitSpanStart': None,
            'fontSizeStep': 'M', 'isActualVisible': True, 'isAssigneeVisible': False, 'isBaselineVisible': False,
            'isDateGridLinesVisible': False, 'isDependencyVisible': True, 'isFitSpanFixed': False,
            'isGroupGridLinesVisible': True, 'isPercentCompleteVisible': False, 'isPlanDatesVisible': False,
            'isPlanVisible': True, 'isProgressLineVisible': False, 'isProgressMarkerVisible': True,
            'isTaskGroupPanelWidthFixed': False, 'isThemeMonochrome': False, 'isTimeOfDayVisible': False,
            'levelZeroTreeState': 'auto', 'pinnedTaskGroupIds': [], 'rulerFontSizePx': 21, 'rulerHeightPx': 69,
            'scrollDate': None, 'scrollDateFraction': 0, 'scrollTaskGroupFraction': 0, 'scrollTaskGroupId': None,
            'stackDirection': 'up',
            'tableViews': {
                'delayDiagnosticsReport': {'columnFilters': [], 'isScheduleFilterApplied': False,
                                           'shownTaskUids': [], 'sort': None},
                'resourceList': {'columnFilters': [], 'isScheduleFilterApplied': False, 'isUnassignedShown': False,
                                 'shownResourceUids': [], 'sort': None},
                'searchPanel': {'columnFilters': [], 'isScheduleFilterApplied': False, 'shownTaskUids': [],
                                'sort': None},
            },
            'taskGroupPanelWidthPx': 300, 'viewTimeZone': None, 'zoomX': 1, 'zoomY': 1,
        },
        'documentStamp': {'scheduleUpdatedAt': '2026-08-20T00:00:00Z', 'lastEditedBy': 'template',
                          'settingsUpdatedAt': '2026-08-20T00:00:00Z', 'fileSavedAt': None},
        'changeLog': [],
    }


if __name__ == '__main__':
    with io.open(OUT, 'w', encoding='utf-8', newline='\n') as out:
        out.write(json.dumps(document(), indent=2) + '\n')
    print('wrote studies/85-grs-json-converter-page/alpha-sample.json')
