# Phase 01 — Repository initialization

**Context:** You are implementing the K2 Camera Widget. Repo root: `~/projects/K2-Camera-Widget`. The scaffolding already exists (README, LICENSE, .gitignore, docs/). Your job in this phase: initialize git and make the first commit. Do not create or modify any source files.

## Steps

**Step 1 — Initialize the repository**

```bash
cd ~/projects/K2-Camera-Widget
git init -b main
```

Expected: `Initialized empty Git repository in /home/sheppe/projects/K2-Camera-Widget/.git/`

**Step 2 — First commit**

```bash
git add -A
git commit -m "chore: project scaffolding, plan, and protocol reference"
```

Expected: a commit is created listing README.md, LICENSE, .gitignore, docs/PLAN.md, docs/protocol.md (any empty directories like src/ are not tracked — that is fine and expected).

**Step 3 — Verify**

```bash
git status
git log --oneline
```

Expected: `git status` prints `nothing to commit, working tree clean`; `git log --oneline` shows exactly one commit with the message above.

## Definition of Done

- [ ] One commit exists with message `chore: project scaffolding, plan, and protocol reference`
- [ ] Working tree clean
- [ ] No source files created or modified

If anything differs from Expected: stop and report. Do not proceed.
