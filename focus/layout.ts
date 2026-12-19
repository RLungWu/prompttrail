import width from 'string-width';

const chars = new Intl.Segmenter('en', {granularity: 'grapheme'});
export const split = (text: string) => Array.from(chars.segment(text), x => x.segment);

export function lines(text: string, limit: number, prose = false) {
  const result: {start: number, text: string}[] = [];
  let start = 0, used = 0;
  function flush(end: number) {
    result.push({start, text: text.slice(start, end)});
    start = end;
    used = 0;
  }
  for (const {segment, index} of chars.segment(text)) {
    if (segment === '\n') {
      flush(index);
      start++;
      continue;
    }
    const size = width(segment);
    if (used + size > limit) {
      const space = prose ? text.lastIndexOf(' ', index - 1) : -1;
      flush(space > start && index - space < limit / 2 ? space + 1 : index);
      used = width(text.slice(start, index));
    }
    used += size;
  }
  flush(text.length);
  return result;
}

export type Page = ReturnType<typeof lines>;
export function view<T extends Page[number]>(page: T[], height: number, anchor: number | null) {
  const last = Math.max(0, page.length - height);
  const top = anchor === null ? last : Math.min(last, page.findLastIndex(l => l.start <= anchor));
  return {top, last, visible: page.slice(top, top + height)};
}

export function clean(text: string) {
  return text.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, '');
}

export type Draft = {text: string, pos: number};
export function edit({text, pos}: Draft, action: string, insert = ''): Draft {
  const before = text.slice(0, pos), after = text.slice(pos);
  if (action === 'insert') return {text: before + insert + after, pos: pos + insert.length};
  const left = pos - (split(before).at(-1)?.length ?? 0);
  const right = pos + (split(after)[0]?.length ?? 0);
  switch (action) {
    case 'left': return {text, pos: left};
    case 'right': return {text, pos: right};
    case 'back': return {text: text.slice(0, left) + after, pos: left};
    case 'delete': return {text: before + text.slice(right), pos};
    default: return {text, pos};
  }
}
