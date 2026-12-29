import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localFileUrl, windowsPath } from '../src/fileLinks.ts'

test('Markdown file URLs resolve to usable Windows paths', () => {
  for (const link of [
    'R:/My%20Project/report.html',
    '/R:/My%20Project/report.html#results',
    'R:%5CMy%20Project%5Creport.html',
    'file:///R:/My%20Project/report.html',
    'sandbox:/R:/My%20Project/report.html',
    './exports/../report.html?preview=1',
  ]) {
    assert.equal(windowsPath(localFileUrl(link, 'R:\\My Project')), 'R:\\My Project\\report.html')
  }
  assert.equal(windowsPath(localFileUrl('a%23b%2520.pdf', 'R:\\')), 'R:\\a#b%20.pdf')
})

test('non-local targets cannot become local files', () => {
  for (const link of [
    'javascript:alert(1)', 'file://host/share/file', '//host/file', '%5C%5Chost%5Cfile',
    'R:/a.txt:stream', 'C:/%00bad', '#section', 'bad%ZZ',
  ]) assert.equal(localFileUrl(link, 'R:\\Project'), undefined)
  assert.equal(localFileUrl('report.html', ''), undefined)
})
