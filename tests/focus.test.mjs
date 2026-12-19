import test from 'node:test';
import assert from 'node:assert/strict';
import {lines, edit, view} from '../focus/layout.ts';
import {start, step, navigate, workspace, timeline} from '../focus/state.ts';

test('rapid focus, jump, target and paste keep their order', () => {
  let s = step(start, 'scroll', '9');
  const left = s.anchors[0];
  s = step(step(s, 'focus'), 'scroll', 'end');
  s = step(s, 'insert', '/codex 中文\r\n第二行');
  assert.deepEqual(s.anchors, [left, null]);
  assert.equal(s.draft.text, '/codex 中文\n第二行');
  s = step(step(s, 'enter'), 'tick');
  assert.equal(s.logs[0], start.logs[0]);
  assert.match(s.logs[1], /中文\n第二行/);
});

test('notes stay separate from both simulated streams', () => {
  let s = step(step(start, 'insert', 'private'), 'enter');
  s = step(step(s, 'insert', '/both shared'), 'enter');
  while (s.pending.some(Boolean)) s = step(s, 'tick');
  assert.deepEqual(s.notes, ['private']);
  for (const log of s.logs) {
    assert.ok(log.includes('shared'));
    assert.ok(!log.includes('private'));
  }
  assert.deepEqual(s.anchors, [0, 0]);
});

test('wide characters wrap by cells and backspace removes a full grapheme', () => {
  assert.deepEqual(lines('中文A', 4).map(l => l.text), ['中文', 'A']);
  const text = '中👩‍🔬';
  assert.deepEqual(edit({text, pos: text.length}, 'back'), {text: '中', pos: 1});
});

test('after reflow the previous reading anchor remains in the first visible row', () => {
  const page = lines(start.logs[0], 35, true);
  const anchor = page[17].start;
  const other = lines(start.logs[0], 48, true);
  const {top} = view(other, 10, anchor);
  assert.ok(other[top].start <= anchor && other[top + 1].start > anchor);
});

test('conversation picker isolates drafts and restores recipient and reading position', () => {
  let desk = workspace;
  const press = (key, value) => { desk = navigate(desk, key, value); };
  press('scroll', '5');
  press('insert', '/claude 中文');
  const first = desk.sessions[0];
  press('picker');
  press('insert', 'ignored');
  press('scroll', '1');
  press('enter');
  assert.equal(desk.index, 1);
  assert.equal(desk.sessions[1].draft.text, '');
  press('picker');
  press('scroll', '-1');
  press('enter');
  assert.equal(desk.index, 0);
  assert.equal(desk.sessions[0], first);
  assert.equal(first.draft.text, '/claude 中文');
});

test('only exact leading commands route messages and each send resets to private', () => {
  for (const text of ['/bothx text', ' /claude text', 'note\n/codex text', '/new extra']) {
    const s = step(step(start, 'insert', text), 'enter');
    assert.deepEqual(s.notes, [text]);
    assert.deepEqual(s.logs, start.logs);
  }
  for (const text of ['/both', '/claude  ', '/codex\n']) {
    const draft = step(start, 'insert', text);
    assert.equal(step(draft, 'enter'), draft);
  }
  let s = step(step(start, 'insert', '/claude 中文'), 'enter');
  assert.ok(s.logs[0].endsWith('YOU   中文\n\nMOCK   '));
  assert.equal(s.logs[1], start.logs[1]);
  s = step(step(s, 'insert', 'private'), 'enter');
  assert.deepEqual(s.notes, ['private']);
});

test('new opens a blank pair and both streams stay isolated from earlier notes', () => {
  const submit = (desk, text) => navigate(navigate(desk, 'insert', text), 'enter');
  const desk = submit(submit(workspace, 'private'), '/new');
  assert.deepEqual(desk.sessions[desk.index].logs, ['', '']);
  assert.deepEqual(desk.sessions[0].notes, ['private']);
  assert.equal(desk.sessions[0].draft.text, '');
  const pair = submit(desk, '/both 你好').sessions[desk.index];
  assert.deepEqual(pair.notes, []);
  assert.ok(pair.logs.every(log => log === 'YOU   你好\n\nMOCK   '));
  assert.ok(pair.pending.every(Boolean));
});

