import {randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import {isAbsolute, join} from 'node:path';
import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync} from 'node:fs';
import {liveWorkspace, type State} from './state.ts';
import {clean} from './layout.ts';

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function check(path: string, directory = true) {
  const stat = lstatSync(path);
  if (!(directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1) ||
      stat.uid !== process.getuid?.() || (stat.mode & 0o077)) throw Error('Unsafe history permissions');
}
function ensure(path: string) {
  if (!existsSync(path)) mkdirSync(path, {mode: 0o700});
  check(path);
  return path;
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(v => typeof v === 'string' && clean(v) === v);
}
function load(path: string, folder: string): State {
  check(path, false);
  const data = JSON.parse(readFileSync(path,'utf8'));
  const {logs, latest, entries, notes, ids, interrupted} = data;
  if (data.version !== 1 || !Number.isSafeInteger(data.updated) || !Number.isFinite(new Date(data.updated).getTime()) ||
      ![logs,latest,ids].every(v => strings(v) && v.length === 2) ||
      !ids.every((v: string) => !v || uuid.test(v)) || !strings(notes) ||
      !Array.isArray(interrupted) || interrupted.length !== 2 ||
      !interrupted.every(v => typeof v === 'boolean') ||
      !Array.isArray(entries) || !entries.every(e => e && typeof e === 'object' &&
        ('note' in e ? Number.isInteger(e.note) && e.note >= 0 && e.note < notes.length :
          Array.isArray(e.starts) && e.starts.length === 2 &&
          e.starts.every((n: number,i: number) => Number.isInteger(n) && n >= -1 && n <= logs[i].length)))) {
    throw Error('Invalid history');
  }
  for (const [i, open] of interrupted.entries()) {
    if (open) {
      logs[i] += '\n[Interrupted. Delivery uncertain. No automatic retry.]';
      latest[i] = '';
    }
  }
  return {...liveWorkspace().sessions[0]!, folder, updated:data.updated,
    logs,latest,entries,notes,ids};
}

export function title(s: State) {
  const first = s.logs.find(Boolean)?.split('\n')[0]?.replace(/^YOU   /,'') || 'Private notes';
  const date = new Date(s.updated);
  const local = new Date(s.updated - date.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,16).replace('T',' ') + '  ' + s.folder.slice(0,6) + '  ' +
    Array.from(first).slice(0,17).join('');
}

export function historyStore(root = join(homedir(),'.prompttrail')) {
  if (!isAbsolute(root)) throw Error('Expected absolute history directory');
  ensure(root);
  const base = ensure(join(root,'sessions'));
  const work = ensure(join(root,'work'));
  return {
    read() {
      const saved: State[] = [];
      let skipped = 0;
      for (const name of readdirSync(base)) {
        if (!uuid.test(name)) continue;
        try {
          const dir = join(base,name);
          check(dir);
          saved.push(load(join(dir,'session.json'),name));
        } catch { skipped++; }
      }
      return {saved:saved.sort((a,b) => b.updated - a.updated), skipped};
    },
    save(s: State): State {
      const folder = s.folder || randomUUID();
      if (!uuid.test(folder) || !s.ids.every(id => !id || uuid.test(id))) throw Error('Invalid identity');
      const dir = ensure(join(base,folder));
      const file = join(dir,'session.json');
      if (existsSync(file)) {
        check(file,false);
        if (JSON.parse(readFileSync(file,'utf8')).updated !== s.updated) throw Error('History changed');
      } else if (s.updated) throw Error('Missing history');
      const updated = Math.max(Date.now(),s.updated + 1);
      const {logs,entries,latest,notes,ids} = s;
      const tmp = join(dir,randomUUID()+'.tmp');
      writeFileSync(tmp,JSON.stringify({version:1,updated,logs,entries,latest,notes,ids,
        interrupted:s.pending.map(Boolean)}), {mode:0o600,flag:'wx',flush:true});
      renameSync(tmp,file);
      return {...s,folder,updated};
    },
    cwd(folder: string, side: number) {
      if (!uuid.test(folder)) throw Error('Invalid folder');
      return ensure(join(work,folder + (side ? '-codex' : '-claude')));
    }
  };
}
