# PromptTrail

Ask Claude Code and Codex a question side by side. Write down what you think before either assistant hears from you again.

PromptTrail is an experimental terminal app. I built it to keep track of what changed my mind during a long conversation. **Plain text is a private note.** A recipient command sends a message. The assistants have separate conversations until you choose to share a reply.

![Offline demo showing two answers, a private note and a follow-up addressed only to Claude Code](assets/timeline.png)

*Offline demo with scripted replies. The note stays private while the next question goes to Claude Code.*

## Try it offline

Tested on macOS with iTerm2 and Node.js 24.24. Use a terminal at least 76 columns wide and 18 rows tall. After installing dependencies, the demo runs without accounts, API keys or network access.

```sh
git clone https://github.com/RLungWu/prompttrail.git
cd prompttrail
npm ci
npm run focus
```

The demo opens with two scripted answers about choosing a PhD advisor. Compare section 04 on both sides. Try entering these lines one at a time.

```text
One student's publication record might not tell me what the lab requires.
/codex What evidence would settle this?
/discussion Which assumption should I check with a current student?
```

The first line stays in your notes. The second goes to the right pane. Wait for both replies to finish before entering the third line. The third opens a preview of both outgoing messages. Press Enter to approve one exchange or Esc to go back. Demo replies are fixed and disappear on exit.

## Try Focus Mode

| Command | Behavior |
| --- | --- |
| `npm run focus` | Offline demo with fictional conversations and scripted replies |
| `npm run focus:live` | Real Claude Code and Codex replies. Live chats and notes autosave locally. Sending uses quota. |

### Quick reference

| Input | Action |
| --- | --- |
| Plain text | Add a private note. Ctrl+N inserts a newline. |
| `/claude`, `/codex`, `/both` + message | Address one side or both. |
| `/discussion` + optional question | Preview one round of cross-review. |
| `/new`, `/chats` | Start or switch conversations. |
| `/notes` | Jump through private notes, newest first. |
| `/split`, `/timeline` | Switch between independent scrolling and a shared timeline. |
| `/exit` | Close the app. Drafts and offline sessions are discarded. |

### Commands and reading

Start an empty draft with `/` to browse commands. Type a prefix to filter, use Up/Down to select and Tab to complete. Esc dismisses suggestions without clearing the draft. Outside the menu, Tab still switches panes. Completing a command spends no quota.

Both reading modes format headings, bold text, inline code, lists, block quotes, fenced code and simple pipe tables. Try the offline demo to see the section headings. Markdown formatting is for display. The stored text, input and exchange preview keep their original syntax.

After both sides reply, enter `/discussion Which assumptions do these answers share, and what question would test them?` to give both reviewers the same instruction. Each sees the other side’s latest reply. Check both outgoing messages before pressing Enter again to approve one round. Esc returns a custom question for editing. Bare `/discussion` uses the default critique. Offline replies remain scripted.

![Discussion preview showing each destination, the question and the quoted reply before approval](assets/review.png)

### Live mode · experimental

Install the official [Claude Code](https://code.claude.com/docs/en/overview) and [Codex](https://developers.openai.com/codex/cli/) clients. Sign in with your own account in each CLI, then run `npm run focus:live`. PromptTrail does not provide a login service or import your web conversations. See [Claude Code authentication terms](https://code.claude.com/docs/en/legal-and-compliance) and [Codex authentication](https://developers.openai.com/codex/auth/).

Tested with Claude Code 2.1.336 and Codex 0.179.0. **Live messages go to the selected providers and use your plan.** The integration uses the `claude` and `codex` commands on PATH. It checks login on first use of each side in a chat. No API key fallback is provided. Check your own usage limits and paid overage settings before sending.

1. Write a private thought and press Enter. No model starts for notes or local commands.
2. Try `/both What makes a good research question?` to start two independent streams. Follow up with `/claude Give me one example.` or `/codex Which assumption should I test?`. The entire message after the prefix goes to the selected provider, including pasted lines. Check the recipient before pressing Enter.
3. Use `/discussion` after both replies finish. Preview the two review requests. Enter approves both and spends quota on each side. Esc cancels. No notes are attached.
4. Use `/new` for a fresh pair and `/chats` to return to a running pair. Each addressed side keeps a separate CLI process until exit. Requests can finish in the background. If one side fails, the other may still complete. PromptTrail does not retry. Check login or quota before starting a fresh chat.
5. Wait for replies to finish, then use `/exit`. Restart with `npm run focus:live`, enter `/chats`, select the saved chat below the fresh one and press Enter. Reading and adding notes require no model call. Sending a new message resumes only the addressed side using its original native ID.

### Live history and reading

To isolate a test, set `PROMPTTRAIL_HOME` to the same absolute, owner-only directory for both launches. This changes PromptTrail storage and working directories only. Native CLI accounts and their own history remain separate.

PromptTrail saves submitted messages, replies, timeline order, private notes and native session IDs in **plaintext** at `~/.prompttrail/sessions/<uuid>/session.json`. Treat the whole folder as private. Drafts and empty chats are temporary. Directories use owner-only permissions and writes replace the snapshot atomically. Use one writer per chat. A failed initial save holds the draft. If a later save fails, keep the window open and check the warning before leaving.

Native clients also retain their own sessions. Keep the same account, device and stable working directories under `~/.prompttrail/work/`. Copying a JSON file alone cannot restore provider context. Interrupted turns may be incomplete and never replay automatically. An unavailable native session leaves local history readable. Earlier ephemeral runs cannot be recovered.

Use `/split` to compare long answers. Tab from the timeline focuses Codex. In split view, Tab toggles the active column. Point at either column and scroll in a terminal with SGR mouse reporting, or use Ctrl+U / Ctrl+D for half a page, Page Up / Page Down for a page, and End to follow new text. The timeline scrolls both sides together. Adjacent turns alternate colors and wrapped lines keep the turn color.

## Feedback and development

Did a private note change your next question? [Share feedback](https://github.com/RLungWu/prompttrail/issues) about the workflow. Please use fictional examples in bug reports and omit private notes, transcripts, credentials and session IDs.

Run `npm run typecheck` and `npm test` for offline verification. The tests use synthetic data and temporary directories.

## License

[MIT](LICENSE). PromptTrail is an independent project. The official clients and services have their own terms.
