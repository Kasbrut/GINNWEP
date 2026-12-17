# Chatbot legacy implementation reference

The original chatbot implementation was removed when `staging` (post-#263 chat refactor) was merged into this branch. The full source lives at commit `81967420` (`git show 81967420:apps/client/src/modules/chatbot/...`). This document captures what it did and how, as the reference for the ground-up rewrite.

The rewrite must follow the post-#263 chat module structure (`apps/client/src/modules/chat/`), use the shadcn chat primitives in `packages/ui/src/ui/`, and treat the generated SDK (v2) as the primary source of truth — tickets second.

## Feature inventory (UX to preserve, subject to the new ticket)

- ChatGPT-style layout: conversation list sidebar + active thread + composer at the bottom.
- Conversation list: infinite scroll (cursor pagination, 30/page), text search + date-range filter, per-row context menu, multi-select mode (max 100) with bulk delete (all-or-nothing on the backend), delete confirm dialogs, loading skeletons / error / empty states, untitled fallback label.
- New conversation: created empty (no title); title auto-derived by the backend after the first message.
- Thread: full history load on open (only "live" messages — edit/retry rewinds discard the rest), date separators, grouped consecutive messages, system notices, empty state, scroll-to-bottom button.
- Send: optimistic local user message + streaming assistant reply token-by-token (SSE). Stop button aborts the stream; the partially-persisted state is reconciled from the server afterwards.
- Edit: only own user messages; optimistic rewind (that message and everything after truncated locally), regenerated reply streams in; rewind applies server-side only on a successful new reply.
- Retry: regenerates the last assistant reply from the same user turn.
- Images: up to 4 per message, jpeg/png/webp, 5MB each, uploaded via asset module with scope `chatbot_image`, ids passed as `imageAssetIds`. Rendered from short-lived signed URLs; on image load error, refresh via conversation refetch. Preview dialog on click.
- Message actions (visible only when not streaming): copy (toast feedback), edit, retry.
- Markdown rendering with animated streaming text (see below).
- Draft persistence per conversation (local state keyed by conversation id).
- Per-conversation isolation: history, draft, and active stream state are independent per conversation.

## Architecture (legacy)

- `routes/(private)/chatbot.tsx` — route with optional `conversationId` search param (zod). Navigation via `navigate({ to: Route.fullPath, search: { conversationId } })`.
- `components/chatbot-screen.tsx` — single big orchestrator: React Query fetches, local optimistic message state (`setLocalMessages` keyed by conversation), drafts, AbortController for the active stream, edit mode, stream errors, image uploads, post-stream reconciliation. This monolith is the main thing the rewrite decomposes (mirror chat's feature folders instead).
- `components/chatbot-messages.tsx` — VirtualList-based message list (the rewrite replaces this with the `message-scroller` primitive).
- `components/chatbot-composer.tsx` — textarea + image attachment strip + upload progress (the rewrite rebuilds on the `attachment` primitive + `use-upload`).
- `components/chatbot-conversation-list.tsx` — VirtualList + search field + multi-select.
- `components/chatbot-markdown.tsx` / `.css` — Streamdown wrapper (see Markdown).
- `data/` — `use-chatbot-conversations` (useInfiniteQuery), `use-chatbot-conversation` (useQuery, disabled until id), `use-chatbot-mutations` (create/delete conversation). Rewrite: `data/query-options.ts` with the queryOptions factory pattern like chat.
- `lib/stream.ts`, `lib/messages.ts`, `lib/assets.ts` — see below.

## Streaming protocol (legacy, against SDK v1.0.268)

- Raw `client.post<ReadableStream<Uint8Array>>` (via a `packages/sdk/src/client.ts` re-export + `./client` package export added by this branch — both removed with the merge) with `parseAs: 'stream'`, `responseStyle: 'data'`, abort `signal`.
- Endpoints: `/chatbot/stream-message` (`{conversationId, content, imageAssetIds}`), `/chatbot/stream-edit-message` (`{messageId, content, imageAssetIds}`), `/chatbot/stream-retry-message` (`{conversationId}`).
- Frames parsed with `parseJsonEventStream` + `uiMessageChunkSchema` from the `ai` package (Data Stream Protocol). Frame types handled: `start`, `text-start` (carries the persisted assistant message id — the stream id equals the persisted record id), `text-delta` (append to local content), `text-end`, `finish`, `error`.
- Stop: `controller.abort()`; composer swaps send→stop while streaming.
- After the stream ends/aborts/fails: reconciliation polling — refetch the conversation up to 5 attempts, 300ms apart, until the persisted message shows up, then drop the local optimistic copies. (This existed because there was no realtime push; the Centrifugo ticket replaces it with `message:created`/`message:deleted` events.)
- The ticket suggests evaluating the AI SDK's `useChat()` for the rewrite.

## SDK surface used (v1 names — re-verify everything against v2 generated source)

- `chatbotListConversations({ body: { cursor, limit }, signal })` → pages with `meta.nextCursor` (null = end), stable `meta.total`.
- `chatbotGetConversation({ body: { data: { conversationId } }, signal })` → `{ conversation, messages }` (oldest first, live messages only).
- `chatbotCreateConversation({ body })`, `chatbotDeleteConversation({ body: { ids } })` (bulk ≤100, all-or-nothing).
- Types: `ChatbotMessage`, `ChatbotConversation`, `ChatbotStream*Data`.
- Assets: legacy wrapped `createChatAsset` from `@/modules/chat/lib/conversation` with type `chatbot_image` and hardcoded limits (4 images / 5MB / jpeg-png-webp in `lib/assets.ts`). Post-#263: presign via `assetsCreateAssets` (see chat's `message-composer/draft-uploads.ts`) and derive limits from `@repo/sdk/asset-constants` (`ASSET_SCOPE_CONFIG[AssetScope.ChatbotImage]`: 5MB, jpeg/png/webp, private, variants original/thumbnail-128/small-480/medium-1024/large-1920) and from the zod schemas (`imageAssetIds` max 4) — never literals.

### SDK v2.0.1 confirmed surface (verified against generated source)

- Full generated chatbot module: `chatbotCreateConversation` (optional `title`), `chatbotListConversations` (cursor, limit 1-100 default 20), `chatbotSearchConversations` (NEW — `query` 3-100 chars, returns `matchedMessage` snippet or null for title-only match), `chatbotGetConversation`, `chatbotUpdateConversation` (NEW — rename, title 1-200), `chatbotDeleteConversation` (ids 1-100, all-or-nothing), sync `chatbotSendMessage`/`chatbotEditMessage`/`chatbotRetryMessage` (return persisted messages in one body), stream `chatbotStreamMessage`/`chatbotStreamEditMessage`/`chatbotStreamRetryMessage`, and Centrifugo `chatbotConnectionToken`/`chatbotGetConversationSubscriptionToken`.
- Streams: generated functions own url/security; call with `parseAs: 'stream'` (+ `signal`) → resolves to the raw `ReadableStream<Uint8Array>`; SSE frame parsing stays app-side (legacy used `parseJsonEventStream` + `uiMessageChunkSchema` from `ai`; the ticket suggests evaluating AI SDK `useChat`). The generated `client.sse.*` API exists but generated wrappers don't use it. The raw-client hack and the `./client` sdk export are obsolete.
- `ChatbotMessage`: `id`, `conversationId`, `role: 'user'|'assistant'|'system'`, `content`, `deletedAt: string|null`, `createdAt`, `images: ChatbotMessageImage[]`, and NEW server-computed `canEdit`/`canRetry` booleans (false inside summarized history — drive the disabled edit/retry affordances from these, no client-side rules). `ChatbotConversation`: `id`, `userId`, `title: string|null`, `createdAt`, `updatedAt`. v2 types emit `| null` correctly — trust them.
- `ChatbotMessageImage`: `{ id, image: { url, blurhash, width, height, variants { original/thumbnail/small/medium/large } } | null }` (null when purged); signed short-lived URLs.
- Edit `imageAssetIds` tri-state: omit = keep original images, `[]` = remove all, ids = replace. `content` may be empty on send when ≥1 image (image-only message); edit requires `content` min 1.
- Errors: 409 `message_not_editable` (edit/retry inside summarized history), 400 `chatbot_invalid_attachment`, 403 `forbidden` (not owner), 404 `conversation_not_found`/`message_not_found`, 503 `llm_not_configured`/`llm_unavailable`/`maintenance_mode`. Stream failures emit an `error` SSE event; partial text is not saved; edit/retry rewinds apply only on a successful new reply.

## Markdown + streaming animation

- `streamdown` (^2.5.0) with `mode='streaming'`, `animated={{ animation: 'slideUp', duration: 300, sep: 'char', stagger: 0 }}`, `isAnimating` true only for the latest assistant message while its stream is active; `import 'streamdown/styles.css'` for keyframes.
- Custom components: links (`target=_blank rel=noreferrer`), inline code vs code block (block: language label header + copy button + max-height 62vh scroll), tables wrapped in overflow-x container, striped rows.
- `chatbot-markdown.css`: oklab `color-mix` variables for code/inline backgrounds and borders.
- Deps the legacy branch added (removed with the merge, re-add as needed): `ai` (^6), `streamdown` (^2.5), `@base-ui/react`.

## Primitive mapping (legacy extraction → post-#263 shadcn primitives)

The legacy branch extracted `packages/ui/src/modules/chat/**` (deleted by the merge). Replacements:

| Legacy (`@repo/ui/modules/chat`) | Post-#263 |
|---|---|
| `ChatBubble` | `packages/ui/src/ui/bubble.tsx` — `Bubble`/`BubbleContent`/`BubbleReactions` (variants: default/secondary/muted/tinted/outline/ghost/destructive; align start/end) |
| `ChatMessageRowFrame`, avatar/header layout | `packages/ui/src/ui/message.tsx` — `Message`/`MessageAvatar`/`MessageContent`/`MessageHeader`/`MessageFooter`/`MessageGroup` |
| `useChatMessageViewport`, `chatInitialBottomOffset`, `ChatScrollToBottomButton`, VirtualList thread | `packages/ui/src/ui/message-scroller.tsx` — `MessageScrollerProvider` (`autoScroll`, `defaultScrollPosition: 'end'|'last-anchor'`, `scrollEdgeThreshold`), `MessageScroller`/`Viewport`/`Content`/`Item scrollAnchor`/`Button`, `useMessageScrollerScrollable`/`Visibility` |
| `ChatDateSeparator`, `ChatSystemNotice` | `packages/ui/src/ui/marker.tsx` — `Marker` (variant default/separator/border) + `MarkerContent`/`MarkerIcon` |
| `ChatAttachmentStrip`/`ChatAttachmentThumb` | `packages/ui/src/ui/attachment.tsx` — `Attachment` (size/orientation/state idle-uploading-processing-error-done), `AttachmentMedia` (icon/image + progress overlay), `AttachmentTitle` (shimmer while uploading), `AttachmentActions`, `AttachmentGroup`, `AttachmentTrigger` |
| `ChatComposerShell`, `ChatSurfaceLayout`, `ChatThreadFrame`, `ChatThreadHeader`, `ChatListFrame/Header/Row/State`, `SearchField`, `isGroupedWith`, `showsDateSeparator` | No shared module — chatbot owns local equivalents, modeled on chat's (`apps/client/src/modules/chat/components/...`: `conversation-list/`, `thread/`, `messages/message-list.tsx`, `message/row.tsx` grouping/separator logic, `date-search-field.tsx`). Chat and chatbot stay similar without a shared components module. |

Upload: `@repo/ui/hooks/use-upload` post-#263 — `useUpload({ concurrency, presign, onComplete })`, presign returns `{ upload, backendId }`, `upload()` returns file id, settled uploads report `done`; feeds the `attachment` primitive directly. Presign via `createAssetUpload` + `asset-scopes` from `@repo/sdk`.

## Translations (legacy)

Keys lived under `client:chatbot.*` in `apps/client/src/routes/-translations/client/{en,it}.json` (groups: `nav_label`, `composer.*`, `list.*`, `thread.*` — full list at commit `81967420`). Rewrite: module-owned `chatbot` namespace with `translations/{en,it}.json` + registration, like `apps/client/src/modules/chat/translations/chat-translations.ts`.

## Chat-module patterns to mirror (from `apps/client/src/modules/chat/`)

- Directory route `chatbot/route.tsx` with validated search params (chat keeps all view state — view, search, anchor — in search params).
- `data/query-options.ts` with queryOptions factories (#262 pattern), `skipToken` when no conversation selected.
- Query keys: hierarchical under `makeQueryKeys` (`apps/client/src/lib/query-keys.ts`), modeled on chat's `['chat','conversations','by-id',id,'messages']` shape; chat already has `connectionToken()` / `conversationSubscriptionToken(id)` keys for Centrifugo — chatbot needs its own equivalents.
- Realtime: chat shares one Centrifuge client, batches event bursts, writes into cached pages via targeted `setQueryData` (`lib/message-cache.ts`) with invalidation as fallback — chatbot's Centrifugo integration should follow this shape (see chat's realtime + `realtime-reconcile.ts`).
- Rendering: `messages/message-list.tsx` (MessageScrollerProvider keyed by conversation), `message/row.tsx` (Marker separators), `message/bubble.tsx` (Message + Bubble composition).
- Chat renders text via `RichTextStatic` (Plate); the chatbot renders markdown (Streamdown) — that stays chatbot-local, there is no shared markdown primitive.

## Centrifugo ticket (not yet implemented — the delta of the rewrite)

- `POST /chatbot/connection-token` → `{ token, subscriptionToken, channel: personal:chatbot_<userId>, wsUrl }`; subscribe always while app open.
- `POST /chatbot/get-conversation-subscription-token` (`{ data: { conversationId } }`) → per-conversation channel token; subscribe while viewing, unsubscribe on leave; 403 not owner / 404 missing.
- Personal channel events: `conversation:created` / `conversation:renamed` (title only, no reorder — includes the async auto-title) / `conversation:updated` (`lastMessageId`, `lastMessageAt` → reorder to top) / `conversation:deleted` (one per id; navigate away if open).
- Conversation channel events: `message:created` (`{ id, conversationId, role, content, createdAt, images }` — assistant reply published ONCE at generation end, not token-by-token; dedupe by id against the SSE stream id on the sending device) / `message:deleted` (edit/retry rewind: apply deletes then creates).
- Delivery is best-effort: DB is authoritative; refetch on reconnect/doubt. Sending device still renders tokens from its own SSE stream.

## Backend ground truth (verified in humans-backend-backbone-v0 source)

- **Stream protocol**: AI SDK **UI Message Stream Protocol v1** (`x-vercel-ai-ui-message-stream: v1` header) — `useChat`/`ai`-package utilities parse it natively. Frame order: `start` (carries `messageId` = persisted assistant id) → `start-step` → `text-start` → N×`text-delta` → `text-end` → `finish-step` → `finish` → `data: [DONE]`. Error: `{ type: 'error', errorText }` (free text, no code). The stream id is the exact DB row id (pre-generated ULID).
- **Abort is inherently safe**: user message is inserted before streaming starts; partial assistant text is never persisted; edit/retry rewinds commit in one transaction only on success (failed/aborted attempt leaves the conversation untouched). No client reconciliation needed.
- **Race**: `[DONE]` can flush before the assistant row insert — stream close is not proof the row exists; the authoritative arrival signal is the `message:created` event.
- **Realtime**: sender receives its own events (no echo suppression) — dedupe by message id. `conversation:renamed` is the only auto-title signal (published only when the title actually lands); `conversation:updated` (new activity) reorders the list; rename preserves `updatedAt` and never reorders. All Centrifugo tokens expire in 15 min — refresh via Centrifuge `getToken` callbacks like chat.
- **Ordering**: list/search `ORDER BY updatedAt DESC, id DESC` (keyset cursor); get-conversation messages oldest-first, live only.
- **`canEdit`/`canRetry`** are server-computed UI hints; the 409 `message_not_editable` at call time is authoritative (summarized-history boundary can move between read and write).
- **`system` role never occurs** in get-conversation or events (in-memory prompt only) — render no system-notice UI.
- **Search**: server-side ILIKE substring (query 3–100 chars) over title + live message content; `matchedMessage` = most recent match with SQL-built ±40-char snippet, null for title-only matches. No relevance ranking, no date filtering.
- **No concurrency guard/rate limit** on generation — disabling send while streaming is client courtesy only.
- **Images**: all validation server-side (ownership, scope, ≤4); signed URLs TTL 15 min; the model only ever sees a ≤1024px webp rendition; purged assets → `image: null`.
- **Delete**: bulk ownership checked for the whole batch before any delete; one foreign id → 403, nothing deleted.
- Flagged to backend (not client concerns): dropped-turn images never orphan-purged (usage checker ignores `deletedAt`, unlike chat's); SSE error frames lack machine-readable codes; asset errors (404/403 from asset validation) missing from the chatbot endpoints' OpenAPI unions.

## Rewrite product decisions (agreed 2026-07-07)

- Full structural parity with `apps/client/src/modules/chat` (directory route, feature folders, `data/query-options.ts`, module-owned `chatbot` translations namespace, `makeQueryKeys` hierarchy, shared-Centrifuge realtime pattern).
- Primitives: `message-scroller` replaces VirtualList; `attachment` + `use-upload` for image uploads; `bubble`/`message`/`marker` for rendering; Streamdown stays chatbot-local for markdown.
- **Streaming only** on web (sync endpoints unused by this UI); no mode toggle.
- **Every SDK capability gets UI**: rename (`chatbotUpdateConversation`, overflow menu à la reference products), server-side search with match snippets, bulk delete (≤100, all-or-nothing error surfaced), create-with-empty-title + live auto-title via `conversation:renamed`.
- **Dropped** (no backend support / dead code): client-side date-range filter, client-side title filtering, system-message rendering, reconciliation polling, raw-client streaming, client-side edit/retry eligibility rules (use `canEdit`/`canRetry` + 409 handling).
- Edit = simple rewind (no ChatGPT-style version branching — backend has no branch model). Gemini-style latest-turn-only is NOT the constraint; any `canEdit` user message is editable.
- Stream consumption: **low-level `ai` utilities, not `useChat`** (source-verified evaluation, 2026-07-07). Pipeline: generated `chatbotStream*({ body, parseAs: 'stream', signal })` → `parseJsonEventStream({ stream, schema: uiMessageChunkSchema })` → `readUIMessageStream` (yields accumulating `UIMessage`; its `id` is seeded from the `start` frame = persisted assistant id, so realtime dedupe is free). Why not `useChat`: (1) its edit/retry primitives assume one replace-array-and-resend endpoint — our three endpoints/bodies need defensive glue (`regenerate(messageId)` structurally allows non-last retries the backend rejects; `sendMessage({messageId})` throws unless the local array is pre-synced); (2) verified in `@ai-sdk/react` source: `useChat` does NOT abort in-flight streams on `id` change/unmount — the one automation we wanted doesn't exist, manual `stop()` is required either way; (3) `Chat.messages` would be a second owner of history against the repo rule that TanStack Query owns server state, requiring constant `onFinish`/`setMessages` reconciliation; (4) `createdAt`/`canEdit`/`canRetry` have no home in stock `UIMessage` (custom metadata generic populated by hand on both ingestion paths). The low-level pipeline is ~a dozen lines, owns a plain `AbortController`, and writes straight into the query cache.

## Known backend-gap workarounds in the legacy code (do not carry forward)

See the hack analysis in the rewrite PR discussion; headline items: post-stream reconciliation polling (5×300ms conversation refetches) and full-conversation invalidation after streams — both replaced by Centrifugo `message:created`/`message:deleted` and `conversation:renamed` events; raw `client.post` streaming through a hand-added `./client` sdk export — re-verify whether the v2 SDK generates stream functions before reintroducing it.
