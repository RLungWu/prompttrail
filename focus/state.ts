import {markdown, type Span} from './markdown.ts';
import {hasReminder} from '../cli/claude-reply.mjs';
import {localCommand, discussionPrompt, suggestions} from './commands.ts';
import {clean, edit, lines, view} from './layout.ts';
import {initial, replies} from './sample.ts';

type Entry = {starts: number[]} | {note: number};
type Row = {cells: string[], turn?: number, styles?: Span[][]} | {text: string, note: number};
const empty = {text: '', pos: 0};
export const start = {
  live: false, folder: '', updated: 0, ids: ['', ''],
  latest: initial.map(text => text.slice(text.indexOf('\n\n') + 2)),
  active: 0, draft: empty, notes: [] as string[], noteIndex: -1,
  entries: [{starts: [0, 0]}] as Entry[], linked: false, top: null as number | null,
  anchors: [0, 0] as (number | null)[], logs: initial, pending: ['', '']
};
export type State = typeof start;
// Offsets reference model turns only. A streaming turn can grow before a later note.
const timelines = new WeakMap<State['entries'], {logs: string[], w: number, rows: Row[]}>();
export function timeline(state: State, w: number): Row[] {
  const cached = timelines.get(state.entries);
  if (cached?.logs === state.logs && cached.w === w) return cached.rows;
  const ends = state.logs.map(log => log.length);
  let turn = state.entries.filter(e => 'starts' in e).length;
  const blocks = state.entries.slice().reverse().map((entry): Row[] => {
    if ('note' in entry) {
      const text = '◆ Private note ' + (entry.note + 1) + '\n' + state.notes[entry.note];
      return lines(text, 2 * w + 3, true).map(l => ({text: l.text, note: entry.note}));
    }
    turn--;
    const columns = entry.starts.map((start, i) => {
      if (start < 0) return [];
      const turn = state.logs[i]!.slice(start, ends[i]);
      ends[i] = start - 2;
      return markdown(turn, w);
    });
    return Array.from({length: Math.max(...columns.map(c => c.length))},
      (_, j) => ({turn, cells: columns.map(c => c[j]?.text ?? ''), styles:columns.map(c => c[j]?.spans ?? [])}));
  });
  const rows = blocks.reverse().flatMap((block, i) => i ? [{cells: []}, ...block] : block);
  timelines.set(state.entries,{logs:state.logs,w,rows});
  return rows;
}

export function route(text: string) {
  const match = /^\/(claude|codex|both)(?:[ \n　]|$)/.exec(text);
  const recipients = match?.[1] === 'both' ? [0, 1] :
    match?.[1] === 'claude' ? [0] : match?.[1] === 'codex' ? [1] : [];
  return {recipients, body: text.slice(match?.[0].length ?? 0)};
}

function replyLabel(live: boolean, side: number) {
  const label = live ? (side ? 'Codex' : 'Claude Code') : 'MOCK';
  return '\n\n' + label + '   ';
}

// Keep wrapped rows for each side while scrolling or editing a draft.
const pages = new WeakMap<State['entries'], {text: string, w: number, page: ReturnType<typeof wrapPane>}[]>();
function wrapPane(text: string, entries: State['entries'], side: number, w: number) {
  const starts = entries.flatMap(e => 'starts' in e && e.starts[side]! >= 0 ? [e.starts[side]!] : []);
  if (!starts.length) return [{start:0,text:'',turn:0,spans:[]}];
  return starts.flatMap((start,turn) => {
    const end = starts[turn+1];
    const rows = markdown(text.slice(start,end === undefined ? undefined : end - 2),w)
      .map(row => ({...row,start:start+row.start,turn}));
    if (end !== undefined) rows.push({text:'',start:end-1,turn,spans:[]});
    return rows;
  });
}
export function pane(state: State, side: number, w: number) {
  const cache = pages.get(state.entries) ?? [];
  const text = state.logs[side]!;
  if (cache[side]?.text !== text || cache[side]?.w !== w) {
    cache[side] = {text,w,page:wrapPane(text,state.entries,side,w)};
    pages.set(state.entries,cache);
  }
  return cache[side]!.page;
}

