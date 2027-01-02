// File: fake-element: FakeElement: a host element without a browser, enough for IF-1's surface (DomSvgSurface) to put its picture on.

interface FakeStyle {
  [name: string]: unknown
  cssText: string
  setProperty(name: string, value: string): void
  getPropertyValue(name: string): string
}

const camel = (name: string): string => name.replace(/-([a-z])/g, (_all, letter: string) => letter.toUpperCase())

/** @purity non-pure */
function fakeStyle(): FakeStyle {
  const values = new Map<string, string>()
  const style = {
    setProperty: (name: string, value: string) => {
      values.set(camel(name.trim()), value.trim())
    },
    getPropertyValue: (name: string) => values.get(camel(name.trim())) ?? '',
  } as FakeStyle
  Object.defineProperty(style, 'cssText', {
    get: () => [...values].map(([name, value]) => `${name}:${value}`).join(';'),
    set: (text: string) => {
      values.clear()
      for (const part of text.split(';')) {
        const at = part.indexOf(':')
        if (at > 0) values.set(camel(part.slice(0, at).trim()), part.slice(at + 1).trim())
      }
    },
  })
  return new Proxy(style, {
    get: (target, name) => (typeof name === 'string' && !(name in target) ? (values.get(name) ?? '') : Reflect.get(target, name)),
    set: (target, name, value) => {
      if (typeof name === 'string' && !(name in target)) values.set(name, String(value))
      else Reflect.set(target, name, value)
      return true
    },
  })
}

export class FakeElement {
  readonly tagName: string
  readonly attributes = new Map<string, string>()
  readonly style = fakeStyle()
  children: FakeElement[] = []
  parent: FakeElement | null = null
  private inner = ''

  constructor(tagName: string) {
    this.tagName = tagName
  }

  get ownerDocument(): { createElement(tag: string): FakeElement; createElementNS(ns: string, tag: string): FakeElement } {
    return { createElement: (tag) => new FakeElement(tag), createElementNS: (_ns, tag) => new FakeElement(tag) }
  }

  get lastElementChild(): FakeElement | null {
    return this.children[this.children.length - 1] ?? null
  }

  get firstElementChild(): FakeElement | null {
    return this.children[0] ?? null
  }

  get nextElementSibling(): FakeElement | null {
    if (this.parent === null) return null
    return this.parent.children[this.parent.children.indexOf(this) + 1] ?? null
  }

  get childElementCount(): number {
    return this.children.length
  }

  get innerHTML(): string {
    return this.children.length === 0 ? this.inner : this.children.map((one) => one.outerHTML).join('')
  }

  set innerHTML(html: string) {
    for (const child of this.children) child.parent = null
    this.children = []
    this.inner = ''
    for (const piece of FakeElement.split(html)) this.adopt(FakeElement.parsed(piece), this.children.length)
  }

  get outerHTML(): string {
    const attrs = [...this.attributes].map(([name, value]) => ` ${name}="${value}"`).join('')
    return `<${this.tagName}${attrs}>${this.innerHTML}</${this.tagName}>`
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value)
    if (name === 'style') this.style.cssText = value
  }

  getAttribute(name: string): string | null {
    if (name === 'style' && this.style.cssText !== '') return this.style.cssText
    return this.attributes.get(name) ?? null
  }

  getAttributeNames(): string[] {
    return [...this.attributes.keys()]
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name)
  }

  insertBefore(node: FakeElement, before: FakeElement | null): FakeElement {
    node.remove()
    this.adopt(node, before === null ? this.children.length : this.children.indexOf(before))
    return node
  }

  removeAttribute(name: string): void {
    this.attributes.delete(name)
  }

  append(...nodes: FakeElement[]): void {
    for (const node of nodes) this.adopt(node, this.children.length)
  }

  appendChild(node: FakeElement): FakeElement {
    this.adopt(node, this.children.length)
    return node
  }

  prepend(...nodes: FakeElement[]): void {
    nodes.forEach((node, at) => this.adopt(node, at))
  }

  removeChild(node: FakeElement): FakeElement {
    node.remove()
    return node
  }

  remove(): void {
    if (this.parent === null) return
    this.parent.children = this.parent.children.filter((one) => one !== this)
    this.parent = null
  }

  insertAdjacentHTML(position: string, html: string): void {
    const made = FakeElement.split(html).map((piece) => FakeElement.parsed(piece))
    if (position === 'beforeend') this.append(...made)
    else if (position === 'afterbegin') this.prepend(...made)
    else if (this.parent !== null) {
      const at = this.parent.children.indexOf(this) + (position === 'afterend' ? 1 : 0)
      made.forEach((node, offset) => this.parent?.adopt(node, at + offset))
    }
  }

  private adopt(node: FakeElement, at: number): void {
    node.remove()
    node.parent = this
    this.children.splice(at, 0, node)
  }

  private static split(html: string): readonly string[] {
    const trimmed = html.trim()
    if (trimmed === '') return []
    const pieces: string[] = []
    let rest = trimmed
    while (rest.length > 0) {
      const open = /^<([A-Za-z][A-Za-z0-9:-]*)/.exec(rest)
      if (open === null) break
      const name = open[1] as string
      const close = `</${name}>`
      let depth = 0
      let end = -1
      const tags = new RegExp(`<(/?)${name}\\b[^>]*?(/?)>`, 'g')
      for (let found = tags.exec(rest); found !== null; found = tags.exec(rest)) {
        if (found[1] === '/') depth -= 1
        else if (found[2] !== '/') depth += 1
        if (depth === 0) {
          end = found.index + found[0].length
          break
        }
      }
      if (end < 0) end = rest.indexOf(close) < 0 ? rest.length : rest.indexOf(close) + close.length
      pieces.push(rest.slice(0, end))
      rest = rest.slice(end).trim()
    }
    return pieces
  }

  private static parsed(piece: string): FakeElement {
    const open = /^<([A-Za-z][A-Za-z0-9:-]*)([^>]*?)\/?>/.exec(piece)
    if (open === null) throw new Error('the fake host was handed something that is not an element')
    const node = new FakeElement(open[1] as string)
    for (const attr of (open[2] as string).matchAll(/([A-Za-z_:][-A-Za-z0-9_:.]*)="([^"]*)"/g)) {
      node.setAttribute(attr[1] as string, attr[2] as string)
    }
    const name = open[1] as string
    const bodyStart = open[0].length
    const bodyEnd = piece.lastIndexOf(`</${name}>`)
    node.inner = bodyEnd > bodyStart ? piece.slice(bodyStart, bodyEnd) : ''
    return node
  }
}
