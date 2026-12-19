import type {Span} from './markdown.ts';
import {useEffectEvent, useEffect, useMemo, useState} from 'react';
import {Box, Text, render, useApp, useCursor, useInput, usePaste, useWindowSize} from 'ink';
import width from 'string-width';
import {historyStore} from './history.ts';
import {liveController} from './live.ts';
import {lines, view} from './layout.ts';
import {names} from './sample.ts';

import {discussionStatus, preview, menuItems, timeline, pane, route, workspace, navigate} from './state.ts';
import {localCommand} from './commands.ts';

const colors = ['cyanBright', 'greenBright'];

const turnColor = (side: number, turn = 0) =>
  turn % 2 ? ['blueBright','yellow'][side] : colors[side];

function RichLine({spans}: {spans?: Span[]}) {
  if (!spans?.length) return ' ';
  return spans.map((s,i) => <Text key={i} bold={s.bold} italic={s.italic} inverse={s.code}>{s.text}</Text>);
}

function Focus({store}: {store?: ReturnType<typeof historyStore>}) {
  const live = Boolean(store);
  useEffect(() => {
    process.stdout.write('\x1b[?1000h\x1b[?1006h');
    const reset = () => { process.stdout.write('\x1b[?1006l\x1b[?1000l'); };
    process.once('exit',reset);
    return () => { process.off('exit',reset); reset(); };
  }, []);
  const {columns, rows} = useWindowSize();
  const {setCursorPosition} = useCursor();
  const small = columns < 76 || rows < 18;
  const w = Math.max(34, Math.floor((columns - 5) / 2));

  const [snapshot, setDesk] = useState(workspace);
  const [controller] = useState(() => live ? liveController(setDesk, undefined, store) : null);
  const desk = controller && snapshot === workspace ? controller.snapshot : snapshot;
  useEffect(() => () => { void controller?.close(); }, [controller]);
  const {index, picker, sessions, topics} = desk;
  const choices = menuItems(desk);
  const count = Math.min(choices.length, 6, Math.max(0, rows - 16));
  const firstChoice = Math.max(0, Math.min(desk.menu - Math.floor(count/2), choices.length - count));
  const h = Math.max(1, rows - 12 - count);
  const {exit} = useApp();
  useEffect(() => { if (desk.exiting) exit(); }, [desk.exiting, exit]);
  const state = sessions[index]!;
  const streaming = sessions.some(s => s.pending.some(Boolean));
  const {active, draft, linked, anchors, logs, pending} = state;
  const {recipients, body} = route(draft.text);
  const busy = recipients.some(i => pending[i]);
  const command = localCommand(draft.text);
  const color = command ? 'yellow' : recipients.length === 2 ? 'yellow' :
    colors[recipients[0] ?? -1] ?? 'magentaBright';
  function change(action: string, value = '') {
    if (controller) controller.change(action, value, w, h);
    else setDesk(old => navigate(old, action, value, w, h));
  }
  const pages = linked ? [] : logs.map((_,i) => pane(state,i,w));
  const panes = pages.map((page, i) => view(page, h, anchors[i]!));
  const history = useMemo(() => linked ? timeline(state, w) : [], [state, linked, w]);
  const last = Math.max(0, history.length - h);
  const top = Math.min(state.top ?? last, last);
  const input = lines(draft.text, Math.max(5, columns - 6));
  const line = input.findLastIndex(l => l.start <= draft.pos);
  const offset = Math.max(0, line - 2);
  const current = input[line]!;
  setCursorPosition(small || desk.review !== null || picker !== null ? undefined : {
    x: 3 + width(draft.text.slice(current.start, draft.pos)), y: h + count + 5 + line - offset
  });

  useEffect(() => {
    if (live || !streaming) return;
    const timer = setInterval(() => setDesk(old => navigate(old, 'tick')), 85);
    return () => clearInterval(timer);
  }, [live, streaming]);

  // Ink filters mouse reports before useInput. Observe only SGR wheel packets
  // when Ink reads stdin, without consuming bytes from the keyboard parser.
  const wheel = useEffectEvent((chunk: string) => {
    if (small) return;
    let movement = 0, side = 0;
    for (const m of chunk.matchAll(/\x1b\[<(64|65);(\d+);\d+M/g)) {
      const next = Number(m[2]) > w + 2 ? 1 : 0;
      if (movement && next !== side) {
        change('wheel', [side,movement].join(','));
        movement = 0;
      }
      side = next;
      movement += m[1] === '64' ? -3 : 3;
    }
    if (movement) change('wheel', [side,movement].join(','));
  });
  useEffect(() => {
    const observe = (data: string | Buffer) => wheel(data.toString());
    process.stdin.on('data',observe);
    return () => { process.stdin.off('data',observe); };
  }, []);

  usePaste(text => change('insert', text), {isActive: !small});
  useInput((s, k) => {
    if (k.escape) return change('cancel');
    if (k.tab) return change('focus');
    if (k.ctrl) {
      if (s === 'u' || s === 'd') change('scroll', String((s === 'u' ? -1 : 1) * Math.ceil(h/2)));
      if (s === 'l') change('link');
      if (s === 'g') change('picker');
      if (s === 'p') change('note');
      if (s === 'n') change('insert', '\n');
      return;
    }
    if (k.upArrow || k.downArrow || k.pageUp || k.pageDown || k.home || k.end) {
      const amount = k.pageUp || k.pageDown ? h - 1 : 1;
      return change('scroll', k.home ? 'home' : k.end ? 'end' :
        String(k.upArrow || k.pageUp ? -amount : amount));
    }
    if (k.return) return k.shift ? change('insert', '\n') : change('enter');
    if (k.leftArrow) return change('left');
    if (k.rightArrow) return change('right');
    if (k.backspace) return change('back');
    if (k.delete) return change('delete');
    // Ink may deliver a shortcut and committed text in the same chunk.
    // Bracketed pastes use usePaste and never execute shortcuts.
    if (!k.meta && !k.escape) {
      for (const part of s.split(/([\x10\x07])/)) {
        if (part === '\x10') change('note');
        else if (part === '\x07') change('picker');
        else if (part) change('insert', part);
      }
    }
  }, {isActive: !small});

  if (small) return <Text>Resize to 76 x 18 or larger. Ctrl+C quits.</Text>;
  if (desk.review !== null) {
    const pages = preview(state, w);
    const length = Math.max(...pages.map(page => page.length));
    const first = Math.min(desk.review, Math.max(0, length - h));
    return <Box flexDirection="column" paddingX={1}>
      <Text bold color="yellow">Discussion · {live ? 'LIVE · Approve two requests' : 'Preview both latest replies · Offline'}</Text>
      <Box gap={3}>{pages.map((page, i) =>
        <Box key={i} width={w} height={h + 2} flexDirection="column">
          <Text bold color={colors[i]}>{names[1 - i]} → {names[i]}</Text>
          <Text dimColor>{'─'.repeat(w)}</Text>
          {page.slice(first, first + h).map((l, j) =>
            <Text key={j} wrap="truncate">{l.text || ' '}</Text>)}
        </Box>)}</Box>
      <Text>Lines {first + 1}–{Math.min(length, first + h)}/{length}   ↑↓ scroll   PgUp/PgDn</Text>
      <Text bold>Enter approve both for one {live ? 'live' : 'mock'} round   Esc cancel</Text>
    </Box>;
  }
  const hint = command === '/exit' ? (live ? 'Exit · drafts discarded' : 'Exit · discard all chats') :
    command === '/discussion' ? discussionStatus(state) || 'Preview exchange' :
    command === '/notes' && !state.notes.length ? 'No notes yet' : 'Enter ' + command;
  return <Box flexDirection="column" width={columns}>
    <Text bold wrap="truncate"> PromptTrail   <Text color={live ? 'redBright' : 'yellow'}>{live ? 'LIVE · Uses quota' : 'OFFLINE DEMO'}</Text>   {desk.warning || (live ? (state.folder ? 'Saved · ' + state.folder.slice(0,8) : 'New · Local autosave') : topics[index] + ' · Unsaved')}</Text>
    {linked ? <Box paddingX={1} flexDirection="column" height={h + 2}>
      <Box gap={3}>
        {colors.map((c, i) => <Box key={i} width={w}><Text color={c} bold>
          {names[i]}{pending[i] ? '  …' : ''}{i === 1 ? (top === last ? '   · Latest' : '   · Reading') : ''}
        </Text></Box>)}
      </Box>
      <Text dimColor>{'─'.repeat(2 * w + 3)}</Text>
      {live && !history.length && <Box flexDirection="column" paddingTop={1}>
        <Text bold>Start with a private note or address a question.</Text>
        <Text dimColor>Use /claude, /codex or /both followed by a space and your message.</Text>
        <Text dimColor>Autosaved locally · /chats reopens history · drafts are temporary.</Text>
      </Box>}
      {history.slice(top, top + h).map((row, j) => 'note' in row ?
        <Text key={j} color="magentaBright" wrap="truncate">{row.text || ' '}</Text> :
        <Box key={j} gap={3} height={1}>
          {colors.map((c, i) => <Box key={i} width={w}>
            <Text wrap="truncate" color={turnColor(i,row.turn)}>
              <RichLine spans={row.styles?.[i]}/>
            </Text>
          </Box>)}
        </Box>)}
    </Box> : <Box paddingX={1} gap={3}>
      {panes.map(({visible, top, last}, i) =>
        <Box key={i} flexDirection="column" width={w} height={h + 2}>
          <Text bold color={colors[i]}>{active === i ? '▶ ' : '  '}{names[i]}   {top + 1}–{top + visible.length}/{pages[i]!.length}{pending[i] ? '  …' : top === last ? '  END' : ''}</Text>
          <Text color={active === i ? colors[i] : 'gray'}>{'─'.repeat(w)}</Text>
          {visible.map(({spans,turn}, j) => <Text key={j} wrap="truncate" color={turnColor(i,turn)}><RichLine spans={spans}/></Text>)}
        </Box>)}
    </Box>}
    {choices.slice(firstChoice, firstChoice + count).map((choice, i) => {
      const selected = i + firstChoice === desk.menu;
      return <Text key={choice.name} wrap="truncate" color={selected ? 'cyanBright' : undefined} bold={selected}>
        {selected ? ' › ' : '   '}{choice.name.padEnd(15)}{choice.description}
      </Text>;
    })}
    {picker !== null ? <Box height={8} paddingX={1} flexDirection="column">
      <Text bold color="yellow">Conversations   /   {live ? 'Local history' : 'This run only'}</Text>
      {topics.map((title, i) => Math.abs(picker - i) <= 2 && <Text key={i} wrap="truncate" inverse={picker === i}>
        {picker === i ? '› ' : '  '}{title}{index === i ? '   · current' : ''}
      </Text>)}
      <Text dimColor>↑↓ select    Enter open    Esc cancel</Text>
    </Box> : <>
      <Box paddingX={1} gap={3}>
        {names.slice(0, 2).map((name, i) =>
          <Box key={name} width={w} height={1}>
            <Text color={colors[i]} wrap="truncate">{recipients.includes(i)
              ? '→ ' + name + '  ' + body.replaceAll('\n', ' ↵ ') : ' '}</Text>
          </Box>)}
      </Box>
      <Box borderStyle="round" borderColor={color} height={5} flexDirection="column">
        {input.slice(offset, offset + 3).map((l, j) =>
          <Text key={j} wrap="truncate">{j + offset === line ? '› ' : '  '}{l.text || ' '}</Text>)}
      </Box>
      <Text color={color}> {count && !command && !recipients.length ? 'Choose a command' : command ? hint : busy ? 'Busy · wait to send' :
        recipients.length ? body.trim() ? (live ? 'Enter SEND LIVE' : 'Enter mock send') : 'Add a message' : 'Enter private note'}   /claude   /codex   /both   /new   /chats</Text>
      {count ? <Text dimColor> ↑↓ select   Tab complete   Esc dismiss   {desk.menu+1}/{choices.length}</Text> :
      <Text dimColor> {linked ? 'Timeline' : 'Split'}  /split /timeline /notes /discussion /exit  Tab pane  ^U/D scroll</Text>}
    </>}
  </Box>;
}

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error('Run npm run focus in an interactive terminal.');
  process.exitCode = 1;
} else {
  let store;
  if (process.argv[2] === '--live') {
    try { store = historyStore(process.env.PROMPTTRAIL_HOME); }
    catch {
      console.error('Cannot open private history. Check ownership and permissions for the history directory.');
      process.exit(1);
    }
  }
  const app = render(<Focus store={store}/>, {alternateScreen: true});
  process.once('SIGTERM', () => app.unmount());
  process.once('SIGHUP', () => app.unmount());
}
