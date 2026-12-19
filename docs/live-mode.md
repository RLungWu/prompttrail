# Live mode

[Home](../README.md) · [Commands](usage.md) · [Privacy](privacy.md)

## Setup

Tested on macOS with iTerm2, Node.js 24.24, Claude Code 2.1.336 and Codex 0.179.0. Other combinations are unverified. The local history store checks POSIX ownership and permissions.

1. Install the official [Claude Code](https://code.claude.com/docs/en/overview) and [Codex](https://developers.openai.com/codex/cli/) clients. Sign in separately with your own Claude subscription and ChatGPT account.
2. From the terminal where you will run PromptTrail, check that the CLIs are on PATH and signed in. Keep account details out of screenshots.

   ```sh
   claude --version
   codex --version
   claude auth status
   codex login status
   ```

3. From the repository root, run `npm ci` once, then `npm run focus:live`. Look for **LIVE · Uses quota**. The app starts on a blank discussion.
4. Send a short question to one side first. Use `/both` when you want two independent requests. If you want to explore without sending anything, use `npm run focus` instead.

PromptTrail checks the selected CLI login on first use in each chat. It expects a first-party Claude subscription login or a ChatGPT login for Codex. It has no API key fallback. Check plan limits, credits and paid overage settings in your own accounts. A successful login does not establish the cost of a request.

## Continuing a conversation

Wait for replies to finish before using `/exit`. Restart with `npm run focus:live`, enter `/chats`, select a saved discussion and press Enter. Reading and adding notes do not call a model. A new addressed message resumes just that side using the saved Claude session ID or Codex thread ID.

Keep the same device, accounts, history root and working directories. The local snapshot lets you read the conversation even when a provider cannot resume it. Copying a snapshot alone cannot recreate the native sessions. PromptTrail does not send your saved transcript back to reconstruct missing context.

Each addressed side keeps its process open until exit. Switching chats does not cancel requests. Check for a response in the original chat before sending again.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Login or initialization fails | Check the selected CLI independently, its version and the account type. After resolving the problem, restart PromptTrail. |
| One side answers and the other fails | The two requests can finish independently. Check quota and delivery before deciding whether to ask the failed side again. PromptTrail does not automatically retry. |
| Claude reply withheld | The client returned a reminder without a reliable answer. The affected reply cannot be shared through cross-review. Start a fresh pair if the problem persists. |
| A request times out or a saved turn says interrupted | Delivery is uncertain. A partial answer can remain visible. Check before resubmitting. |
| Saved chat is missing | Check that you opened live mode with the same history root. Empty chats and unsent drafts are temporary. Check for skipped or unreadable history warnings. |
| Save fails | Keep the session open. Check available disk space, directory ownership and permissions. Avoid editing one discussion in two terminals. An initial save failure holds the draft before sending. A later failure can leave the disk copy behind the screen. |
| Native session cannot resume | Keep the local record for reading. Use `/new` for a fresh pair if the native history is unavailable. |

## Development

Run `npm run typecheck` and `npm test` from the repository root. Tests use synthetic inputs and temporary directories. For a separate manual trial, see [isolating local history](privacy.md#isolating-local-history).
