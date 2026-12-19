import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as flush} from 'node:timers/promises';
import {liveController} from '../focus/live.ts';
import {preview} from '../focus/state.ts';

function setup(t) {
  const calls = [], opened = [], closed = [];
  const ui = liveController(() => {}, async name => {
    const id = opened.push(name);
    return {
      ask(text, delta) {
        const result = Promise.withResolvers();
        calls.push({name, text, delta, id, ...result});
        return result.promise;
      },
      async close() { closed.push(id); }
    };
  });
  t.after(() => ui.close());
  async function enter(text) {
    if (text) ui.change('insert', text);
    ui.change('enter');
    await flush();
  }
  return {ui, calls, opened, closed, enter};
}

test('live routing starts empty, streams once per recipient and isolates background chats', async t => {
  const {ui, calls, opened, enter} = setup(t);
  await enter('private\n/both not a command');
  await enter('/codex1');
  assert.deepEqual(opened, []);
  await enter('/both first\n中文');
  assert.deepEqual(calls.map(c => c.text), ['first\n中文','first\n中文']);
  calls[0].delta('left');
  calls[1].delta('right');
  assert.ok(ui.snapshot.sessions[0].logs[0].endsWith('left'));
  await enter('another note');
  await enter('/new');
  await enter('/codex new');
  assert.deepEqual(opened, ['claude','codex','codex']);
  calls[0].resolve('left');
  calls[1].resolve('right');
  calls[2].resolve('new answer');
  await flush();
  assert.deepEqual(ui.snapshot.sessions[1].latest, ['', 'new answer']);
  await enter('/chats');
  ui.change('scroll','-1');
  await enter();
  assert.deepEqual(ui.snapshot.sessions[0].latest, ['left','right']);
  await enter('/claude follow-up');
  assert.equal(calls[3].id, calls[0].id);
  assert.equal(calls[3].text, 'follow-up');
});

test('live discussion sends exactly the approved previews once and never notes', async t => {
  const {ui, calls, enter} = setup(t);
  await enter('/both first');
  calls[0].resolve('left');
  calls[1].resolve('right');
  await enter('private');
  await enter('/discussion');
  ui.change('cancel');
  assert.equal(calls.length, 2);
  await enter('/discussion');
  const pages = preview(ui.snapshot.sessions[0], 200);
  await enter();
  for (const i of [0,1]) {
    assert.equal(calls[i+2].text, pages[i].map(l => l.text).join('\n'));
    assert.ok(calls[i+2].text.endsWith(i ? 'left' : 'right'));
    assert.ok(!calls[i+2].text.includes('private'));
    calls[i+2].resolve('review');
  }
  await flush();
  assert.equal(calls.length,4);
});

test('busy sends are held, failures never retry and private diagnostics stay hidden', async t => {
  const {ui, calls, enter, closed} = setup(t);
  await enter('/claude hello');
  await enter('/both next');
  assert.equal(calls.length,1);
  calls[0].reject(Error('quota sensitive diagnostic'));
  await flush();
  const s = ui.snapshot.sessions[0];
  assert.match(s.logs[0], /quota/);
  assert.doesNotMatch(s.logs[0], /sensitive/);
  assert.equal(s.draft.text,'/both next');
  assert.equal(s.pending[0],'');
  assert.equal(calls.length,1);
  await ui.close();
  assert.deepEqual(closed,[1]);
});

test('exit while login is pending prevents a late paid request', async () => {
  const ready = Promise.withResolvers();
  let sends = 0, closes = 0;
  const ui = liveController(() => {}, () => ready.promise);
  ui.change('insert','/claude wait');
  ui.change('enter');
  const finished = ui.close();
  ready.resolve({ask() { sends++; }, close() { closes++; }});
  await finished;
  assert.equal(sends,0);
  assert.equal(closes,1);
});

test('custom discussion can be revised and sends the approved prompt with raw Markdown', async t => {
  const {ui,calls,enter} = setup(t);
  await enter('/both first');
  calls[0].resolve('## Left');
  calls[1].resolve('**Right**');
  await enter('private');
  const draft = '/discussion 找出相關的問題';
  await enter(draft);
  ui.change('cancel');
  assert.equal(ui.snapshot.sessions[0].draft.text,draft);
  assert.equal(calls.length,2);
  await enter('，列出三個。');
  const approved = preview(ui.snapshot.sessions[0],200).map(page=>page.map(l=>l.text).join('\n'));
  await enter();
  assert.equal(calls.length,4);
  assert.deepEqual(calls.slice(2).map(c=>c.text),approved);
  assert.ok(approved.every(text=>text.startsWith('找出相關的問題，列出三個。') && !text.includes('private')));
  assert.ok(approved[0].endsWith('**Right**'));
  assert.ok(approved[1].endsWith('## Left'));
  assert.equal(ui.snapshot.sessions[0].draft.text,'');
  assert.ok(ui.snapshot.sessions[0].logs.every(log=>log.includes('找出相關的問題，列出三個。')));
});

test('withheld Claude reply clears streamed fragments and cannot be shared', async t => {
  const {ui, calls, enter} = setup(t);
  await enter('/both question');
  calls[0].delta('fragment');
  calls[0].reject(Error('Claude reminder in reply'));
  calls[1].resolve('healthy');
  await flush();
  const s = ui.snapshot.sessions[0];
  assert.doesNotMatch(s.logs[0],/fragment/);
  assert.match(s.logs[0],/Reply withheld/);
  assert.deepEqual(s.latest,['','healthy']);
  await enter('/discussion');
  assert.equal(ui.snapshot.review,null);
  assert.equal(calls.length,2);
});
