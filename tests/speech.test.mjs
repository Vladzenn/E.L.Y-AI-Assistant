import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalize, parts } from '../src/filter.ts'
test('Filter code, URLs, paths and commands', () => {
  const raw =
    '**Ready** to test.\n```ts\nconst privateValue = 4;\n```\nRun `npm start` now.\n[Report](https://example.com) C:\\Build\\app.exe /tmp/log ./src/a.ts https://example.org\ngit status'
  assert.equal(normalize(raw), 'Ready to test. Run now. Report')
  assert.equal(normalize('~~~\ncode\n~~~'), '')
  assert.equal(normalize('What would you like to do?'), 'What would you like to do?')
})
test('Synthesis chunks keep full sentences', () => {
  const text = 'This is a complete sentence. '.repeat(64)
  assert.equal(parts(text).join(''), text)
  assert.ok(parts(text).every((x) => x.trim().endsWith('.')))
})
