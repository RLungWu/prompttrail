# PromptTrail

**Keep track of what changed your mind.**

PromptTrail is a terminal app for thinking through research questions and decisions with Claude Code and Codex. Ask either assistant or both, read their answers side by side, and write down your own view in the same timeline. The app is configured for chat, with Claude tools and Codex shell commands disabled.

I built it because I could always find what the assistants said, but I kept losing the thought that made me ask the next question.

**Plain text is a private note.** PromptTrail keeps it out of model requests. Live mode saves notes in plaintext on your machine. The offline demo forgets them on exit.

![Offline terminal demo. Two assistants disagree about a lab's publication expectations. The reader adds a note, previews a cross-review and drafts a follow-up.](assets/prompttrail.gif)

*Scripted offline demo · [View still screenshots and the walkthrough](docs/usage.md#follow-the-demo)*

## Try it offline

Use Node.js 24.24 or later and a terminal at least 76 columns by 18 rows. After installation the demo needs no network, accounts or API keys.

```sh
git clone https://github.com/RLungWu/prompttrail.git
cd prompttrail
npm ci
npm run focus
```

Type `/chats`, press Enter and select **Reviewing a claim** to try the example above.

| What you want to do | What to type |
| --- | --- |
| Keep a thought to yourself | `One student's record isn't a lab policy.` |
| Ask both independently | `/both What should I ask students?` |
| Follow up on one side | `/claude Give me one example.` or `/codex What am I missing?` |
| Invite one round of cross-review | `/discussion What evidence would change your mind?` |

Review both outgoing messages before approving an exchange. Press Esc to cancel. Type `/` to browse commands or `/exit` to quit.

## Use your own accounts

Install and sign in to the official [Claude Code](https://code.claude.com/docs/en/overview) and [Codex](https://developers.openai.com/codex/cli/) CLIs, then run `npm run focus:live`. **Sending uses your plan quota.** Each assistant keeps its own conversation. Reopen a saved discussion with `/chats` and continue when you're ready.

Live history is stored under `~/.prompttrail/sessions/`. The CLIs also maintain their own sessions. Read the [privacy guide](docs/privacy.md) before using sensitive material.

[Commands and shortcuts](docs/usage.md) · [Live setup and troubleshooting](docs/live-mode.md) · [MIT license](LICENSE)

## Feedback

Did a note change your next question? [Tell me about the workflow](https://github.com/RLungWu/prompttrail/issues) using a fictional example. Please leave out real transcripts, private notes, credentials and session IDs.
