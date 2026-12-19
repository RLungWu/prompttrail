# Using PromptTrail

[Home](../README.md) · [Live mode](live-mode.md) · [Privacy](privacy.md)

## Follow the demo

Run `npm run focus`. The fictional **Reviewing a claim** example opens with the same question in both panes. One answer treats a student's publication record as a lab requirement. The other asks for the handbook.

1. Enter `I thought two papers were required. Now I want to check the actual rule.` as a private note. It appears across the timeline.
2. Enter `/discussion Is one student enough evidence?`. Each preview includes your question and the other assistant's reply. Your note stays out.

![Both outgoing requests ask whether one student's experience is enough evidence. Neither includes the private note.](../assets/review.png)

3. Press Enter to approve one round. The scripted Claude response revises its earlier claim. In live mode, approval sends two real requests. Esc lets you revise a custom question before sending.
4. Enter `/notes` to revisit your thought. Draft `/both Where is the rule written?` to ask for evidence rather than an estimate.

![Claude revises its claim. The reader's earlier note appears above the follow-up asking where the rule is written.](../assets/timeline.png)

Offline replies are scripted. For a longer example, enter `/chats`, select **Choosing an advisor** and compare section 04 in the two panes.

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
