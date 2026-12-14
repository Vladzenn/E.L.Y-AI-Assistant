import test from 'node:test'
import assert from 'node:assert/strict'
import {additions,englishLook} from '../src/messengerLogic.ts'
const rows = [{key:'a',text:'old'},{key:'b',text:''},{key:'c',text:'new'}]
test('Messenger skips history and unfamiliar threads',()=>{
  assert.deepEqual(additions([],rows),[])
  assert.deepEqual(additions(['other'],rows),[])
  assert.deepEqual(additions(['a','b','c'],rows),[])
})
test('Messenger only appends identified incoming text',()=>{
  assert.deepEqual(additions(['a'],rows),['new'])
  assert.deepEqual(additions(['x','a','b'],rows),['new'])
  assert.deepEqual(additions(['b','c'],rows),[])
})
test('Messenger selects English voice without modifying the character',()=>{
  const preset={renderer:'Chibi',engine:'Voicevox',englishEngine:'Kokoro',englishVoice:'bf_emma'}
  const result=englishLook(preset)
  assert.equal(result.engine,'Kokoro')
  assert.equal(result.kokoro,'bf_emma')
  assert.equal(result.bodyType,'Chibi')
  assert.equal(preset.renderer,'Chibi')
  assert.equal(preset.engine,'Voicevox')
})