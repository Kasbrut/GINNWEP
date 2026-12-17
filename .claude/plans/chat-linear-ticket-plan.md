# Chat Linear Ticket Plan

## Linear Refresh

- Checked at: 2026-07-07 10:56:58 -05
- Assignee: me
- Search query: `chat`
- States checked: `Todo`, `In Progress`
- Todo result: no chat tickets found. A broad assigned Todo cross-check returned only unrelated non-chat tickets.
- In Progress result: six chat tickets found.
- In Progress pagination: first page returned six tickets; cursor page returned no additional tickets.
- Result: all current assigned chat tickets in `Todo` or `In Progress` are listed below.

## Tickets

### [RD-629 - [FE] Chat - Informazioni gruppo](https://linear.app/humanstech/issue/RD-629/fe-chat-informazioni-gruppo)

- Linear status: In Progress
- Priority: High
- Labels: Frontend, Improvement
- Audit status: implemented
- Coverage: member total is shown near the member heading; member action menu is hidden when the current user has no available actions.

Full ticket body:

```markdown
1. Vicino membri indichiamo il totale dei membri
2. Se non siamo admin/proprietari, eviterei di mostrare il meatballs menu. 
```

### [RD-630 - [FE] Chat - Creazione conversazione](https://linear.app/humanstech/issue/RD-630/fe-chat-creazione-conversazione)

- Linear status: In Progress
- Priority: Medium
- Labels: Frontend, Improvement
- Audit status: implemented
- Coverage: direct and group creation use the current chat sheet UI, recent-contact assistance, searchable users, free email entry, and backend-backed direct conversation reopening.

Full ticket body:

```markdown
La creazione conversazione é un po' troppo misera, soprattutto quella di un gruppo.
Adatterei la sidebar con le stesse funzionalitá dell'app mobile

<linear-embed node-type="video">{"uploadState":"finished","uploadId":"upload-1783432865303-z5a4dd8","src":"https://uploads.linear.app/5a782d48-3369-45eb-ba45-5f9bee1057ec/bf8bdaeb-a1a2-4149-b537-fe1f2037dd38/b0fa5ca0-03ec-47bd-9222-b4f3a1726f9f?signature=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJwYXRoIjoiLzVhNzgyZDQ4LTMzNjktNDVlYi1iYTQ1LTVmOWJlZTEwNTdlYy9iZjhiZGFlYi1hMWEyLTQxNDktYjUzNy1mZTFmMjAzN2RkMzgvYjBmYTVjYTAtMDNlYy00N2JkLTkyMjItYjRmM2ExNzI2ZjlmIiwiaWF0IjoxNzgzNDM5ODA1LCJleHAiOjE3ODM0NDAxMDV9.UyzF-7YblH4cu_ZuAA_44NiVfgYM7sAeIKm7AASmyGE","title":"video5938159459179174596.mp4","size":2245576,"controls":true,"height":848,"width":384,"metadataId":"79fb7584-8b08-40e3-8c47-5978518dde89","mimetype":null,"contentAttribution":{"userId":"67ad9c30-9cbf-41d4-bf2d-fc61163b7c0d","actorType":"user"}}</linear-embed>


Qui puoi vedere la documentazione api per l'api dei contatti frequenti
```

### [RD-631 - [FE] Chat - Lasciare un gruppo](https://linear.app/humanstech/issue/RD-631/fe-chat-lasciare-un-gruppo)

- Linear status: In Progress
- Priority: Medium
- Labels: Bug, Frontend
- Audit status: implemented
- Coverage: group leave is exposed from the conversation list, thread header actions, and group info panel with confirmation.

Full ticket body:

```markdown
Dalla lista non é possibile lasciare un gruppo con il tasto destro sulla conversazione
```

### [RD-632 - [FE] Chat - Visualizzazione immagine conversazione](https://linear.app/humanstech/issue/RD-632/fe-chat-visualizzazione-immagine-conversazione)

- Linear status: In Progress
- Priority: Medium
- Labels: Frontend, Bug
- Audit status: implemented
- Coverage: group and direct conversation images open in the image viewer, while conversations without images keep the avatar fallback.

Full ticket body:

```markdown
Non é possibile visualizzare l'immagine della conversazione (sia gruppo sia normale)

Attenzione alle conversazioni senza immagine
```

### [RD-634 - [FE] Chat - Click su immagine](https://linear.app/humanstech/issue/RD-634/fe-chat-click-su-immagine)

- Linear status: In Progress
- Priority: Urgent
- Labels: Frontend, Improvement
- Audit status: implemented
- Coverage: image messages open in the full-screen viewer with centered preview, open/download actions, and expired URL retry.

Full ticket body:

```markdown
Il click sull'immagine é veramente scarno

Questo é telegram. Lo farei simile

![](https://uploads.linear.app/5a782d48-3369-45eb-ba45-5f9bee1057ec/2c7e833e-f230-4747-818e-a8fcd875a78a/59ae96fd-7be6-4c40-8999-f0f55b5e7b13?signature=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJwYXRoIjoiLzVhNzgyZDQ4LTMzNjktNDVlYi1iYTQ1LTVmOWJlZTEwNTdlYy8yYzdlODMzZS1mMjMwLTQ3NDctODE4ZS1hOGZjZDg3NWE3OGEvNTlhZTk2ZmQtN2JlNi00YzQwLTg5OTktZjBmNTViNWU3YjEzIiwiaWF0IjoxNzgzNDM5ODA3LCJleHAiOjE3ODM0NDAxMDd9.ID_NPa_CmyqBycDTHGtI_VqmyISW-j7MUmMycGtYdW8)
```

### [RD-637 - [FE] Chat - Messaggio Spoiler](https://linear.app/humanstech/issue/RD-637/fe-chat-messaggio-spoiler)

- Linear status: In Progress
- Priority: Low
- Labels: Frontend, Improvement
- Audit status: implemented
- Coverage: spoiler messages reveal on explicit click and store revealed state locally in component memory while mounted.

Full ticket body:

```markdown
Sostituire la visualizzazione del messaggio spoiler tramite Hover con un click preciso → dovremo salvare localmente/memoria che abbiamo premuto sullo spoiler
```

## Validation

- `pnpm validate`: passed after this plan update.
- `pnpm i18n:validate`: previously passed; no translation files changed in this plan update.
