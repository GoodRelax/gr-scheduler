// Draws the sample pictures of CR-985 from dist/index.html: the product's Search Window with its rows rewritten by this script.
// Usage: [CHROMIUM=<browser path>] node shoot-search-columns.cjs <absolute path of dist/index.html> <output folder>
const { chromium } = require('playwright')
const [, , page_, out] = process.argv
const WORDS = {
  ja: { 'DG-1': '信用できない・要修正', suspicion: '疑義', omission: '記載漏れ', 'DG-2': 'ボトルネック', 'DG-3': 'ボトルネック経路', 'DG-4': '遅れ', settled: '遅延確定',
    'PS-1': '未着手', 'PS-5': '進行中', 'PS-4': '中断・再開予定あり', 'PS-2': '完了', diagnosis: '診断結果', task: 'タスク', milestone: 'マイルストーン',
    names: ['結合試験', '設計レビュー', 'API 設計', '画面設計', '開発フェーズ', 'データ移行', '操作手引きの作成', '要件定義', '受け入れ試験', 'リリース'], who: ['佐藤', '鈴木'],
    titles: ['今', '直した後: 遅延診断を出している間', '直した後: 遅延診断を出していない間'] },
  en: { 'DG-1': 'Unreliable, fix needed', suspicion: 'Suspicion', omission: 'Omission', 'DG-2': 'Bottleneck', 'DG-3': 'Bottleneck path', 'DG-4': 'Delayed', settled: 'Confirmed delay',
    'PS-1': 'Not started', 'PS-5': 'In progress', 'PS-4': 'Suspended, resume date set', 'PS-2': 'Finished', diagnosis: 'Diagnosis', task: 'Task', milestone: 'Milestone',
    names: ['Integration test', 'Design review', 'API design', 'Screen design', 'Development phase', 'Data migration', 'User guide', 'Requirements', 'Acceptance test', 'Release'], who: ['Sato', 'Suzuki'],
    titles: ['Now', 'After: while Delay Diagnosis is shown', 'After: while Delay Diagnosis is not shown'] },
}
// diagnosis while shown, diagnosis while not shown, progress status, percent, mark the product draws today
const ROWS = [
  ['DG-2', 'DG-4', 'PS-5', 125, 'DG-2'], ['DG-1', null, 'PS-2', 100, 'DG-1'], ['suspicion', null, 'PS-5', 40, 'PS-5'], ['omission', null, 'PS-1', 0, 'PS-1'],
  ['DG-3', 'DG-4', 'PS-5', 110, 'DG-3'], ['DG-4', 'DG-4', 'PS-4', 60, 'DG-4'], ['DG-4', 'DG-4', 'PS-1', 0, 'DG-4'], ['settled', null, 'PS-2', 140, 'PS-2'],
  [null, null, 'PS-1', 0, 'PS-1'], [null, null, 'PS-1', 0, 'PS-1'],
]
const FIGURE = { 'DG-1': 'DG-1', 'DG-2': 'DG-2', 'DG-3': 'DG-3', 'DG-4': 'PM-4', 'PS-1': 'PM-1a', 'PS-5': 'PM-1', 'PS-4': 'PM-3', 'PS-2': 'PM-2' }
const OWN = {
  suspicion: '<svg viewBox="0 0 1 1" width="1em" height="1em"><path d="M0.72 0.42 A0.3 0.3 0 1 1 0.12 0.42 A0.3 0.3 0 1 1 0.72 0.42 Z M0.64 0.64 L0.92 0.92" fill="none" stroke="currentColor" stroke-width="0.1"/></svg>',
  omission: '<svg viewBox="0 0 1 1" width="1em" height="1em"><path d="M0.5 0.12 H0.12 V0.92 H0.78 V0.64 M0.8 0.07 L0.95 0.22 L0.54 0.63 L0.35 0.67 L0.39 0.48 Z" fill="none" stroke="currentColor" stroke-width="0.1"/></svg>',
  settled: '<svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="11.3" fill="var(--gr-mark-S-326)"/><g fill="var(--gr-mark-S-327)"><circle cx="8" cy="9.6" r="1.7"/><circle cx="16" cy="9.6" r="1.7"/></g><path d="M7.6 18.2 Q11 13.9 14.2 16.6" fill="none" stroke="var(--gr-mark-S-327)" stroke-width="2" stroke-linecap="round"/><path d="M18 11.8 C20 15 21.6 16.6 21.6 18.8 A3.6 3.6 0 0 1 14.4 18.8 C14.4 16.6 16 15 18 11.8 Z" fill="#1f6fe0" stroke="var(--gr-panel)" stroke-width="1.3"/></svg>',
}
const WIDTHS = { ja: [107, 98], en: [116, 134] }

