import test from 'node:test'
import assert from 'node:assert/strict'
import { renderDialogue } from '../src/dialogue.ts'
import { quotaError, resetTime } from '../src/usage.ts'
test('Structured dialogue preserves full explanations, code, links and user questions', async () => {
  const source = [
    '## Style',
    'I found the uneven collar in the screenshot.',
    '',
    '- **Hair** Use a shared shape under the bangs.',
    '- **Collar** Keep the neck inside the shirt.',
    'Should I apply this?',
    '~~~',
    'const x=42',
    '~~~',
    '[Docs](https://example.org)',
  ].join('\n')
  const out = await renderDialogue(
    source,
    async (line) => 'Case update. ' + line,
    () => {},
  )
  assert.equal(out.edits, 3)
  assert.equal(out.text.replaceAll('Case update. ', ''), source)
})
test('Reject an unrelated catchphrase, retry, and preserve facts', async () => {
  let attempts = 0
  const line = 'I ran 12 tests and 2 failed.'
  const out = await renderDialogue(
    line,
    async () => (++attempts === 1 ? 'I have standards.' : 'Hmph. ' + line),
    () => {},
  )
  assert.equal(out.text, 'Hmph. ' + line)
})
test('Wait for every exhausted usage window, excluding unrelated failures', () => {
  assert.equal(
    resetTime({
      primary: { usedPercent: 100, resetsAt: 5 },
      secondary: { usedPercent: 100, resetsAt: 9 },
    }),
    9000,
  )
  assert.equal(resetTime({ primary: { usedPercent: 100 } }), null)
  assert.equal(resetTime(null), null)
  assert.equal(resetTime({ secondary: { usedPercent: 54 } }), 0)
  assert.equal(quotaError({ codexErrorInfo: 'usageLimitExceeded' }), true)
  assert.equal(quotaError({ codexErrorInfo: 'contextWindowExceeded' }), false)
  assert.equal(quotaError({ message: 'Network error' }), false)
})

test('A question cannot disable the rest of a passage or authorize a new action', async () => {
  const out = await renderDialogue(
    'I found the uneven neckline. Should I fix it?',
    async (text) => 'Look, ' + text,
    () => {},
  )
  assert.equal(out.text, 'Look, I found the uneven neckline. Should I fix it?')
  const original = 'The build passed. I have not published the update.'
  const edited = await renderDialogue(
    original,
    async (text) => text + ' Let me do that tomorrow.',
    () => {},
  )
  assert.equal(edited.text, original)
})

import { checkedLine } from '../src/filter.ts'
test('Keep commitments but allow rhetorical flourishes', () => {
  const source = "I'll check the personality prompts and leave the code as it is."
  assert.equal(
    checkedLine(source, "I'll check the personality prompts. The code is fine, I suppose."),
    source,
  )
  const tone = "Hmph. I'll check the personality prompts and leave the code untouched."
  assert.equal(checkedLine(source, tone), tone)
  const fact = 'The layout is too narrow on smaller screens.'
  assert.equal(checkedLine(fact, 'My deduction? ' + fact), 'My deduction? ' + fact)
  const ex = 'I found the bug. I will try a fix.'
  const result =
    "Hmph. Found that pesky bug already! I'll try a fix, so don't go worrying about it."
  assert.equal(checkedLine(ex, result), result)
})

import { subtitles } from '../src/filter.ts'
import { category } from '../src/events.ts'
test('Keep review events in Work and distinguish bland local paraphrases from character lines', () => {
  assert.equal(
    category({ type: 'warning', text: 'Automatic approval review approved (risk: medium)' }),
    null,
  )
  assert.equal(category({ type: 'warning', text: 'Storage full' }), 'Warnings')
  const source =
    "Your screenshot shows two separate problems. I'll keep the right side verbatim and shorten the pauses in Kokoro playback."
  const unsafe = "Hmph, I'll keep those updates and test the left panel. That's just the start."
  assert.equal(checkedLine(source, unsafe), source)
})

