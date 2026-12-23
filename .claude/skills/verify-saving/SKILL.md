---
name: verify-saving
description: Formal check that no edit is lost when Stadium Studio saves a project or switches to another one. Use before and after any change to src/storage/library.ts, to replace, install, edit, preview, endPreview, settled, copyProject or confirmAction in src/app/store.ts, to src/storage/documents.ts, to Library or ProjectName in src/ui/Projects.ts, or to the autosave preference, and when someone reports lost work or a wrong "Saved" label.
---

# Verify saving

The promise: **your latest work is never thrown away unless you agree to it.** If it breaks, someone loses design work with no warning and no way back, because opening a project also clears undo.

Saving is asynchronous. An edit, an autosave, a manual save, a project switch and a refused write can meet in any order. `verification/saving/Saving.tla` is a TLA+ model of those orders, and the TLC checker tries all of them up to a bound. A second step then drives the real `src/storage/library.ts` through every step of four small models and compares the two after each step, so the model cannot drift from the code unnoticed.

## Does my change need this?

Look at what changed since the sync commit:

```sh
git diff 5fc7c98 -- src/storage/library.ts src/storage/documents.ts src/app/store.ts src/ui/Projects.ts src/ui/preferences.ts
```

Run the check if the diff touches anything in this table. Changes to other functions in those files do not need it.

| Code | In `Saving.tla` |
| --- | --- |
| `save` in `library.ts` | `Save` with `Kept`, then `WriteIsStored` or `WriteIsRefused`, then `SaveReturns` |
| `turn`, the semaphore in `library.ts` that lets one save go to storage at a time | `jobs` and `head` |
| `autoSave` in `library.ts`: the 630 ms timer and the preference switch | `timer`, `TimerFires`, `ToggleAutosave` |
| `openProject` in `library.ts` | `Open`, `Show`, the `"open"` case of `SaveReturns`, `CardReturns` |
| `saveCopy` in `library.ts` | `SaveCopy`, `ShowCopy`, the `"copy"` case of `SaveReturns` |
| `projectById` and `openStored` in `library.ts` | `OpenStored`, `ReadReturns`, and `Waiting` for the read that waits for `turn` |
| The order in which `library.ts` uses `get` and `put` of `Documents` | `reads`, `behind`, `Sent`, `InStore`, `Late`, `ReadsFirst` |
| `replace` in `store.ts`: `revision`, `dirty`, `status`, `dialog` | `Show`, `ShowCopy` |
| `edit` and `install` in `store.ts`: the same fields | `Edit` |
| `copyProject` in `store.ts` | `NewId` |
| `confirmAction` in `store.ts`, as `openProject` uses it | `asked`, `LeaveWithoutSaving`, `Stay` |
| `preview`, `endPreview` and `settled` in `store.ts`, as a drag in `Shape.ts` uses them | `drag`, `Drag`, `CancelDrag`, `Kept` |

**Sync commit: `5fc7c98`.** The rewrite in Effect came after it. The check passed on the rewritten `library.ts` with the model unchanged. The model was last confirmed against the code at this commit with the `drag` repair below on top: `settled` in `store.ts`, and its two uses in `library.ts`. Until the sync commit names a commit that holds that repair, the diff above shows it too. Move the commit forward, here and in the command above, only after you have confirmed that the model describes the code at the new commit: the check passes, and you have read the diff against the table.

## Run it

```sh
bun run verify:saving
```

It takes about 35 seconds. It needs Java 11 or later on the path, or mise, which then supplies Java 21. The first run downloads TLA+ tools 1.7.4 into `node_modules/.cache/saving` and checks its hash.

A good run ends with `Nothing new. 0 known findings still open.` and exits 0. The lines mean:

- `ok`: a rule holds, a repair is still needed, a deliberate mistake was caught, or the code matched the model.
- `known`: a bug that the code has today, with the shortest steps to it. There are none now. See below for how one gets listed.
- `FAIL`: something new. The exit code is 1, and the working files stay in `node_modules/.cache/saving/run-*`.

Read every result of the model with the pstack `/statechart` skill, on `verification/saving/Saving.tla` with the `Saving.cfg` beside it. It gives each broken rule as its shortest path in plain words, and the chart when the rules hold.

## The rules

| Rule | In plain words |
| --- | --- |
| `NothingIsLost` | Your latest work is on screen, stored, being stored, or left behind because you said so. |
| `SavedIsTrue` | When the app shows "Saved", or lets you leave without asking, the design as your edits made it is stored. A drag that is still going on is not an edit. |
| `AutosaveCatchesUp` | With autosave on, a change is always waiting to be saved, or the app says that saving failed. |

## Repairs the check guards

