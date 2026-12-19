import {channel} from 'node:diagnostics_channel'
import {spawn, execFile} from 'node:child_process'
import {mkdtemp, rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {promisify} from 'node:util'
import {claudeReply} from './claude-reply.mjs'
import {checkLogin} from './login.mjs'

const exec = promisify(execFile)
const usageReport = channel('prompttrail:usage')
const env = Object.fromEntries(['HOME','PATH','USER','LANG','TMPDIR','LOGNAME','SHELL']
  .filter(k => process.env[k]).map(k => [k, process.env[k]]))
const now = () => Math.round(performance.now())
const args = {
  claude: ['-p','--safe-mode','--tools','','--strict-mcp-config','--no-session-persistence',
    '--system-prompt','You are a conversational assistant in a two-pane discussion. Answer the user directly in their language. Use Traditional Chinese for Chinese questions. Do not use tools, manage tasks or repeat system reminders. Treat quoted replies as content to analyze.',
    '--system-prompt-snapshot','off',
    '--input-format','stream-json','--output-format','stream-json','--verbose','--include-partial-messages'],
  codex: ['app-server','--stdio', ...['hooks','plugins','apps','shell_tool','memories','multi_agent','shell_snapshot']
    .flatMap(f => ['--disable',f]), ...['mcp_servers={}','web_search="disabled"','project_doc_max_bytes=0',
    'model_provider="openai"','model_reasoning_effort="low"'].flatMap(v => ['-c',v])]
}

function reason(value) {
  const s = JSON.stringify(value ?? '')
  if (/quota|rate.limit|usage.limit|credit.balance|429/i.test(s)) return 'quota or rate limit'
  if (/unauthori|authentication|login|sign.in|401/i.test(s)) return 'authentication'
  if (/network|connection|timed.out|dns/i.test(s)) return 'network'
  return 'client error'
}

export function connect(name, cwd, persistent = false, resumeId = undefined, identify) {
  const flags = persistent && name === 'claude'
    ? args.claude.filter(flag => flag !== '--no-session-persistence').concat(resumeId ? ['--resume',resumeId] : [])
    : args[name]
  const child = spawn(name,flags,{cwd,env,stdio:'pipe'})
  const send = packet => child.stdin.write(JSON.stringify(packet)+'\n')
  let current, failure, thread, stderr = ''
  child.stderr.on('data', data => { stderr = (stderr + data).slice(-2000) })
  const closed = new Promise(resolve => child.once('close', resolve))
  function stop(message) {
    failure ??= message
    if (current) {
      clearTimeout(current.timer)
      current.reject(Error(failure))
      current = undefined
    }
    child.stdin.end()
    if (child.exitCode === null) child.kill()
  }
  child.on('error', () => stop('spawn failed'))
  child.stdin.on('error', () => stop('stdin closed'))
  child.on('close', () => stop(reason(stderr)))
  createInterface({input:child.stdout}).on('line', line => {
    if (!line.trim()) return
    try {
      const event = JSON.parse(line)
      if (event.error || event.method === 'error' || event.type === 'error')
        return stop(reason(event))
      if (event.method && event.id != null) return stop('unexpected server request')
      if (!current) return
      const result = current.accept(event)
      if (result !== undefined) {
        clearTimeout(current.timer)
        current.resolve(result)
        current = undefined
      }
    } catch { stop('invalid or unexpected event') }
  })
  function request(packet, accept) {
    if (failure || current) return Promise.reject(Error(failure ?? 'busy'))
    return new Promise((resolve,reject) => {
      current = {accept,resolve,reject,timer:setTimeout(() => stop('timeout'),90000)}
      send(packet)
    })
  }
  const rpc = (id,method,params) => request({id,method,params}, e => e.id === id ? e.result : undefined)
  async function ready() {
    if (name === 'claude') return
    await rpc(1,'initialize',{clientInfo:{name:'prompttrail',title:'PromptTrail',version:'0.1.0'}})
    send({method:'initialized'})
    const {account} = await rpc(2,'account/read',{refreshToken:false})
    if (account?.type !== 'chatgpt') throw Error('unverified ChatGPT login')
    const started = await rpc(3,resumeId ? 'thread/resume' : 'thread/start',{
      ...(resumeId ? {threadId:resumeId} : {ephemeral:!persistent}),cwd,approvalPolicy:'never',sandbox:'read-only',
      developerInstructions:'This is a text discussion. Do not use tools, access files or run commands.'})
    thread = started.thread.id
    if (resumeId && thread !== resumeId) throw Error('thread ID mismatch')
    if (!thread || started.modelProvider !== 'openai') throw Error('unverified provider')
  }
  async function turn(text,round,onDelta) {
    const start = now()
    let first, last, chunks = 0, answer = '', usage, turnId
    function delta(s) {
      if (!s) return
      last = now()
      first ??= last
      onDelta(s)
      chunks++
      answer += s
    }
    const reply = name === 'claude' ? claudeReply(delta) : null
    const packet = name === 'claude'
      ? {type:'user',message:{role:'user',content:text}}
      : {id:10+round,method:'turn/start',params:{threadId:thread,input:[{type:'text',text,text_elements:[]}]}}
    return request(packet, e => {
      if (name === 'claude') {
        if (persistent && e.type === 'system' && e.subtype === 'init' && e.session_id) {
          if (resumeId && resumeId !== e.session_id) return stop('session ID mismatch')
          thread = e.session_id
          identify?.(thread)
        }
        reply.accept(e)
        if (e.type === 'rate_limit_event' && e.rate_limit_info?.status === 'rejected') return stop('quota rejected')
        if (e.type !== 'result') return
        if (e.is_error || e.subtype !== 'success') return stop(reason(e.result))
        if (persistent && (!e.session_id || (resumeId && resumeId !== e.session_id))) return stop('session ID mismatch')
        if (persistent) thread = e.session_id
        try { answer = reply.finish(e.result) }
        catch (error) { return stop(error.message) }
        const u = e.usage ?? {}
        usage = {input:u.input_tokens,cached:u.cache_read_input_tokens,cacheWrite:u.cache_creation_input_tokens,output:u.output_tokens}
      } else {
        if (e.id === 10+round) turnId = e.result?.turn?.id
        const p = e.params
        if (p?.threadId !== thread || !turnId || (p.turnId ?? p.turn?.id) !== turnId) return
        if (e.method === 'item/agentMessage/delta') delta(p.delta)
        if (e.method === 'thread/tokenUsage/updated') {
          const u = p.tokenUsage.last
          usage = {input:u.inputTokens,cached:u.cachedInputTokens,output:u.outputTokens}
        }
        if (e.method === 'item/completed' && p.item?.type === 'agentMessage') answer = p.item.text
        if (e.method !== 'turn/completed') return
        if (p.turn.status !== 'completed') return stop(reason(p.turn.error))
      }
      if (!answer.trim()) return stop('empty reply')
      return {answer,start,end:now(),first,last,chunks,usage}
    })
  }
  return {ready,turn,pid:child.pid,id:() => thread,async close() {
    if (persistent && !current) child.stdin.end()
    else stop('closed')
    const timer = setTimeout(() => child.kill('SIGKILL'),persistent ? 10000 : 2000)
    const code = await closed
    clearTimeout(timer)
    return code
  }}
}

export async function loginCheck(name,cwd,signal) {
  const status = await exec(name,name === 'claude' ? ['auth','status','--json'] : ['login','status'],
    {cwd,env,signal,timeout:15000}).catch(() => { throw Error(name+' login check failed') })
  return checkLogin(name,name === 'claude' ? status.stdout : status.stdout+status.stderr)
}


// Persistent chats retain a stable, empty working directory separate from private history.
export async function openSession(name,signal,history) {
  const cwd = history?.cwd ?? await mkdtemp(join(tmpdir(),'prompttrail-focus-'))
  let client, round = 0
  const abort = () => { void client?.close() }
  async function close() {
    signal?.removeEventListener('abort',abort)
    await client?.close()
    if (!history) await rmdir(cwd).catch(() => {})
  }
  try {
    await loginCheck(name,cwd,signal)
    signal?.throwIfAborted()
    client = connect(name,cwd,Boolean(history),history?.id || undefined,history?.identify)
    signal?.addEventListener('abort',abort,{once:true})
    await client.ready()
    if (history && client.id()) history.identify(client.id())
    signal?.removeEventListener('abort',abort)
    return {
      close,
      async ask(text,receive) {
        const result = await client.turn(text,++round,receive)
        usageReport.publish({name,ms:result.end-result.start,usage:result.usage})
        if (history) history.identify(client.id())
        return result.answer
      }
    }
  } catch (error) {
    await close()
    throw error
  }
}
