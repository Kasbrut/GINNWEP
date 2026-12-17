# Chatbot rewrite plan

Ground-up rewrite of the chatbot feature on the post-#263 architecture. Companion doc: `chatbot-legacy-reference.md` (legacy behavior, SDK v2 contract, backend ground truth, decisions log). Legacy source: commit `81967420`. SDK is the primary source of truth; tickets second.

## Scope

ChatGPT-style multi-conversation assistant in the client app: conversation list + active thread, streaming replies, image attachments, edit/retry, rename, server-side search, bulk delete, Centrifugo realtime sync. Streaming only (sync endpoints unused). Web only.

## Module layout (mirrors `apps/client/src/modules/chat`)

```
apps/client/src/routes/(private)/chatbot/route.tsx   — validateSearch: { conversationId?: string }
apps/client/src/modules/chatbot/
  components/
    conversation-list/        — list (infinite), row + overflow menu (rename/delete/select),
                                search field (server search, snippets), new-chat button,
                                bulk-selection bar, rename + delete dialogs
    thread/                   — thread container + header (title, live rename), empty states,
                                unavailable state (llm_not_configured)
    messages/                 — message list on message-scroller, message row (bubble/marker),
                                markdown (Streamdown), image attachments + preview dialog,
                                message actions (copy/edit/retry), inline stream error + retry
    message-composer/         — textarea composer, attachment strip (attachment primitive +
                                use-upload), send/stop swap, edit mode banner
  data/query-options.ts       — conversations (infinite), conversation by-id, search (infinite),
                                connection token, subscription token
  data/                       — mutation hooks (create/rename/delete), realtime hook, stream hook
  lib/                        — stream pipeline, cache write/patch helpers, event handling
  translations/               — chatbot namespace, en.json + it.json + registration
```

Folder split follows need, not symmetry — collapse folders that would hold one file (architecture.md: no one-file folders, split at ~300-450 lines).

## Data layer

- **Query keys** (`apps/client/src/lib/query-keys.ts`), hierarchical like chat's:
  - `['chatbot', 'conversations', 'list']` (infinite list)
  - `['chatbot', 'conversations', 'list', 'search', query]`
  - `['chatbot', 'conversations', 'by-id', id]` — get-conversation caches `{ conversation, messages }` in one entry (one fetch, one invalidation unit)
  - `['chatbot', 'connection-token']`, `['chatbot', 'conversation-subscription-token', id]`
