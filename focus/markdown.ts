import width from 'string-width';
import {lines} from './layout.ts';

export type Span = {text: string, bold?: boolean, code?: boolean, italic?: boolean};
type Row = {start: number, text: string, spans: Span[]};

// Format before wrapping so styles can continue across terminal rows.
function inline(source: string): Span[] {
  const spans: Span[] = [];
  let at = 0;
  for (const match of source.matchAll(/`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__/g)) {
    if (match.index > at) spans.push({text: source.slice(at,match.index)});
    spans.push(match[1] ? {text:match[1],code:true} : {text:match[2] ?? match[3]!,bold:true});
    at = match.index + match[0].length;
  }
  if (at < source.length) spans.push({text:source.slice(at)});
  return spans;
}

// Only simple pipe tables are safe to split. Keep ambiguous input literal.
function cells(line = '') {
  if (!line.includes('|') || line.includes('\\|') || line.includes('`')) return [];
  return line.trim().replace(/^\||\|$/g,'').split('|').map(cell => cell.trim());
}

function table(source: string[], index: number, offset: number, w: number, label: string) {
  const header = cells(source[index]!.slice(label.length));
  const rule = cells(source[index+1]);
  if (header.length < 2 || header.length !== rule.length ||
      !rule.every(value => /^:?-{3,}:?$/.test(value))) return;
  const size = Math.floor((w - 3 * (header.length - 1)) / header.length);
  if (size < 4) return;
  const rows: Row[] = [];
  function add(text: string, start: number, bold = false) {
    rows.push({text,start,spans:[{text,bold}]});
  }
  if (label) {
    add(label.trim(),offset,true);
    offset += label.length;
  }
  let cursor = index;
  while (cursor < source.length) {
    const first = cursor === index;
    const raw = source[cursor]!.slice(first ? label.length : 0);
    const values = first ? header : cells(raw);
    if (values.length !== header.length) break;
    if (cursor === index + 1) {
      add(values.map(() => '─'.repeat(size)).join('─┼─'),offset);
    } else {
      const columns = values.map(cell => lines(cell,size,true));
      const height = Math.max(...columns.map(c => c.length));
      for (let j = 0; j < height; j++) {
        const row = columns.map(column => {
          const value = column[j]?.text ?? '';
          return value + ' '.repeat(size-width(value));
        }).join(' │ ');
        add(row,offset+j,first);
      }
    }
    offset += raw.length + 1;
    cursor++;
  }
  return {rows,offset,cursor};
}

export function markdown(text: string, w: number): Row[] {
  const rows: Row[] = [];
  let offset = 0, fence = '';
  const source = text.split('\n');
  for (let index = 0; index < source.length; index++) {
    const raw = source[index]!;
    const label = /^(YOU|MOCK|Claude Code|Codex)   /.exec(raw)?.[0] ?? '';
    const content = raw.slice(label.length);
    if (!fence && content.includes('|')) {
      const grid = table(source,index,offset,w,label);
      if (grid) {
        rows.push(...grid.rows);
        offset = grid.offset;
        index = grid.cursor - 1;
        continue;
      }
    }
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(content);
    let prefix = '', continuation = '', spans: Span[];
    if (marker && (!fence || (marker[1]!.startsWith(fence) && !marker[2]!.trim()))) {
      fence = fence ? '' : marker[1]!;
      spans = [{text:fence ? '╭─ ' + (marker[2]!.trim() || 'code') : '╰─',bold:true}];
    } else if (fence) {
      prefix = continuation = '│ ';
      spans = [{text:raw}];
    } else {
      const heading = /^#{1,6}\s+(.+)$/.exec(content);
      const bullet = /^(\s*)([-+*]|\d+[.)])\s+(.+)$/.exec(content);
      const quote = /^> ?(.*)$/.exec(content);
      if (heading) {
        prefix = '▌ ';
        spans = inline(heading[1]!).map(s => ({...s,bold:true}));
      } else if (bullet && bullet[1]!.length < w / 2) {
        prefix = bullet[1] + (bullet[2]!.length === 1 ? '•' : bullet[2]!) + ' ';
        spans = inline(bullet[3]!);
      } else if (quote) {
        prefix = continuation = '│ ';
        spans = inline(quote[1]!).map(s => ({...s,italic:true}));
      } else spans = inline(content);
    }
    if (label && !fence) prefix = label + prefix;
    if (label && marker && fence) prefix = label;
    if (width(prefix) >= w) {
      spans.unshift({text:prefix});
      prefix = '';
    }
    const indent = width(prefix);
    const rendered = spans.map(s => s.text).join('');
    const wrapped = lines(rendered,Math.max(2,w-indent),!fence);
    let spanIndex = 0, spanStart = 0;
    for (const [i,row] of wrapped.entries()) {
      const lead = i ? continuation || ' '.repeat(indent) : prefix;
      const pieces: Span[] = lead ? [{text:lead,bold:i===0}] : [];
      const end = row.start + row.text.length;
      while (spanIndex < spans.length && spanStart < end) {
        const span = spans[spanIndex]!;
        const text = span.text.slice(Math.max(0,row.start-spanStart),end-spanStart);
        if (text) pieces.push({...span,text});
        if (spanStart + span.text.length > end) break;
        spanStart += span.text.length;
        spanIndex++;
      }
      rows.push({start:offset + row.start,text:lead + row.text,spans:pieces});
    }
    offset += raw.length + 1;
  }
  return rows;
}
