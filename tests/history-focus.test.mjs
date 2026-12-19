import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, statSync, rmSync, writeFileSync, mkdirSync, symlinkSync} from 'node:fs';
import {setImmediate as flush} from 'node:timers/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {historyStore} from '../focus/history.ts';
import {liveController} from '../focus/live.ts';
import {start, pane, timeline, step} from '../focus/state.ts';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(),'pt-history-'));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  return root;
}

async function enter(ui, text) {
  if (text) ui.change('insert',text);
  ui.change('enter');
  await flush();
}

test('restart, read without clients, then resume each provider by its own ID and directory', async t => {
  const root = fixture(t);
  const ids = {claude:randomUUID(),codex:randomUUID()};
  const opens = [], prompts = [];
  const open = async (name,_,record) => {
    opens.push({name,id:record.id,cwd:record.cwd});
    record.identify(ids[name]);
    return {
      async ask(text) { prompts.push(text); return name+' reply'; },
      async close() {}
    };
  };
  const first = liveController(()=>{},open,historyStore(root));
  await enter(first,'/both question');
  await enter(first,'私人筆記\nsecond line');
  first.change('insert','draft');
  await first.close();
  const s = first.snapshot.sessions[0];
  const folder = join(root,'sessions',s.folder);
  const file = join(folder,'session.json');
  assert.equal(statSync(folder).mode & 0o777,0o700);
  assert.equal(statSync(file).mode & 0o777,0o600);
  assert.ok(!readFileSync(file,'utf8').includes('draft'));
  const second = liveController(()=>{},open,historyStore(root));
  await enter(second,'/chats');
  second.change('scroll','1');
  await enter(second);
  assert.equal(second.snapshot.index,1);
  const restored = second.snapshot.sessions[1];
  assert.deepEqual(timeline(restored,42),timeline(s,42));
  assert.deepEqual(restored.notes,['私人筆記\nsecond line']);
  assert.equal(opens.length,2);
  await enter(second,'/codex follow');
  assert.equal(opens.length,3);
  await enter(second,'/claude continue');
  assert.deepEqual(opens.slice(2),[1,0].map(i => ({...opens[i],id:ids[opens[i].name]})));
  assert.deepEqual(prompts,['question','question','follow','continue']);
  assert.notEqual(opens[0].cwd,opens[1].cwd);
  await second.close();
});

test('partial answers reopen as interrupted, never retried or shared', async t => {
  const root = fixture(t);
  const ui = liveController(()=>{},async () => ({
    ask(_,emit) { emit('partial'); return new Promise(()=>{}); }, async close() {}
  }),historyStore(root));
  await enter(ui,'/codex hello');
  await ui.close();
  const [s] = historyStore(root).read().saved;
  assert.match(s.logs[1],/partial\n\[Interrupted/);
  assert.deepEqual(s.pending,['','']);
  assert.deepEqual(s.latest,['','']);
});

test('unsafe or corrupt folders are skipped and stale writers cannot overwrite newer notes', t => {
  const root = fixture(t);
  const store = historyStore(root);
  const s = store.save({...start,notes:['first']});
  store.save({...s,notes:['newer']});
  assert.throws(()=>store.save(s));
  const bad = join(root,'sessions',randomUUID());
  mkdirSync(bad,{mode:0o700});
  writeFileSync(join(bad,'session.json'),'{',{mode:0o600});
  symlinkSync(bad,join(root,'sessions',randomUUID()));
  const {skipped,saved} = store.read();
  assert.equal(skipped,2);
  assert.deepEqual(saved[0].notes,['newer']);
});

test('Codex wheel preserves left anchor, and wrapped rows share a turn color index', () => {
  let s = step(start,'wheel','1,9',30,6);
  assert.equal(s.active,1);
  assert.equal(s.anchors[0],0);
  const before = s.anchors[1];
  s = step(s,'wheel','1,-3',30,6);
  assert.ok(s.anchors[1] < before);
  s = step(step(s,'insert','/codex another question'),'enter');
  const split = step(s,'focus');
  assert.equal(split.active,1);
  const rows = pane(split,1,12);
  assert.equal(rows[0].turn,0);
  assert.equal(rows.at(-1).turn,1);
  assert.equal(rows.at(-2).turn,1);
  assert.equal(timeline(s,12).at(-1).turn,1);
});

test('failed save preserves the draft and prevents a paid send', async t => {
  let calls = 0;
  const store = historyStore(fixture(t));
  store.save = () => { throw Error('storage failed'); };
  const ui = liveController(()=>{},async () => { calls++; },store);
  await enter(ui,'/both test');
  assert.equal(calls,0);
  assert.match(ui.snapshot.warning,/Save failed/);
  assert.equal(ui.snapshot.sessions[0].draft.text,'/both test');
  await ui.close();
});