- `queryOptions`/`infiniteQueryOptions` factories in `data/query-options.ts` (#262 pattern); `skipToken` when no conversation selected; `signal` forwarded on lists/search/get.
- Mutations per sdk.md: single-object args, smallest-prefix invalidation, optimistic writes with snapshot/rollback where UX needs them.
- Limits derived from SDK, never literals: `imageAssetIds` max from `zChatbotSendMessageData` introspection, upload size/MIME from `ASSET_SCOPE_CONFIG[AssetScope.ChatbotImage]`, delete batch max from `zChatbotDeleteConversationData`, search min/max from `zChatbotSearchConversationsData`.

## Streaming (lib/stream + thread stream hook)

- Pipeline: `chatbotStreamMessage|EditMessage|RetryMessage({ body, parseAs: 'stream', signal })` → `parseJsonEventStream({ stream, schema: uiMessageChunkSchema })` → unwrap parse results → `readUIMessageStream` → accumulating text. `ai` package re-added for these utilities only (no `useChat` — see decisions log in the reference doc).
- One active stream per conversation, owned by a hook holding `AbortController` + status (`idle | streaming | error`); abort on conversation switch/unmount (backend keeps the user message, discards partial text — inherently safe).
- Send flow: optimistic user-message cache write (temp id) → stream → streaming assistant text rendered from hook state keyed by the `start` frame's message id → on `message:created` events (user + assistant), reconcile by id (replace temp user message; drop streaming state once the assistant event lands). No polling; `[DONE]` alone is not treated as proof of persistence.
- Edit/retry flow: optimistic rewind cache write (snapshot → truncate after pivot / drop last assistant) → stream regenerated reply → events (`message:deleted` + `message:created`) confirm; on stream failure, roll back the snapshot (backend guarantees the conversation is untouched).
- Stop: `controller.abort()`; keep the persisted user message, drop the partial assistant text (matches backend persistence).
- Errors: `{ type: 'error', errorText }` frame or transport failure → inline error row under the last message with a retry affordance (reference-product pattern); 503 `llm_not_configured` → dedicated unavailable state; 409 `message_not_editable` → toast + refetch (refreshes `canEdit`/`canRetry`).

## Realtime (data/use-chatbot-realtime)

- Own Centrifuge client (chatbot mints its own connection token; separate from chat's), mirroring chat's implementation: `getToken` callbacks re-fetch the token factories (15-min TTLs), personal channel always subscribed while the route is mounted, conversation channel subscribed while viewing.
- Event → cache mapping (typed boundary in lib/, payloads parsed defensively — SDK doesn't type them):
  - `conversation:created` → prepend to list cache
  - `conversation:renamed` → patch title in list + by-id (sole auto-title signal)
  - `conversation:updated` → patch `updatedAt` + resort (ordering is `updatedAt DESC, id DESC`)
  - `conversation:deleted` → remove from caches; navigate to empty state if open
  - `message:created` → append into by-id cache, dedupe by id (sender receives own events)
  - `message:deleted` → remove by id
- Delivery is best-effort: refetch active queries on reconnect; invalidation stays the fallback for any gap.

## Conversation list

- Infinite cursor list (default page size from SDK), ordered by activity; skeleton/error/empty states.
- Search: server-side (`chatbotSearchConversations`) activated at ≥3 chars, debounced; results show title + `matchedMessage` snippet (null for title-only matches). No client-side filtering, no date filter.
- New chat: `chatbotCreateConversation` without title → navigate; title arrives live via `conversation:renamed` after the first textual reply.
- Rename: overflow menu → dialog, `chatbotUpdateConversation` (does not reorder).
- Delete: overflow menu single delete + multi-select bulk (max from schema), confirm dialogs; all-or-nothing failure surfaced as a comprehensible error.

## Thread + composer

- Rendering: `MessageScrollerProvider` keyed by conversation (`autoScroll`, edge threshold, scroller button) — sticky-bottom follow during streaming, disengage on scroll-up; `Message`/`Bubble` composition per chat's `message/bubble.tsx`; `Marker` for date separators; no system-message UI (role never occurs).
- Markdown: Streamdown (re-added dep), animated only for the actively streaming message, chatbot-local component + css as in legacy.
- Message actions: assistant → copy + retry (`canRetry`); user → copy + edit (`canEdit`); hidden while that reply streams; disabled affordances driven by the server booleans only.
- Images: render from signed URLs (variants for thumbnails), refetch conversation once on image load error (URLs expire in 15 min), preview dialog; purged assets (`image: null`) get a placeholder.
- Composer: textarea (Enter sends, Shift+Enter newline), send ⇄ stop swap while streaming, send disabled during active generation (client courtesy — backend doesn't enforce); image-only sends allowed (backend permits empty content with images); edit mode replaces composer content with tri-state image handling (keep/remove/replace); drafts per conversation in local state.
- Uploads: `use-upload` + `attachment` primitive; presign via `assetsCreateAssets` with `AssetScope.ChatbotImage` (chat's `draft-uploads.ts` is the model).

## Translations

Module-owned `chatbot` namespace (`translations/` + registration like chat's `chat-translations.ts`); legacy `client:chatbot.*` keys are removed from the route bundle and rewritten in the new namespace; both locales in parity.

## Dependencies

Re-add to `apps/client`: `ai` (stream parsing utilities), `streamdown` (+ styles import). Do not re-add `@base-ui/react` unless a concrete need appears. No sdk `./client` export.

## Delivery phases (each ends compiling; `pnpm validate` at the end, `pnpm i18n:validate` on translation changes)

1. **Foundations** — directory route + search param, nav entry, query keys, query-options factories, translations skeleton.
2. **Conversation list** — list/search/create/rename/delete/bulk with dialogs and states.
3. **Thread read path** — message list on scroller primitives, markdown, images, empty/unavailable states.
4. **Composer + uploads** — attachment primitive, drafts, validation states.
5. **Streaming** — send/edit/retry/stop, optimistic writes + rollback, inline errors.
6. **Realtime** — Centrifuge client, event reconciliation, dedupe, reconnect refetch.
7. **Hardening** — verify pass against the acceptance criteria (both tickets), rules review, full validation.
