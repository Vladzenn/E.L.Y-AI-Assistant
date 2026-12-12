import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalize, parts, checkedLine } from '../src/filter.ts'
test('Filter code, URLs, paths and commands', () => {
  const raw =
    '**Ready** to test.\n```ts\nconst privateValue = 4;\n```\nRun `npm start` now.\n[Report](https://example.com) C:\\Build\\app.exe /tmp/log ./src/a.ts https://example.org\ngit status'
  assert.equal(normalize(raw), 'Ready to test. Run now. Report')
  assert.equal(normalize('~~~\ncode\n~~~'), '')
  assert.equal(normalize('What would you like to do?'), 'What would you like to do?')
})
test('Speak the assistant name as Ellie and preserve punctuation', () => {
  assert.equal(normalize('Hello, I’m E.L.Y. I’m ready.'), 'Hello, I’m Ellie. I’m ready.')
  assert.equal(normalize('**E.L.Y**’s voice, E. L. Y and ELY!'), 'Ellie’s voice, Ellie and Ellie!')
  assert.equal(normalize('ELY turned on E.L.Y.exe safely.'), 'Ellie turned on safely.')
  assert.equal(normalize('Elysium, freely, E.L.Yrics'), 'Elysium, freely, E.L.Yrics')
})
test('Synthesis chunks keep full sentences', () => {
  const text = 'This is a complete sentence. '.repeat(64)
  assert.equal(parts(text).join(''), text)
  assert.ok(parts(text).every((x) => x.trim().endsWith('.')))
})

test('Local dialogue rejects invented outcomes and preserves measurements', () => {
  const input = '12 tests ran. 2 failed.'
  for (const line of [
    '12 tests ran. 1 failed.',
    '12 tests ran. 2 passed.',
    '12 tests ran. 2 failed. I will retry.',
    '12 tests ran. 2 failed. Try again?',
  ])
    assert.equal(checkedLine(input, line), input)
  const edited = 'Case update. 12 tests ran. 2 failed.'
  assert.equal(checkedLine(input, edited), edited)
})
