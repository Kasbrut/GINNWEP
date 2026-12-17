# Chat SDK Feature Plan

## Source Order

- Primary source: generated chat SDK (`@repo/sdk/gen`, `@repo/sdk/zod`, SDK JSDoc).
- Secondary source: Linear `[FE] Chat` tickets, used only to shape UX around SDK-backed capabilities.
- Scope excludes `chatbot*` SDK methods; those belong to the separate AI chatbot API family.
- Do not plan SDK/backend fixes. If the SDK lacks a capability, the FE does not fake it.

## Required Chat Features

### Inbox And Conversations

- Paginated conversation inbox with SDK views: `all`, `unread`, `groups`, `direct`.
- Unread total and per-conversation unread counts.
- Open a conversation by id and resolve a single conversation through `list-conversations` filters.
- Global chat search across conversations/people and messages, with message pagination and optional date filters.
- Start or reopen direct conversations by peer email.
- Create groups with name, member emails, and optional `group_avatar` asset.
- Use frequent contacts as group/direct recipient assistance.
- Hide a direct conversation for the current user only; groups are not deletable through this endpoint.

### Thread And Messages

- Bidirectional message pagination through `list-messages` with `before` and `after`.
- Jump to a specific message by using `get-messages` for the anchor and `list-messages` around it.
- Send text, image, video, and audio messages supported by SDK assets.
- Support text entities, captions for image/video, idempotent `clientMessageId`, retries, pending state, and upload/error state.
- Reply to visible non-system text/media/audio messages in the same conversation.
- Render reply previews with a compact, clamped visual.
- Refresh expired media URLs through `get-messages`.
- Edit own text messages and media captions inside the SDK edit window; audio is not editable.
- Delete for everyone only for own non-system messages inside the SDK delete window.
- Delete for me for any visible message, including received or already-deleted messages.
- Forward 1-20 visible non-system messages to 1-10 target conversations; forwarded copies show a marker and do not expose original sender or reply context.

### System, Receipts, Reactions

- Render system messages client-side from `systemEvent` and metadata, localized.
- System messages are read-only: not selectable, not deletable, not editable, not forwardable, not reactable.
- Mark visible incoming non-system messages as read through `mark-as-read`.
- Show own-message read receipts as `sent` or `read`; render no tick when the SDK-documented value is null.
- Show group message readers on demand through `get-message-readers`.
- Render reaction aggregates from each message.
- Enforce one reaction per user per message: set/replace on new emoji, remove on same emoji.
- Show reaction details through `get-message-reactions`.
- Reconcile reaction updates from realtime or by re-reading messages when caller-relative `reactedByMe` is needed.

### Group Management

- Group members have roles: `owner`, `admin`, `member`.
- Owner/admin can add members and remove eligible members.
- Any member can leave a group through `remove-conversation-member`.
- Owner can transfer ownership; owner/admin can promote/demote between admin/member.
- Rename group and set/remove group icon with `update-conversation`.
- Group icon upload/remove must use `group_avatar` assets and avoid stale/blank avatar states.

### Notifications And Realtime

- Mute/unmute push notifications per conversation for the current user.
- Required mute modes: `off`, `forever`, and SDK presets `1h`, `8h`, `1w`.
- SDK also supports explicit `until`; omit custom-date UI unless product explicitly wants it.
- Use `connection-token` and `conversation-subscription-token` for Centrifugo.
- Reconcile message creation, updates, deletions, read receipts, reactions, conversation updates, and membership changes through query cache updates or broad parent invalidation where appropriate.

## Explicit Non-Features

- No delete group for everyone.
- No bulk hide/delete conversations; SDK exposes only single direct-conversation hide.
- No generic file/document attachments unless SDK adds a `file` message type.
- No client-side recreation of unsupported backend permissions or delivery state.
- No `chatbot*` UI in this chat module.

## Implementation State

- [x] Implemented - Base chat route, inbox/thread layout, conversation opening, and realtime connection.
- [x] Implemented - Conversation list views, unread counts, direct/group creation, and frequent contacts.
- [x] Implemented - Direct conversation hide is type-gated; group leave is separate.
- [x] Implemented - Group roles, add/remove/leave, promote/demote, ownership transfer, and rename.
- [x] Implemented - Group avatar upload/remove UX uses `group_avatar` assets and resets to SDK-confirmed image state after update success or failure.
- [x] Implemented - Text/image/video/audio send/render, captions, upload state, and media URL refresh.
- [x] Implemented - Replies, compact reply preview, edits, deletes, forwards, and system-message rendering.
- [x] Implemented - Forwarding uses SDK limits with clear source over-limit blocking feedback.
- [x] Implemented - Read receipts render SDK-null-safe status in thread and conversation previews.
- [x] Implemented - Reactions support set/replace/remove, including one-tap removal for the caller's current reaction.
- [x] Implemented - Search jump-to-message loads the SDK anchor and surrounding message context before scrolling.
- [x] Correctly omitted - Generic files, video poster UI, standalone audio file picker, delete-group-for-everyone, and bulk conversation hide.
- [x] Verified - All non-chatbot generated `chat*` SDK methods are referenced by the chat FE, route, query, cache, or realtime layer.