The first run of this check found four bugs in `library.ts`, and the shape editor later brought a fifth. All five are repaired in the code, and `Fixed` in `Saving.cfg` names them. Each run shows that the model still breaks a rule without each repair (`ok … needs the repair`), and the replay fails if a repair leaves the code. `src/tests/library.test.ts` holds one plain test for each.

| Name | What went wrong | The repair in the code |
| --- | --- | --- |
| `open` | You create, import or open a project while the current one has unsaved changes. An edit made during that save was dropped. | `openProject` calls itself again after a successful save, so it saves a newer edit first. |
| `copy` | You save a copy. An edit made while the original was saved was dropped. | `saveCopy` reads `current().project` after the save. |
| `card` | With autosave off you open a stored project and edit it at once. It was marked as saved, so you could leave it without a warning. | `show` sets `Saved` only if `revision` has not changed since `replace`. |
| `reopen` | You open the same stored project twice, such as with a double click, and edit between the two. The second one put the old version back and stored it. | `openProject` and `show` do nothing if that project is on screen. `projectById` waits for its turn after the saves before it reads. |
| `drag` | You save, or autosave runs, while you drag a point in the shape editor. The dragged design was stored. If you then pressed Escape, the screen showed the old design and "Saved" while storage held the other one. A copy saved during a drag took the dragged design too. | `save` and `saveCopy` read `settled()`, which is the design without the drag. |

A new bug that you report and do not fix becomes a known finding: give it a name, model its repair behind that name in `Fixed`, add it to `findings` in `check.mjs`, and leave the name out of `Fixed` in `Saving.cfg` until the code is repaired. Never hide a finding in the model.

## When it fails

1. **"The code and the model differ after: …"** The steps are the order in which the real code was driven. `-` is the model and `+` is the code.
   - If you did not mean to change that behavior, you have found a bug in your change. Fix the code.
   - If you did mean it, change the model to match, as below. The rules then decide whether the new behavior is safe.
2. **"… breaks in a way that is not a known finding"** The model has a path to lost work. Follow the steps in the code, one `yield*` that waits at a time.
   - If the code can do every step in that order, it is a real bug. Report it with the steps. Add a replay of it before you change the code.
   - If one step is impossible, the model is wrong. Name the rule that forbids it (for example, IndexedDB runs reads and writes in the order they were issued), then correct the action.
   - "The model has storage answer a later request first" is this case: the replay's stand-in for IndexedDB answers in the order it was asked, and the model asked for another order. Correct `behind` or the place of the read in `reads`. Never weaken a rule or add a condition only to make a failure go away.
3. **"… does not catch the mistake"** or **"no longer shows in the model"** Your edit to the model hid something. A rule that cannot fail proves nothing, so undo the edit or repair it.

## Change the model with the code

- One action is one piece of code up to the next `yield*` that waits for storage or for a turn. A new one means a new action, and everything after it must be able to see edits made in between.
- When a save returns, its caller runs on before the next save that waits for `turn` goes to storage, and before `projectById` goes on. A new `get` or `put` after such a `yield*` needs its place in that order, in `Show` or `SaveReturns`.
- Anything new that stores the project or makes a copy of it reads `settled()`, not `current().project`, and is `Kept` in the model. During a drag the two differ.
- A new way to leave a project needs its own action in `Next`, a case in `act` in `replay.test.ts`, and words in `check.mjs`.
- A new field that decides whether work is safe goes into the model, and into both `code` and `model` in `replay.test.ts`.
- For each new guard, add a deliberate mistake to `Break` and to the list in `check.mjs`, and see it fail.

## Scope

- Rules are checked for up to 3 edits, 2 project switches, 1 refused write and 1 autosave switch, with Save pressed while at most 2 saves wait, and with a drag started or cancelled at any point: 3,587,794 states.
- The replay covers every step of four small models, 21,154 steps in all: 2 edits, 1 project switch and 1 refused write; 1 edit and 2 project switches; 1 edit, 1 project switch and 1 autosave switch with 2 saves waiting; 1 edit and 1 project switch with drags. Each runs with autosave on and off at the start. `Saving.cfg` itself has `Drags = FALSE`, to keep its chart readable.
- A drag is one design, `Draft`, however far the point has moved. Letting go of the point is an `Edit`. Exporting a project file during a drag is not covered.
- The model assumes that an edit can happen during a save. Open dialogs block most edits, but importing a file opens none, and a dialog can be closed while the save runs.
- The model assumes that storage answers reads in the order they were asked, as it does for a read after a write. Two reads with no write between them can run at the same time in a browser.
- Not covered: closing or hiding the tab, two tabs at once, the first load, deleting a project, undo and redo (they count as edits), the content of files, and IndexedDB itself. The replay replaces it with a stand-in that answers in the order it was asked.
