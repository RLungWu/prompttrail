# Using PromptTrail

[Home](../README.md) · [Live mode](live-mode.md) · [Privacy](privacy.md)

## Follow the demo

Start `npm run focus`, enter `/chats` and open **Reviewing a claim**. The example is fictional. One assistant infers a publication target from a single graduate's experience. The other suggests checking the handbook and asking several students.

1. Type `One student's record isn't a lab policy.` and press Enter. The note appears across the timeline, outside both conversations.
2. Enter `/discussion What evidence would change your mind?`. Read the outgoing text in each column. Your question appears in both, along with the other side's most recent reply. The note stays out.
3. Press Enter to approve one round, or Esc to return to your custom question. In live mode, approval sends two real requests.
4. Draft `/both What should I ask students?` or address just one side. Each assistant keeps its own context. No further exchange happens automatically.

Offline replies are scripted and won't adapt to the wording. For a longer example, open **Choosing an advisor** and compare section 04 in the two panes.

![Two scripted responses, a private note and a follow-up addressed to Claude Code](../assets/timeline.png)

## Composer

Start with `/` in an empty draft. Type a prefix to filter, use Up or Down to select and Tab to complete. Esc dismisses the menu and leaves the draft intact. Completion alone sends nothing.

| Input | Effect |
| --- | --- |
| Plain text + Enter | Keep a private note in the current discussion. |
| `/claude`, `/codex` or `/both` followed by a space and text | Preview the recipient or recipients as you type. Enter submits the message and returns to note mode. |
| `/discussion` | Preview a critique of each side's latest complete reply. Both sides need a reply. |
| `/discussion` followed by a question | Replace the default critique instruction for both recipients. |
| `/new` | Start a blank pair with independent contexts. |
| `/chats` | Select a pair with Up/Down and Enter. Esc cancels. |
| `/notes` | Jump to the latest private note. Repeat to visit earlier notes. |
| `/split` or `/timeline` | Choose independent panes or the shared timeline. |
| `/exit` | Close the app and discard unsent drafts. Only live history persists. |

Ctrl+N adds a line. Use Left/Right, Backspace and Delete to edit. Pasted text follows the same rules as typed text. Check the recipient and the entire draft before pressing Enter, especially when pasting a multiline question. A misspelling such as `/codex1` becomes a note.

![Preview of two outgoing review requests, each labeled with its source and destination](../assets/review.png)

The preview shows the full text being shared, including Markdown syntax. Earlier questions and private notes are not automatically attached. A quoted reply may repeat information you gave the original assistant.

## Reading and navigation

The timeline preserves the order of questions, answers and notes. A blank column beside a turn means only the other assistant was addressed. Switch to split view to compare distant passages without moving the other pane.

| Key or gesture | Action |
| --- | --- |
| Tab outside menus | From the timeline, focus Codex. In split view, switch sides. |
| Up / Down | Scroll by one line. |
| Ctrl+U / Ctrl+D | Scroll half a page. |
| Page Up / Page Down | Scroll a page. On a MacBook try Fn+Up / Fn+Down. |
| Home / End | Jump to the start or follow the latest text. |
| Wheel or trackpad | In terminals with SGR mouse reporting, scroll the pane under the pointer in split view. |
| Ctrl+L / Ctrl+G / Ctrl+P | Toggle views, open the chat list or jump to a note. Use slash commands if another app intercepts these keys. |

Adjacent turns alternate colors. Headings, bold text, inline code, lists, quotes, fenced code and simple pipe tables are formatted for reading. Complex Markdown can appear as source text. Formatting does not rewrite saved messages.
