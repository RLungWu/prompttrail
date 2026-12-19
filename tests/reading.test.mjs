import test from 'node:test';
import assert from 'node:assert/strict';
import width from 'string-width';
import {markdown} from '../focus/markdown.ts';
import {menuItems, navigate, workspace, pane, timeline} from '../focus/state.ts';

test('menu filters, cycles, completes without sending and dismisses without losing text', () => {
  let desk = navigate(workspace,'insert','/');
  assert.equal(menuItems(desk).length,10);
  desk = navigate(desk,'scroll','-1');
  assert.equal(menuItems(desk)[desk.menu].name,'/exit');
  desk = navigate(desk,'insert','c');
  assert.deepEqual(menuItems(desk).map(c => c.name),['/claude','/codex','/chats']);
  desk = navigate(desk,'scroll','1');
  desk = navigate(desk,'focus');
  assert.equal(desk.sessions[0].draft.text,'/codex ');
  assert.equal(desk.sessions[0].active,0);
  assert.deepEqual(desk.sessions[0].pending,['','']);
  assert.equal(menuItems(desk).length,0);
  desk = navigate(navigate(workspace,'insert','/di'),'cancel');
  assert.equal(menuItems(desk).length,0);
  assert.equal(desk.sessions[0].draft.text,'/di');
  assert.equal(navigate(desk,'focus').sessions[0].active,1);
  assert.equal(menuItems(navigate(workspace,'insert','see /both')).length,0);
});

test('selecting a partial command cannot exit or execute it', () => {
  const desk = navigate(navigate(workspace,'insert','/ex'),'enter');
  assert.equal(desk.exiting,false);
  assert.equal(desk.sessions[0].draft.text,'/exit');
  assert.equal(navigate(desk,'enter').exiting,true);
});

test('Markdown wraps styled Chinese prose, keeps fenced content literal and resets after the fence', () => {
  const rows = markdown('## Title\n- **中文測試文字**\n> quote\n~~~js\n**raw**\n~~~\n`inline`',10);
  assert.equal(rows[0].text,'▌ Title');
  assert.equal(rows[1].text,'• 中文測試');
  assert.equal(rows[2].text,'  文字');
  assert.equal(rows[2].spans.at(-1).bold,true);
  assert.equal(rows[3].spans.at(-1).italic,true);
  assert.equal(rows[5].text,'│ **raw**');
  assert.equal(rows.at(-1).spans[0].code,true);
  for (const row of rows) {
    assert.ok(width(row.text)<=10);
    assert.equal(row.spans.map(s=>s.text).join(''),row.text);
  }
});

test('pipe tables wrap to terminal cells in split and timeline without modifying source', () => {
  const raw = 'Codex   |Lab|Meeting|\n|---|---|\n|甲|每週討論研究方向|';
  const s = {...workspace.sessions[0],logs:[raw,raw]};
  const rows = pane(s,1,19);
  assert.ok(rows.some(row => row.text.includes('┼')));
  assert.ok(rows.every(row => width(row.text)<=19));
  assert.deepEqual(timeline(s,19).map(row=>row.cells[1]),rows.map(row=>row.text));
  assert.equal(s.logs[1],raw);
});