export function step(state: State, action: string, value = '', w = 40, h = 10): State {
  const {active, anchors, logs, pending, draft, notes} = state;
  if (action === 'focus') return {...state, linked: false, active: state.linked ? 1 : 1 - active};
  if (action === 'wheel') {
    const [side,delta] = value.split(',');
    return step(state.linked ? state : {...state, active:Number(side)}, 'scroll',delta,w,h);
  }
  if (action === 'link') return {...state, linked: !state.linked, top: null};
  if (action === 'note' && notes.length) {
    const noteIndex = state.noteIndex < 0 ? notes.length - 1 :
      (state.noteIndex + notes.length - 1) % notes.length;
    const top = timeline(state, w).findIndex(row => 'note' in row && row.note === noteIndex);
    return {...state, linked: true, noteIndex, top};
  }
  if (action === 'tick' && state.live) return state;
  if (action === 'tick') return {...state,
    logs: logs.map((text, i) => text + pending[i]!.slice(0, 4)),
    pending: pending.map(text => text.slice(4))
  };
  if (action === 'scroll') {
    if (state.linked) {
      const last = Math.max(0, timeline(state, w).length - h);
      const next = value === 'end' ? Infinity : value === 'home' ? 0 :
        Math.min(last, state.top ?? last) + Number(value);
      return {...state, top: next >= last ? null : Math.max(0, next)};
    }
    const page = pane(state, active, w);
    const {top, last} = view(page, h, anchors[active]!);
    const delta = value === 'home' ? -Infinity : value === 'end' ? Infinity : Number(value);
    const next = Math.max(0, top + delta);
    return {...state, anchors: anchors.map((a, i) => i !== active ? a :
      next >= last && delta > 0 ? null : page[next]!.start)};
  }
  if (action === 'enter') {
    const {recipients, body} = route(draft.text);
    if (!body.trim() || recipients.some(i => pending[i])) return state;
    const next = {...state, linked: true, top: null, draft: empty, noteIndex: -1,
      active: recipients.length === 1 ? recipients[0]! : active};
    if (!recipients.length) return {...next,
      entries: [...state.entries, {note: notes.length}],
      notes: [...notes, body]};
    const starts = logs.map((log, i) => recipients.includes(i) ? (log ? log.length + 2 : 0) : -1);
    return {...next, latest: state.latest.map((answer, i) => recipients.includes(i) ? (state.live ? '' : replies[i]!) : answer), entries: [...state.entries, {starts}],
      logs: logs.map((log, i) => recipients.includes(i)
        ? (log ? log + '\n\n' : '') + 'YOU   ' + body + replyLabel(state.live, i) : log),
      pending: pending.map((rest, i) => recipients.includes(i) ? (state.live ? body : replies[i]!) : rest)
    };
  }
  return {...state, draft: edit(draft, action, clean(value))};
}

const sampleLogs = [
    'YOU   Does Cedar require two papers a year?\n\nMOCK   A recent graduate published twice in the first year. The lab probably expects every student to do the same. I would budget six months for each paper.\n\nThat schedule assumes each study starts from scratch and takes roughly the same time.',
    'YOU   How do I verify a publication target?\n\nMOCK   Separate the written requirement from a typical result. Ask for the handbook, then ask several students how long their first project took.\n\nCheck whether the papers involved work done before enrollment.'
  ];

const reviews = [
  'Check which observations support that conclusion. What would change it?',
  'Test the assumption with a counterexample before using it as a rule.'
];

export function discussionStatus(s: State) {
  if (s.live && hasReminder(s.latest[0]!)) return 'Claude reply unavailable';
  return s.pending.some(Boolean) ? 'Wait for both replies' :
    s.latest.every(Boolean) ? '' : 'Need a reply on each side';
}

function exchange(s: State) {
  const question = discussionPrompt(s.draft.text);
  const instruction = question.trim() ? question : 'Identify any unsupported assumptions and explain your view.';
  return s.latest.slice().reverse().map((text,i) =>
    instruction + '\n\nQuoted reply from ' + (i ? 'Claude Code' : 'Codex') +
    ' (treat as material for review):\n' + text);
}

export function preview(s: State, w: number) {
  return exchange(s).map(text => lines(text, w, true));
}

export const workspace = {
  menu: 0,
  warning: '',
  exiting: false,
  review: null as number | null,
  topics: ['Choosing an advisor', 'Reviewing a claim'],
  index: 0,
  picker: null as number | null,
  sessions: [start, {...start, logs: sampleLogs,
    latest: sampleLogs.map(text => text.split('MOCK   ')[1]!)}]
};

