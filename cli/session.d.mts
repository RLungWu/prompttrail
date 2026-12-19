export type Session = {
  ask(text: string, receive: (delta: string) => void): Promise<string>;
  close(): Promise<void>;
};
export function openSession(name: 'claude' | 'codex', signal?: AbortSignal, history?: {cwd: string, id: string, identify(id: string): void}): Promise<Session>;