async function shot(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 800 }, deviceScaleFactor: 2, locale: lang === 'ja' ? 'ja-JP' : 'en-US' })
  await page.goto(`file://${page_}`)
  await page.waitForTimeout(1500)
  for (const entry of ['IC-107', 'IC-117']) {
    const button = await page.evaluateHandle((id) => [...document.querySelectorAll('button')].find((one) => [...one.attributes].some((a) => a.value === id)), entry)
    await button.asElement().click()
    await page.waitForTimeout(700)
  }
  await page.evaluate(async ({ words, rows, figure, own, widths }) => {
    const panel = document.querySelector('[data-role="Search Window"]')
    const scroller = [...panel.querySelectorAll('*')].find((one) => one.scrollHeight > one.clientHeight + 100 && getComputedStyle(one).overflowY !== 'visible')
    const glyphs = {}
    for (let y = 0; y < 16000; y += 250) {
      scroller.scrollTop = y
      await new Promise((done) => setTimeout(done, 25))
      for (const svg of panel.querySelectorAll('tbody svg')) glyphs[svg.querySelector('[data-figure]')?.dataset.figure.replace('glyph-', '')] ??= svg.outerHTML
    }
    scroller.scrollTop = 0
    await new Promise((done) => setTimeout(done, 100))
    const heads = [...panel.querySelectorAll('thead th')].slice(0, 6)
    const source = [...panel.querySelectorAll('tbody tr')].filter((one) => one.hasAttribute('data-row-at')).slice(0, 2)
    const cellOf = (at) => (source.flatMap((one) => [...one.children])[at] ?? source[0].children[1]).cloneNode(true)
    const glyph = (key) => (key === null ? '' : `<span style="display:inline-block;width:1em;height:1em;vertical-align:-0.125em;margin-right:0.25em;">${own[key] ?? glyphs[figure[key]]}</span>${words[key]}`)
    const sheet = document.createElement('div')
    sheet.id = 'sheet'
    sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;padding:12px;background:var(--gr-panel);color:var(--gr-ink);font:9px "Yu Gothic UI","Noto Sans CJK JP",IPAexGothic,IPAGothic,sans-serif;'
    const draw = (title, mode) => {
      const isNow = mode === 'now'
      const table = document.createElement('table')
      table.style.cssText = 'border-collapse:collapse;table-layout:fixed;'
      const head = document.createElement('tr')
      const put = (th, width) => {
        const one = th.cloneNode(true)
        one.style.position = 'static'
        one.style.width = one.style.minWidth = one.style.maxWidth = `${width}px`
        one.style.boxSizing = 'border-box'
        one.style.border = '1px solid var(--gr-rule)'
        head.append(one)
        return one
      }
      const own_ = heads.map((one) => one.getBoundingClientRect().width)
      put(heads[0], own_[0])
      if (!isNow) {
        const added = put(heads[1], widths[0])
        const text = document.createTreeWalker(added, NodeFilter.SHOW_TEXT).nextNode()
        text.textContent = words.diagnosis
      }
      put(heads[1], isNow ? own_[1] : widths[1])
      for (const at of [2, 3, 4, 5]) put(heads[at], own_[at])
      table.append(head)
      rows.forEach(([on, off, status, percent, mark], at) => {
        const line = document.createElement('tr')
        line.style.height = '15px'
        const add = (html, like) => {
          const td = cellOf(like)
          td.innerHTML = html
          td.style.position = 'static'
          line.append(td)
        }
        line.append(cellOf(0))
        if (isNow) add(glyph(mark), 1)
        else {
          add(glyph(mode === 'on' ? on : off), 1)
          add(glyph(status), 1)
        }
        add(`${percent}%`, 2)
        add(at === rows.length - 1 ? words.milestone : words.task, 3)
        add(words.names[at], 4)
        add(words.who[at % 2], 2)
        table.append(line)
      })
      const label = document.createElement('div')
      label.textContent = title
      label.style.cssText = 'font-size:12px;font-weight:bold;margin:6px 0 4px;'
      sheet.append(label, table)
    }
    draw(words.titles[0], 'now')
    draw(words.titles[1], 'on')
    draw(words.titles[2], 'off')
    panel.parentElement.append(sheet) // the theme colors are set on the product's root, not on body
  }, { words: WORDS[lang], rows: ROWS, figure: FIGURE, own: OWN, widths: WIDTHS[lang] })
  await page.locator('#sheet').screenshot({ path: `${out}/CR-985-columns-${lang}.png` })
  await page.close()
}

async function main() {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
  await Promise.all([shot(browser, 'ja'), shot(browser, 'en')])
  await browser.close()
}
main()
