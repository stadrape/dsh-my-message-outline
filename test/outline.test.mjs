// Tests the outline's logic with made-up messages. Run: node test/outline.test.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')

// DSH loads client.js through window.__ModuleLoader__, and the helpers stay
// private to it. Add one property to the returned object to reach them.
const helpers = ['dictionaries', 'collect', 'rowText', 'expansion', 'isExpanded', 'toggleRow',
  'bulkState', 'arrange', 'readingIndex', 'needsExpansion', 'landingTop']
const source = read('client.js')
const marker = /return \{\s+inject: \[/
assert.match(source, marker, 'client.js must return { inject: [...] }')
let loaded
new Function('window', source.replace(marker, `return { helpers: { ${helpers.join(', ')} }, inject: [`))(
  { __ModuleLoader__: { load: module => { loaded = module } } })
const plugin = loaded.factory(name => {
  assert.equal(name, 'react')
  return {}
})
const { dictionaries, collect, rowText, expansion, isExpanded, toggleRow, bulkState, arrange,
  readingIndex, needsExpansion, landingTop } = plugin.helpers
const t = key => dictionaries.en[key]

const text = value => ({ type: 'text', text: value })
const image = attachmentId => ({ type: 'image', attachment: attachmentId && { attachmentId } })
const node = (seq, content, { kind = 'user', source = 'user', messageId = `m${seq}` } = {}) =>
  ({ kind, data: { seq, time: seq * 1000, messageId, source: { kind: source }, content } })
const chat = nodes => [Object.keys(nodes), new Map(Object.entries(nodes))]

test('lists only messages the user sent, including ones sent mid-turn', () => {
  const rows = collect(...chat({
    late: node(30, [text('third')], { kind: 'steering' }),
    first: node(10, [text('first')]),
    reply: node(11, [text('answer')], { kind: 'assistant' }),
    injected: node(12, [text('system reminder')], { source: 'system' }),
    unsaved: node(13, [text('draft')], { messageId: null }),
    blank: node(14, [text('  \n')]),
    second: node(20, [text('first')]),
  }))
  assert.deepEqual(rows.map(row => [row.number, row.key, row.text]),
    [[1, 'first', 'first'], [2, 'second', 'first'], [3, 'late', 'third']])
})

test('keeps messages that contain only images or files', () => {
  const [row] = collect(...chat({ a: node(1, [image('x'), image(null), { type: 'file' }]) }))
  assert.deepEqual(row.images, [{ attachmentId: 'x' }, null])
  assert.equal(row.files, 1)
  assert.equal(rowText(row, t), '[Image × 2] [File]')
})

test('reuses the previous list until one of the user\'s messages changes', () => {
  const nodes = { a: node(1, [text('one'), image('x')]) }
  const before = collect(...chat(nodes))
  const withReply = { ...nodes, reply: node(2, [text('answer')], { kind: 'assistant' }) }
  assert.equal(collect(...chat(withReply), before), before)
  assert.notEqual(collect(...chat({ a: node(1, [text('edited'), image('x')]) }), before), before)
  assert.notEqual(collect(...chat({ a: node(1, [text('one'), image('y')]) }), before), before)
})

test('expands single rows on top of the expand-all setting', () => {
  const start = expansion(false)
  const one = toggleRow(start, 'a')
  assert.deepEqual(['a', 'b'].map(key => isExpanded(one, key)), [true, false])
  assert.equal(isExpanded(start, 'a'), false)
  assert.equal(isExpanded(toggleRow(one, 'a'), 'a'), false)
  assert.deepEqual(['a', 'b'].map(key => isExpanded(toggleRow(expansion(true), 'a'), key)), [false, true])
})

test('names the current state and offers the opposite action', () => {
  assert.deepEqual(bulkState(0, 3, false), { label: 'collapsed', action: 'expandAll', next: true })
  assert.deepEqual(bulkState(1, 3, false), { label: 'mixed', action: 'expandAll', next: true })
  assert.deepEqual(bulkState(3, 3, false), { label: 'expanded', action: 'collapseAll', next: false })
})

test('orders messages and groups them by day', () => {
  const at = (day, hour) => new Date(2026, 11, day, hour, 5).getTime()
  const rows = [at(18, 9), at(20, 23), at(21, 8), at(21, 9)]
    .map((time, i) => ({ key: `k${i}`, number: i + 1, time, text: 'x', images: [], files: 0 }))
  const now = at(21, 12)
  const newest = arrange(rows, false, now, t, 'en-US')
  assert.deepEqual(newest.map(row => row.number), [4, 3, 2, 1])
  assert.deepEqual(newest.map(row => row.heading), ['Today', '', 'Yesterday', 'Dec 18, 2026'])
  assert.equal(newest[0].clock, '09:05')
  assert.deepEqual(arrange(rows, true, now, t, 'en-US').map(row => row.number), [1, 2, 3, 4])
  assert.ok(arrange(rows.slice(2), false, now, t, 'en-US').every(row => row.heading === ''))
})

test('highlights the last message above the reading line', () => {
  const tops = [0, 100, 900]
  const at = (line, atBottom = false) => readingIndex(tops.length, i => tops[i], line, atBottom)
  assert.deepEqual([at(-5), at(100), at(899), at(900)], [0, 1, 1, 2])
  assert.equal(at(0, true), 2)
  assert.equal(readingIndex(0, () => 0, 0, false), -1)
})

test('offers expansion only for text that does not fit on one line', () => {
  assert.equal(needsExpansion('short', 80, 100), false)
  assert.equal(needsExpansion('long', 180, 100), true)
  assert.equal(needsExpansion('two\nlines', 80, 100), true)
})

test('scrolls a message to just below the top edge', () => {
  assert.equal(landingTop(500, 300, 100), 678)
  assert.equal(landingTop(0, 100, 100), 0)
})

test('registers the header button, the panel and its title', () => {
  const slots = []
  plugin.apply({
    effect: run => run(),
    locale: { register() {}, bind: () => t },
    sidebarRight: { mounted: { getSnapshot: () => null, subscribe() {} } },
    sidebarRightTabs: { register: tab => assert.equal(tab.title(), 'Chat outline') },
    slots: { inject: (name, run) => run(), register: ({ name }) => slots.push(name) },
  })
  assert.deepEqual(slots, ['conversation.session.header.utilities', 'sidebar.right.pane.tab', 'sidebar.right.pane.tab.title'])
})

test('uses one plugin name and complete translations everywhere', () => {
  const manifest = JSON.parse(read('package.json'))
  assert.equal(loaded.id, manifest.name)
  const patch = read(manifest.dsh.bundle.patch)
  assert.match(patch, new RegExp(`id: ${manifest.name}\\s`))
  assert.match(patch, new RegExp(`name: '${manifest.name}'`))
  assert.deepEqual(Object.keys(dictionaries.zh).sort(), Object.keys(dictionaries.en).sort())
  for (const path of ['index.js', 'client.js', 'icon.svg', 'locale/zh.json', 'locale/en.json', 'LICENSE']) {
    assert.ok(existsSync(new URL(path, root)), `${path} is missing`)
  }
})
