import type {Draft} from './layout.ts';

export const commands = [
  {name:'/claude', description:'Ask Claude Code', argument:true},
  {name:'/codex', description:'Ask Codex', argument:true},
  {name:'/both', description:'Ask both independently', argument:true},
  {name:'/discussion', description:'Exchange replies with an optional question', argument:true},
  {name:'/new', description:'Start a new conversation'},
  {name:'/chats', description:'Open conversation history'},
  {name:'/notes', description:'Jump to a private note'},
  {name:'/split', description:'Scroll each side independently'},
  {name:'/timeline', description:'Read turns in order'},
  {name:'/exit', description:'Close PromptTrail'}
];

export function suggestions({text,pos}: Draft) {
  if (pos !== text.length || !/^\/[a-z]*$/.test(text)) return [];
  return commands.filter(c => c.name.startsWith(text));
}

export function discussionPrompt(text: string) {
  const prefix = /^\/discussion(?:[ \n　]|$)/.exec(text);
  return prefix ? text.slice(prefix[0].length) : '';
}

export function localCommand(text: string) {
  if (/^\/discussion(?:[ \n　]|$)/.test(text)) return '/discussion';
  return commands.find(c => !c.argument && c.name === text.trimEnd())?.name ?? '';
}
