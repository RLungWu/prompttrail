# PromptTrail

**Keep track of what changed your mind.**

PromptTrail is a terminal app for thinking through research questions and decisions with Claude Code and Codex. Ask either assistant or both, read their answers side by side, and write down your own view in the same timeline. The app is configured for chat, with Claude tools and Codex shell commands disabled.

I built it because I could always find what the assistants said, but I kept losing the thought that made me ask the next question.

**Plain text is a private note.** PromptTrail keeps it out of model requests. Live mode saves notes in plaintext on your machine. The offline demo forgets them on exit.

![Offline terminal demo. Two assistants disagree about a lab's publication expectations. After a cross-review, one assistant retracts its inference. The reader returns to a note and asks where the rule is written.](assets/prompttrail.gif)

*Scripted offline demo · [View still screenshots and the walkthrough](docs/usage.md#follow-the-demo)*

## Try it offline

**Experimental.** Tested on macOS with iTerm2 and Node.js 24.24. A reader also reported completing the offline walkthrough on Linux with Node.js 22. Live mode on Linux remains unverified.

For the tested setup, use Node.js 24.24 or later and a terminal at least 76 columns by 18 rows. After installation the demo needs no network, accounts or API keys.

```sh
git clone https://github.com/RLungWu/prompttrail.git
cd prompttrail
npm ci
npm run focus
```

The demo opens on **Reviewing a claim**. Both sides get the same question. Does one student publishing twice mean the lab requires two papers a year?

| What you want to do | What to type |
| --- | --- |
| Record a private thought | `I thought two papers were required. Now I want to check the actual rule.` |
| Ask each side to review the other | `/discussion Is one student enough evidence?` |
| Return to your note | `/notes` |
| Ask both independently | `/both Where is the rule written?` |
| Follow up on one side | `/claude What would you ask the advisor?` or `/codex What am I missing?` |

Check both messages in the review preview. Press Enter to approve one round or Esc to cancel. Type `/` to browse commands or `/exit` to quit.

## Use your own accounts

Install and sign in to the official [Claude Code](https://code.claude.com/docs/en/overview) and [Codex](https://developers.openai.com/codex/cli/) CLIs, then run `npm run focus:live`. **Sending uses your plan quota.** Each assistant keeps its own conversation. Reopen a saved discussion with `/chats` and continue when you're ready.

Live history is stored under `~/.prompttrail/sessions/`. The CLIs also maintain their own sessions. Read the [privacy guide](docs/privacy.md) before using sensitive material.

[Commands and shortcuts](docs/usage.md) · [Live setup and troubleshooting](docs/live-mode.md) · [MIT license](LICENSE)

## Feedback

Did a note change your next question? [Tell me about the workflow](https://github.com/RLungWu/prompttrail/issues) using a fictional example. Please leave out real transcripts, private notes, credentials and session IDs.
