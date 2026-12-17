---
name: git-workflow
description: "Use when creating a branch, writing a commit message, or writing a PR title or body. Read BEFORE running git commit or gh pr create — it defines the branch naming, commit subject/body, and PR conventions for this repo."
---

## Branches And PRs

- Create branches from `staging`; PRs target `staging`; squash into `staging`.
- Release: `staging` -> `main`; `main` is production.
- Branch names: `<type>/<kebab-topic>`, `<type>` from the commit types (e.g. `feat/user-settings`, `fix/ci-route-tree`).
- When the work comes from a tracker issue, the topic is that issue's own branch slug, identifier included: `feat/eng-42-add-user-detail`. The identifier in the branch name is what links the branch back to the issue, which is why it never belongs in a commit subject.
- Pushing and opening the PR is a deliberate step, not the tail end of committing. An automated run may stop at local commits and leave shipping to a human.

## Commit Messages

- Format: `<type>: <imperative summary>`; types: `feat`, `fix`, `refactor`, `perf`, `chore`, `docs`, `test`, `ops`, `style`. An optional scope goes in parentheses: `refactor(client): ...`.
- `ops` covers CI, deployment and tooling; `chore` covers housekeeping inside the source tree. `.husky/commit-msg` names the set and lets an unknown prefix through.
- Subject states the objective of the change the commit contains, not one file or step inside it. Aim for 50 characters after the type prefix; a third of this repo's history runs past it, so `.husky/commit-msg` warns rather than rejects, and so should you.
- Imperative mood; no trailing period; concrete nouns from the changed code over vague verbs like support, improve, update, draft.
- Body: blank line, then `- ` bullets; at most 5; a single small change gets a subject only, no body.
- A point earns a bullet only when it changes behavior, an API, or a workflow readers rely on; refactors, cleanups, and mechanical edits do not.
- Rank points by reader value; order most to least important; merge related edits into one point.
- Bullets state the resulting behavior or change, never the implementation.
- Commit each meaningful change as you reach it — a new file, a wired dependency, a fix found while verifying. One logical change per commit; the branch is squashed on merge, so small commits cost nothing.
- Stage by name: `git add <path> ...`, never `git add .` or `git add -A`. Staging everything sweeps up unrelated work.
- No `Co-Authored-By` trailers.

## PR Title And Body

- Apply the subject rules to the PR title and the bullet rules to the PR body.
- Derive both from the full PR diff against the base branch, not the latest commit; update on material diff changes.