import { workDirection, copiedPassage } from '../src/tone.ts'
import { pronounce, japaneseSpeech } from '../src/filter.ts'
test('Three acting prompts and no pasted catchphrase or keyword-only matches', () => {
  const source =
    'I’ll use the same profile fields in Character Studio and Chat, so changing your name in either place updates both. The nose controls will sit beside the live preview. I’ll keep existing renderer selections and use Monochrome Anime for new profiles.'
  const steer =
    'I’d try a speech-only pronunciation fix before switching models. I’ll check Kokoro’s phoneme support and pronunciation references, then test “hmph” locally while keeping the written dialogue unchanged.'
  const levels = [1, 2, 3]
  assert.equal(
    new Set(levels.map((level) => workDirection('Direct', 'Tsundere', 'Vlad', 65, level))).size,
    3,
  )
  assert.equal(copiedPassage(source, source + ' Fine, fine.'), true)
  assert.equal(
    checkedLine('Both names will update.', 'Both names should update.'),
    'Both names will update.',
  )
  const bland = steer.replace('I’d try', 'I’ll try')
  assert.equal(copiedPassage(steer, bland), false)
  assert.equal(
    pronounce('Hmph! hmmph, “HMPH” and hmpf. Humphrey SMTP.'),
    'humph! humph, “humph” and humph. Humphrey SMTP.',
  )
})

test('Audio cues group at most two short sentences without altering the screen text', () => {
  assert.deepEqual(subtitles('Hmph! That worked. Here is the next sentence in the reply. Next.'), [
    'Hmph! That worked.',
    'Here is the next sentence in the reply.',
    'Next.',
  ])
})

test('Reject a rewrite that loses the subject of an update', () => {
  const original = 'The dashboard is ready. I’ll check the smaller layout next.'
  assert.equal(checkedLine(original, 'I’m all set. Next up, the smaller layout.'), original)
})

test('Japanese name uses two short morae in speech only', () => {
  assert.equal(
    japaneseSpeech('E.L.Yです。Ely、Ellie、エリー！ likely, Kelly, エリート'),
    'エリです。エリ、エリ、エリ！ likely, Kelly, エリート',
  )
})

import { cue } from '../src/sounds.ts'
test('Quiet transitions and independent completion', () => {
  assert.equal(cue('Off', 'Completed', 18, false), false)
  assert.equal(cue('Completion', 'Thinking', 18, false), false)
  assert.equal(cue('All', 'Thinking', 18, false, 0), true)
  assert.equal(cue('All', 'Executing', 18, false, 600), false)
  assert.equal(cue('All', 'Completed', 18, false, 700), true)
  assert.equal(cue('All', 'Executing', 18, false, 9000), true)
  assert.equal(cue('All', 'Completed', 18, true), false)
})
test('Flat Tsundere progress can be inflected without changing the work', async () => {
  const line = 'I’ll check the Japanese voice controls and run 12 tests.'
  const outputs = new Set()
  for (let level = 1; level <= 3; level++) {
    const out = await renderDialogue(
      line,
      async (s) => s,
      () => {},
      { key: 'Direct', level, seed: 1 },
    )
    assert.ok(out.adapted)
    assert.ok(out.text.endsWith('check the Japanese voice controls and run 12 tests.'))
    outputs.add(out.text)
  }
  assert.equal(outputs.size, 3)
})

test('Protect code, preserve technical names and still personalize neighboring sentences',async()=>{
 const source="I’ll check the HUD. Keep `config.ts` unchanged."
 const calls=[]
 const reply=await renderDialogue(source,async line=>{calls.push(line);return 'I’ll check the view.'},()=>{},{key:'Direct',seed:0,level:3})
 assert.equal(calls.length,2)
 assert.ok(calls.every(line=>!line.includes('config.ts')))
 assert.match(reply.text,/HUD/)
 assert.match(reply.text,/Keep `config.ts` unchanged/)
 assert.notEqual(reply.text,source)
})

test('Work and Chat request varied conversational fillers without sample lines',async()=>{
 const {workDirection,exaggerationPrompt}=await import('../src/tone.ts')
 for(const prompt of [workDirection('Direct','Tsundere Ace','Anon',75,3),exaggerationPrompt('Direct',2)]){
 assert.match(prompt,/filler words/i)
 assert.doesNotMatch(prompt,/\bhmm|\bokay|for example/i)
 }
})

test('Arcade sounds can overlap speech and separate independent task phases',()=>{
 assert.ok(cue('Arcade','Thinking',50,false,0))
 assert.ok(cue('Arcade','Executing',50,false,50))
 assert.equal(cue('Arcade','Executing',50,false,200),false)
 assert.ok(cue('Arcade','Editing',50,false,210))
 assert.equal(cue('Arcade','Image',50,true,215),false)
 assert.equal(cue('Arcade','Select',0,false,220),false)
})
