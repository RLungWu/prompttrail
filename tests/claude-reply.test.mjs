import test from 'node:test'
import assert from 'node:assert/strict'
import {claudeReply} from '../cli/claude-reply.mjs'
import {discussionStatus, liveWorkspace} from '../focus/state.ts'

const reminder = '<system-reminder>synthetic task notice</system-reminder>'
const delta = text => ({type:'stream_event', event:{type:'content_block_delta',delta:{type:'text_delta',text}}})
const assistant = text => ({type:'assistant',message:{role:'assistant',content:[
  {type:'thinking',thinking:'hidden'}, {type:'text',text}
]}})

test('top-level assistant text survives a contaminated final result', () => {
  const output = []
  const reply = claudeReply(s => output.push(s))
  reply.accept(delta('研究方向'))
  reply.accept(assistant('研究方向'))
  reply.accept({...assistant('nested'),parent_tool_use_id:'tool'})
  reply.accept({type:'system',subtype:'init',text:reminder})
  assert.equal(reply.finish('fragment '+reminder),'研究方向')
  assert.equal(output.join(''),'研究方向')
})

test('reminders split at every boundary are withheld and cannot become a reply', () => {
  for (let i=1;i<reminder.length;i++) {
    let out=''
    const reply=claudeReply(s=>out+=s)
    reply.accept(delta(reminder.slice(0,i)))
    reply.accept(delta(reminder.slice(i)))
    reply.accept(assistant(reminder))
    assert.equal(out,'')
    assert.throws(()=>reply.finish(reminder),/reminder/)
  }
})

test('ordinary comparisons and source code survive chunking and result fallback', () => {
  let out=''
  const reply=claudeReply(s=>out+=s)
  for (const s of ['a <',' b, <s','pan>text</','span>']) reply.accept(delta(s))
  assert.equal(out,'a < b, <span>text</span>')
  assert.equal(reply.finish(''),out)
  assert.equal(claudeReply(()=>{}).finish('final only'),'final only')
})

test('legacy contaminated Claude replies cannot enter review', () => {
  const s=liveWorkspace().sessions[0]
  assert.match(discussionStatus({...s,latest:[reminder,'ok']}),/unavailable/)
})
