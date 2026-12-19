# Privacy and storage

[Home](../README.md) · [Commands](usage.md) · [Live mode](live-mode.md)

**A private note stays out of PromptTrail's model requests. Live mode saves it as plaintext on disk.** Anyone who can read your session files can read your notes.

## What leaves your computer?

| Action | What PromptTrail sends |
| --- | --- |
| Run the offline demo after installation | Nothing to either provider. The demo uses scripted replies. |
| Add a note or reopen local history | No model request. A request you sent earlier can still finish in the background. |
| Send with `/claude` or `/codex` | The message after the command goes to the selected CLI in its own conversation. |
| Send with `/both` | The same message goes to each CLI separately. |
| Open a discussion preview | No review request until you approve. |
| Approve a discussion | Each side receives the review instruction and the other side's latest full reply. That reply may contain details from earlier messages. |

Review the entire outgoing text. If you paste private information into an addressed message, it goes to that recipient. Formatting and line breaks do not create a private section within a message.

## Local files

The offline demo discards its conversations on exit. Live mode keeps the following under `~/.prompttrail/` by default.

| Path | Contents |
| --- | --- |
| `sessions/<uuid>/session.json` | Questions, replies, timeline order, private notes, native session IDs and interruption state in one plaintext snapshot per discussion. |
| `work/<uuid>-claude/` and `work/<uuid>-codex/` | Separate working directories for the official clients, kept stable for resumption. |

The app creates owner-only directories and writes a temporary file before replacing the snapshot. Use one writer per discussion. These checks do not encrypt files or protect them from other software running as you. Consider terminal scrollback, screen sharing and backups. The chat picker can show part of your first question.

Keep the entire history root out of Git, shared folders and bug reports. There is no built-in secure erase. Native client history, service-side records and backups have separate retention policies. Removing a local snapshot does not delete those copies.

## Isolating local history

Set `PROMPTTRAIL_HOME` to an absolute path in a trusted directory. In a POSIX shell, try the following command pair.

```sh
export PROMPTTRAIL_HOME="$HOME/.prompttrail-trial"
npm run focus:live
```

Use the same path again to reopen those discussions. This changes PromptTrail's storage and working directories only. It does not create a separate provider account or isolate native client history.

## Official clients

PromptTrail launches the installed CLIs under your account. Sign in through each official client. PromptTrail does not ask for passwords or import your web chats.

The app is configured for text discussion. It launches Claude Code in safe mode with an empty tool list. It requests a read-only Codex sandbox and disables the shell tool, web search, hooks and plugins. These client settings do not guarantee operating-system isolation. The clients can still maintain their own sessions and diagnostics.

See [Claude Code authentication terms](https://code.claude.com/docs/en/legal-and-compliance) and [Codex authentication](https://developers.openai.com/codex/auth/). PromptTrail is an independent project. Its MIT license covers the repository code. The clients and services have their own terms.
