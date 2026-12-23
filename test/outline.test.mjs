// Tests the outline's logic with made-up messages. Run: node test/outline.test.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const source = path => readFileSync(new URL(path, root), 'utf8')

// DSH loads client.js through window.__ModuleLoader__, and the helpers stay
// private to it. Add one property to the returned object to reach them.
const helpers = ['dictionaries', 'collect', 'present', 'describe', 'expansion', 'isExpanded', 'toggleRow',
  'bulkState', 'arrange', 'readingIndex', 'needsExpansion', 'landingTop']
const client = source('client.js')
const marker = /return \{\s+inject: \[/
assert.match(client, marker, 'client.js must return { inject: [...] }')
let loaded
new Function('window', client.replace(marker, `return { helpers: { ${helpers.join(', ')} }, inject: [`))(
  { __ModuleLoader__: { load: module => { loaded = module } } })
const plugin = loaded.factory(name => {
  assert.equal(name, 'react')
  return { memo: component => component }
})
const { dictionaries, collect, present, describe, expansion, isExpanded, toggleRow, bulkState, arrange,
  readingIndex, needsExpansion, landingTop } = plugin.helpers
const t = key => dictionaries.en[key]
const read = text => ({ full: text, line: text })

const text = value => ({ type: 'text', text: value })
const image = attachmentId => ({ type: 'image', attachment: attachmentId && { attachmentId } })
const file = name => ({ type: 'file', attachment: name && { attachmentId: name, name } })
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
  const [row] = collect(...chat({ a: node(1, [image('x'), image(null), file('plan.docx'), file(null)]) }))
  assert.deepEqual(row.images, [{ attachmentId: 'x' }, null])
  assert.deepEqual(row.files, ['plan.docx', ''])
  const label = '[Image × 2] plan.docx · [File]'
  assert.deepEqual(describe(row, t, read), { full: label, line: label, attached: '' })
})

test('names attached files below the text they came with', () => {
  const [row] = collect(...chat({ a: node(1, [text('compare these'), file('a.csv'), file('b.csv')]) }))
  assert.deepEqual(describe(row, t, read), { full: 'compare these', line: 'compare these', attached: 'a.csv · b.csv' })
})

// Stands in for DSH's own text rules: each entry is a piece of the message and what DSH found there.
const rules = pieces => ({ text: whole, facts }) => {
  assert.deepEqual(facts, {})
  let start = 0
  const nodes = pieces.map(([raw, id = 'text', data = {}]) => ({ id, data, start, end: start += raw.length }))
  assert.equal(pieces.map(([raw]) => raw).join(''), whole)
  return nodes
}
const shown = pieces => present(pieces.map(([raw]) => raw).join(''), rules(pieces))

test('masks secrets and names references the way the chat does', () => {
  assert.equal(shown([['key '], ['sk-0123456789', 'secret', { masked: 'sk-**********' }], [' ok']]).full, 'key sk-********** ok')
  assert.equal(shown([['like '], ['@[Timer](dsh-session:s-1)', 'session', { label: 'Timer' }]]).line, 'like @Timer')
  assert.equal(shown([['@src/a.js', 'file', { path: 'src/a.js', label: 'a.js' }], [' is slow']]).line, '@src/a.js is slow')
})

test('puts the user\'s own words on the line when a reply is quoted', () => {
  const quote = ['> the reply\n> goes on', 'quote', { text: 'the reply\ngoes on' }]
  assert.deepEqual(shown([quote, ['\n\n'], ['why?']]), { full: '> the reply\n> goes on\n\nwhy?', line: 'why?' })
  assert.deepEqual(shown([quote]), { full: quote[0], line: quote[0] })
})

test('falls back to the plain message when a text rule fails', () => {
  assert.deepEqual(present('hello', () => { throw new Error('rule failed') }), { full: 'hello', line: 'hello' })
})

test('reuses the previous list until one of the user\'s messages changes', () => {
  const nodes = { a: node(1, [text('one'), image('x')]) }
  const before = collect(...chat(nodes))
  const withReply = { ...nodes, reply: node(2, [text('answer')], { kind: 'assistant' }) }
  assert.equal(collect(...chat(withReply), before), before)
  assert.notEqual(collect(...chat({ a: node(1, [text('edited'), image('x')]) }), before), before)
  assert.notEqual(collect(...chat({ a: node(1, [text('one'), image('y')]) }), before), before)
  assert.notEqual(collect(...chat({ a: node(1, [text('one'), image('x'), file('new.txt')]) }), before), before)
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
    .map((time, i) => ({ key: `k${i}`, number: i + 1, time, text: 'x', images: [], files: [] }))
  const now = at(21, 12)
  const newest = arrange(rows, false, now, t, 'en-US', read)
  assert.deepEqual(newest.map(row => row.number), [4, 3, 2, 1])
  assert.deepEqual(newest.map(row => row.heading), ['Today', '', 'Yesterday', 'Dec 18, 2026'])
  assert.equal(newest[0].clock, '09:05')
  assert.deepEqual(arrange(rows, true, now, t, 'en-US', read).map(row => row.number), [1, 2, 3, 4])
  assert.ok(arrange(rows.slice(2), false, now, t, 'en-US', read).every(row => row.heading === ''))
})

test('highlights the last message above the reading line', () => {
  const tops = [0, 100, 900]
  const at = (line, atBottom = false) => readingIndex(tops.length, i => tops[i], line, atBottom)
  assert.deepEqual([at(-5), at(100), at(899), at(900)], [0, 1, 1, 2])
  assert.equal(at(0, true), 2)
  assert.equal(readingIndex(0, () => 0, 0, false), -1)
})

test('offers expansion only when one line leaves something out', () => {
  assert.equal(needsExpansion(read('short'), 80, 100), false)
  assert.equal(needsExpansion(read('long'), 180, 100), true)
  assert.equal(needsExpansion(read('two\nlines'), 80, 100), true)
  assert.equal(needsExpansion(read('i'.repeat(5000)), 80, 100), true)
  assert.equal(needsExpansion({ full: '> quoted\n\nwhy?', line: 'why?' }, 80, 100), true)
  const [row] = collect(...chat({ a: node(1, [text('ends with a blank line\n')]) }))
  assert.equal(needsExpansion(describe(row, t, read), 80, 100), false)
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
    uiConversation: { userText: {} },
    slots: { inject: (name, run) => run(), register: ({ name }) => slots.push(name) },
  })
  assert.deepEqual(slots, ['conversation.session.header.utilities', 'sidebar.right.pane.tab', 'sidebar.right.pane.tab.title'])
})

test('uses one plugin name and complete translations everywhere', () => {
  const manifest = JSON.parse(source('package.json'))
  assert.equal(loaded.id, manifest.name)
  const patch = source(manifest.dsh.bundle.patch)
  assert.match(patch, new RegExp(`id: ${manifest.name}\\s`))
  assert.match(patch, new RegExp(`name: '${manifest.name}'`))
  assert.deepEqual(Object.keys(dictionaries.zh).sort(), Object.keys(dictionaries.en).sort())
  for (const path of ['index.js', 'client.js', 'icon.svg', 'locale/zh.json', 'locale/en.json', 'LICENSE']) {
    assert.ok(existsSync(new URL(path, root)), `${path} is missing`)
  }
})
