# Store-backed inputs

**Mandatory.** This is the third thing a new app gets wrong after the design
system and the sync rules, and it is the one no capture can see. Khaled's app hit
it on its first form (#240).

## The rule

**A text field that writes through to a store keeps what the user typed in its
own state and renders that while it is being edited.** It writes through on every
change as before, unawaited, and reconciles from the store on blur.

One component does this: `StoreField` (in `src/ui` here, `components/ui` once the
folder move lands). Every field that writes to a store is that component — a
field that re-implements it rediscovers the defect on its first slow write.

```tsx
const [draft, setDraft] = useState<string | null>(null); // null = show the store
const shown = draft ?? value;
<TextInput
  value={shown}
  onChangeText={(text) => { setDraft(text); onChangeText?.(text); }}
  onBlur={(event) => { setDraft(null); onBlur?.(event); }}
/>
```

Three properties, and each is load-bearing:

- **Nothing typed → follow the store.** A unit switch, a reload, another screen's
  write: the field shows the new value, because `draft` is null.
- **Something typed → hold it.** The store's answer to that keystroke arrives one
  or more renders later, and it is older than what the user has typed. It must not
  paint over the field.
- **Blur → reconcile.** The store is the source of truth. If the write failed, the
  field snaps back to what was saved, which is the only honest thing it can show.

## Why — the failure that produced this

A field rendered straight from the store cannot hold a keystroke. On the workout
screen the weight field read from the persisted set, `onSetFieldChange` fired
`void run(() => repository.updateSet(...))` per character, and each write resolved
with a detail read from *before* the next character. Typing 80 left the field
reading 0, then empty, then 1 across retries, and the same shape emptied
`custom-exercise-name` and `template-title` while they were being typed.

The store was fine the whole time. That is the point: **no capture leg and no log
can tell a store defect from a binding defect.** The frame shows a field with the
wrong text and the log shows no error, because nothing failed — the field was
simply rendering an answer to a question the user had already moved past. The
only instrument that sees it is a test that types without awaiting.

## The test that sees it

Two keystrokes, the second fired before the first write lands, asserting **both**
the field and the store:

```ts
fireEvent.change(field, { target: { value: '8' } });
fireEvent.change(field, { target: { value: '80' } });
expect(field.value).toBe('80');                       // the field held the keystroke
await waitFor(async () => expect((await repo.getWorkout(id)).sets[0].weightKg).toBe(80));
```

Both halves or neither: a field that holds the draft while the store saves
something else would pass a field-only assertion, which is the same class of lie
as a green suite that never opens a connection.

## What else follows from it

- **Never re-read the store to "fix" a stale field**, and never delay before
  reading. That is the same defect with a longer fuse.
- **A read issued after an enqueued write must wait for the queue.** The field
  primitive covers the keystroke in flight; the read path covers the screen's next
  render. Both are needed, and the repository boundary is where the second one
  belongs.
- **Read-your-writes at the repository boundary**, so a screen's read cannot
  overtake a write the user already caused.
- The field primitive carries the class layer, not an inline colour: it is a
  primitive, and the design-system rule applies to it like any other.
