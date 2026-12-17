---
name: agent-maintenance
description: "Use when creating/updating/deleting/reorganizing project agent/config instructions. Needs: maintenance goal/requested change. Optional: surfaces, intent constraints, proposed placement."
---

# agent-maintenance

## Objective

- Maintain always-on instructions, rules, skills, paired agents, hooks, and settings.
- Preserve one canonical owner per instruction.
- Optimize routing: clear names, precise descriptions, minimal pointers, colocated related facts.
- Keep edits batchable, reviewable, config-wide consistent.

## Input

- `goal`/`requested change`: required.
- `surfaces`: optional config paths/families.
- `intent constraints`: optional user priorities, wording policy, compatibility constraints.
- `proposed placement`: optional; verify against Placement Map.

## Load First

- Read full config before edits: always-on instructions, rules, skills, paired agents, hooks/settings.
- Assume always-on instructions and skills are symlinked for both agent runtimes.
- Codex has no skills directory of its own; skills live only under `.claude/skills`.

## Placement Map

- Always-on instructions (CLAUDE.md/AGENTS.md): project workflow, research, communication, validation, rule map.
- Rules: scoped conventions by topic/path; rule content lives here.
- Skills: on-demand workflows, maintenance procedures, deep references.
- Paired agents: isolated specialist roles; keep pairs equivalent.
- `.claude/plans`: plan/ledger artifacts only; not reusable config.
- Hooks/settings: deterministic automation and permissions.

## Hard Topic Split

- Put each instruction in the narrowest current owner from loaded metadata, paths, headings, and body content.
- Do not encode a second rule map inside skills; derive ownership from the current config every time.
- Broad rules may contain cross-cutting defaults only when no narrower rule owns the behavior.
- When a narrower rule owns behavior, remove broad-rule summaries, paraphrases, examples, and partial mirrors.
- Move scoped guidance to its owner instead of leaving reminders elsewhere.
- Keep routing pointers only when they reduce discovery cost and do not restate rule content.

## Ownership

- Build an instruction inventory before edits: instruction, current owner, proposed owner, duplicate/conflict, stale reference.
- Treat paraphrases as duplicates.
- Remove stale/conflicting instructions after winning intent is selected.
- Never reference always-on instruction filenames; they are loaded automatically.

## Iteration

- Work one concept per batch: one instruction cluster, one agent pair, or one skill section.
- Before each batch, show a simple owner diff plan: current owner, proposed owner, duplicates removed, conflicts, files affected.
- A decision-complete approved plan counts as batch approval.
- If user-specified placement is wrong, explain the better owner and ask before editing.
- If user intent conflicts with current config, stop and ask which instruction wins.
- After each batch, re-check affected config for duplicates/conflicts before proposing the next batch.

## Metadata

- Descriptions are pre-load routing contracts.
- Skill/agent format: `Use when <trigger>. Needs: <required>. Optional: <optional>. Default: <valid omission>.`
- Rule descriptions: `Use when <topic/surface>.` No inputs.
- Skill/agent bodies explain input semantics and workflow.
- Add `## Input` only for non-trivial input modes/shapes.
- Use clear, unambiguous names; the main agent must know when to call the skill/agent from metadata alone.

## Pairing

- `.claude/agents/*.md` is the only source. The Codex TOML is generated from it: edit the markdown, run `pnpm agents:sync`, stage both files. Never hand-write the TOML — `pnpm agents:check` blocks the commit and CI repeats it.
- Deleting an agent means deleting its markdown and running the sync; a TOML with no source fails the check.
- Workflow skills may reference agents they orchestrate.
- Always-on instructions and rules may contain tiny routing pointers; never duplicate skill/agent body instructions.

## Consistency

- Refactor affected skills/agents to follow this skill in the same change.
- After any config edit, search the full config for stale mirrors, duplicate instructions, and conflicting wording.
- Do not leave isolated fixes that make paired configs or owner boundaries inconsistent.

## Style

- Prefer imperative fragments over explanatory prose.
- Use precise technical terms.
- Sacrifice grammar for concision when clarity survives.
- Avoid ambiguity, examples as filler, and repeated rationale.
