import {openSession, type Session} from '../cli/session.mjs';
import {historyStore, title} from './history.ts';
import {clean} from './layout.ts';
import {liveWorkspace, navigate} from './state.ts';

type Desk = ReturnType<typeof liveWorkspace>;

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (/history/i.test(message)) return 'Cannot save history';
  if (/session ID|thread ID|resume/i.test(message)) return 'Cannot resume this conversation';
  if (/login|authentication/i.test(message)) return 'Check subscription login';
  if (/quota|rate limit/i.test(message)) return 'Check quota or rate limits';
  if (message === 'timeout') return 'Request timed out';
  return 'CLI unavailable or turn failed';
}

// Dispatch outside React state updaters. Re-rendering must never repeat a paid turn.
export function liveController(render: (desk: Desk) => void, open = openSession, store?: ReturnType<typeof historyStore>) {
  let desk = liveWorkspace();
  let closed = false;
  const shutdown = new AbortController();
  const clients = new Map<string, Promise<Session>>();

  if (store) {
    try {
      const {saved, skipped} = store.read();
      desk.sessions.push(...saved);
      desk.topics.push(...saved.map(title));
      if (skipped) desk.warning = 'Skipped unreadable chats';
    } catch { desk.warning = 'Cannot read history'; }
  }

  function save(chat: number) {
    if (!store) return true;
    try {
      const saved = store.save(desk.sessions[chat]!);
      const sessions = desk.sessions.slice(), topics = desk.topics.slice();
      sessions[chat] = saved;
      topics[chat] = title(saved);
      desk = {...desk, sessions, topics, warning:desk.warning.startsWith('Save failed') ? '' : desk.warning};
      return true;
    } catch {
      desk = {...desk, warning:'Save failed · check history'};
      return false;
    }
  }

  async function send(chat: number, side: number, prompt: string) {
    const key = chat + ':' + side;
    const prefix = desk.sessions[chat]!.logs[side]!;
    let buffer = '';
    function update(text: string, done: boolean, failed = false) {
      if (closed) return;
      const sessions = desk.sessions.slice();
      const s = sessions[chat]!;
      const logs = s.logs.slice(), pending = s.pending.slice(), latest = s.latest.slice();
      logs[side] = prefix + text;
      if (done) {
        pending[side] = '';
        latest[side] = failed ? '' : text;
      }
      sessions[chat] = {...s, logs, pending, latest};
      desk = {...desk, sessions};
      if (done) save(chat);
      render(desk);
    }
    try {
      if (!clients.has(key)) {
        const s = desk.sessions[chat]!;
        const id = s.ids[side]!;
        if (store && !id && s.entries.filter(e => 'starts' in e && e.starts[side]! >= 0).length > 1)
          throw Error('Missing session ID');
        const history = store && {
          cwd: store.cwd(s.folder,side), id,
          identify(next: string) {
            if (closed) return;
            const sessions = desk.sessions.slice();
            const current = sessions[chat]!;
            if (current.ids[side] === next) return;
            if (current.ids[side] || !next) throw Error('Unexpected session ID');
            const ids = current.ids.slice();
            ids[side] = next;
            sessions[chat] = {...current,ids};
            desk = {...desk,sessions};
            if (!save(chat)) throw Error('History unavailable');
          }
        };
        clients.set(key, open(side ? 'codex' : 'claude', shutdown.signal, history));
      }
      const client = await clients.get(key)!;
      if (closed) return;
      const answer = await client.ask(prompt, delta => {
        buffer += clean(delta);
        update(buffer, false);
      });
      update(clean(answer), true);
    } catch (error) {
      if (error instanceof Error && error.message === 'Claude reminder in reply') {
        update('[Claude returned a system reminder. Reply withheld. Use /new to start fresh.]', true, true);
        return;
      }
      update(buffer + '\n[' + failure(error) + '. No retry. Use /new for a fresh chat.]', true, true);
    }
  }

  return {
    get snapshot() { return desk; },
    change(action: string, value = '', w = 40, h = 10) {
      if (closed || desk.exiting) return;
      const before = desk;
      desk = navigate(before,action,value,w,h);
      const index = before.index;
      if (desk.sessions[index]!.entries !== before.sessions[index]!.entries && !save(index)) {
        desk = {...before, warning:desk.warning};
        render(desk);
        return;
      }
      render(desk);
      if (action !== 'enter' || desk.index !== before.index || desk.exiting) return;
      const chat = desk.index;
      const previous = before.sessions[chat]!;
      desk.sessions[chat]!.pending.forEach((text,side) => {
        if (text && !previous.pending[side]) void send(chat,side,text);
      });
    },
    async close() {
      if (closed) return;
      desk.sessions.forEach((s,i) => { if (s.pending.some(Boolean)) save(i); });
      closed = true;
      shutdown.abort();
      await Promise.allSettled([...clients.values()].map(async client => (await client).close()));
    }
  };
}