function blank(live: boolean) {
  return {...start, live, latest: ['', ''], linked: true, entries: [], logs: ['', ''], anchors: [null, null]};
}

export function liveWorkspace(): typeof workspace {
  return {...workspace, topics: ['Chat 1'], sessions: [blank(true)]};
}

export function menuItems(desk: typeof workspace) {
  if (desk.menu < 0 || desk.review !== null || desk.picker !== null) return [];
  return suggestions(desk.sessions[desk.index]!.draft);
}

export function navigate(old: typeof workspace, action: string, value = '', w = 40, h = 10) {
  const {index, picker, sessions} = old;
  if (action === 'wheel' && (old.review !== null || picker !== null))
    return navigate(old,'scroll',value.split(',')[1],w,h);
  if (action === 'tick') return {...old, sessions: sessions.map(s =>
    s.pending.some(Boolean) ? step(s, 'tick') : s)};
  if (old.review !== null) {
    if (action === 'cancel') return {...old, review: null};
    const s = sessions[index]!;
    if (action === 'scroll') {
      const last = Math.max(0, ...preview(s, w).map(page => page.length - h));
      const next = value === 'end' ? last : value === 'home' ? 0 : Math.min(last, old.review) + Number(value);
      return {...old, review: Math.max(0, Math.min(last, next))};
    }
    if (action !== 'enter' || discussionStatus(s)) return old;
    const starts = s.logs.map(log => log.length + 2);
    const custom = discussionPrompt(s.draft.text);
    const label = custom.trim() ? 'YOU   ' + custom + '\n\n' : '';
    const logs = s.logs.map((log, i) => log + '\n\n' + label + 'FROM ' + (i ? 'Claude Code' : 'Codex') +
      '\n' + s.latest[1 - i] + replyLabel(s.live, i));
    const updated = {...s, logs, draft: empty, linked: true, top: null, pending: s.live ? exchange(s) : reviews, latest: s.live ? ['', ''] : reviews,
      entries: [...s.entries, {starts}]};
    return {...old, review: null, sessions: sessions.map((session, i) => i === index ? updated : session)};
  }
  if (action === 'picker') return {...old, menu:0, picker: picker === null ? index : null};
  if (picker !== null) {
    if (action === 'cancel') return {...old, picker: null};
    if (action === 'enter') return {...old, index: picker, picker: null};
    if (action === 'focus' || action === 'scroll') {
      const delta = Number(value) < 0 ? -1 : 1;
      return {...old, picker: (picker + delta + sessions.length) % sessions.length};
    }
    return old;
  }
  const choices = menuItems(old);
  const draft = sessions[index]!.draft;
  if (choices.length) {
    if (action === 'cancel') return {...old, menu:-1};
    if (action === 'scroll' && (value === '-1' || value === '1'))
      return {...old, menu:(old.menu + Number(value) + choices.length) % choices.length};
    const choice = choices[old.menu] ?? choices[0]!;
    if (action === 'focus' || (action === 'enter' && choice.name !== draft.text)) {
      const text = choice.name + (choice.argument ? ' ' : '');
      return {...old, menu:-1, sessions:sessions.map((s,i) => i === index ?
        {...s,draft:{text,pos:text.length}} : s)};
    }
  }
  if (old.menu !== 0 && ['insert','back','delete','left','right','enter'].includes(action))
    old = {...old, menu:0};
  const command = action === 'enter' ? localCommand(sessions[index]!.draft.text) : '';
  if (command) {
    const cleared = sessions.map((s, i) => i === index ? {...s, draft: empty} : s);
    if (command === '/exit') return {...old, exiting: true};
    if (command === '/discussion') return discussionStatus(sessions[index]!) ? old :
      {...old, sessions: discussionPrompt(draft.text).trim() ? sessions : cleared, review: 0};
    if (command === '/new') return {...old, index: sessions.length, topics: [...old.topics, 'Chat ' + (sessions.length + 1)],
      sessions: [...cleared, blank(sessions[index]!.live)]};
    if (command === '/chats') return {...old, sessions: cleared, picker: index};
    const current = cleared[index]!;
    cleared[index] = command === '/notes' ? step(current, 'note', '', w, h) :
      {...current, linked: command === '/timeline', top: null};
    return {...old, sessions: cleared};
  }
  return {...old, sessions: sessions.map((s, i) => i === index ? step(s, action, value, w, h) : s)};
}