test('overlapping streams stay on opposite sides of a multiline private note', () => {
  const submit = (desk, text) => navigate(navigate(desk, 'insert', text), 'enter');
  let desk = submit(workspace, '/new');
  desk = submit(desk, '/codex first');
  desk = submit(desk, '想法一\n\n想法二');
  desk = submit(desk, '/claude next');
  let s = desk.sessions[desk.index];
  while (s.pending.some(Boolean)) s = step(s, 'tick');
  const rows = timeline(s, 36);
  const note = rows.findIndex(row => row.note === 0);
  assert.ok(note > 0);
  assert.deepEqual(rows.slice(note + 1, note + 4).map(r => r.text), ['想法一', '', '想法二']);
  assert.ok(rows.slice(0, note).every(row => !row.cells[0]));
  assert.ok(rows.slice(note + 4).every(row => !row.cells[1]));
  assert.equal(rows[0].cells[1], 'YOU   first');
  assert.ok(rows.slice(note + 4).some(row => row.cells[0] === 'YOU   next'));
  assert.ok(s.logs.every(log => !log.includes('想法')));
  assert.equal(step(s, 'note', '', 36).top, note);
  assert.equal(step(s, 'link').linked, false);
  const again = step(step(s, 'insert', '/both last'), 'enter');
  const turns = timeline(again, 36).filter(r => r.cells?.[0]?.startsWith('YOU'));
  assert.deepEqual(turns.map(r => r.cells), [['YOU   next', ''], ['YOU   last', 'YOU   last']]);
});

test('local slash commands work without control shortcuts and never submit', () => {
  const submit = (desk, text) => navigate(navigate(desk, 'insert', text), 'enter');
  let desk = submit(workspace, '/chats');
  assert.equal(desk.picker, 0);
  desk = navigate(navigate(desk, 'scroll', '1'), 'enter');
  assert.equal(desk.index, 1);
  assert.equal(desk.sessions[0].draft.text, '');
  desk = submit(submit(desk, 'thought'), '/split');
  assert.equal(desk.sessions[1].linked, false);
  desk = submit(submit(desk, '/timeline'), '/notes');
  assert.equal(desk.sessions[1].linked, true);
  assert.equal(desk.sessions[1].noteIndex, 0);
  assert.deepEqual(desk.sessions[1].notes, ['thought']);
  assert.deepEqual(desk.sessions[1].logs, workspace.sessions[1].logs);
});

test('discussion previews a frozen pair, excludes notes and stops after one round', () => {
  const submit = (desk, text) => navigate(navigate(desk, 'insert', text), 'enter');
  const before = submit(workspace, 'secret');
  const preview = submit(before, '/discussion');
  assert.equal(preview.review, 0);
  assert.deepEqual(navigate(preview, 'cancel'), before);
  const approved = navigate(preview, 'enter');
  assert.equal(approved.review, null);
  let desk = approved;
  while (desk.sessions[0].pending.some(Boolean)) desk = navigate(desk, 'tick');
  const s = desk.sessions[0];
  assert.equal(s.entries.length, before.sessions[0].entries.length + 1);
  for (const [i, log] of s.logs.entries()) {
    assert.ok(log.includes(before.sessions[0].latest[1 - i]));
    assert.ok(!log.includes('secret'));
    assert.ok(log.endsWith(s.latest[i]));
  }
  assert.deepEqual(navigate(desk, 'tick'), desk);
  assert.equal(submit(desk, '/exit').exiting, true);
});

test('discussion waits for two finished replies in the current chat', () => {
  const submit = (desk, text) => navigate(navigate(desk, 'insert', text), 'enter');
  let desk = submit(submit(workspace, '/new'), '/codex test');
  while (desk.sessions[desk.index].pending.some(Boolean)) desk = navigate(desk, 'tick');
  assert.equal(submit(desk, '/discussion').review, null);
  desk = submit(desk, '/claude test');
  assert.equal(submit(desk, '/discussion').review, null);
  while (desk.sessions[desk.index].pending.some(Boolean)) desk = navigate(desk, 'tick');
  assert.equal(submit(desk, '/discussion').review, 0);
});

test('opening demo revisits the same claim and keeps the reader’s note out of both reviews', () => {
  const submit = (desk, text) => navigate(navigate(desk, 'insert', text), 'enter');
  const first = workspace.sessions[workspace.index];
  assert.equal(workspace.topics[workspace.index], 'Reviewing a claim');
  assert.equal(first.logs[0].split('\n')[0], first.logs[1].split('\n')[0]);
  const thought = 'I want to check the actual rule.';
  let desk = submit(submit(workspace, thought), '/discussion Is one student enough evidence?');
  assert.equal(desk.review, 0);
  desk = navigate(desk, 'enter');
  while (desk.sessions[0].pending.some(Boolean)) desk = navigate(desk, 'tick');
  desk = submit(desk, '/notes');
  const s = desk.sessions[0];
  assert.equal(s.noteIndex, 0);
  assert.equal(s.notes[0], thought);
  assert.ok(s.logs.every(log => !log.includes(thought)));
  assert.match(s.latest[0], /too quick/);
});
