---
name: feature
description: Add a new capability to the Git Workflow Assistant webapp. Use when the user asks to add a skill, extend the UI, or add a new backend route.
disable-model-invocation: true
---

Add a new capability to the Git Workflow Assistant.

## Project Layout

```
git-workflow-assistant/
├── server.js                        # Express backend — one route per skill
├── src/
│   └── App.tsx                      # Settings gate + sidebar + skill routing
└── claude_skills/                   # All skills live here (source of truth)
    ├── feature/
    │   └── SKILL.md                 # /feature Claude Code command
    ├── issue-triage/
    │   ├── SKILL.md                 # Issue triage skill context
    │   └── IssueTriage.tsx          # React component for the skill UI
    └── <new-skill>/
        ├── SKILL.md
        └── <NewSkill>.tsx
```

## Current Skills

| Skill ID | Component | Backend Route |
|---|---|---|
| `issue-triage` | `claude_skills/issue-triage/IssueTriage.tsx` | `POST /api/skills/issue-triage` |
| `pr-summary` | `claude_skills/pr-summary/PRSummary.tsx` | `POST /api/skills/pr-summary` |
| `commit-digest` | `claude_skills/commit-digest/CommitDigest.tsx` | `POST /api/skills/commit-digest` |

## What to do

The user will describe the feature via `$ARGUMENTS` or the next message. Common examples:
- **New skill** (e.g. "PR description generator", "commit message writer", "release notes")
- **New output field** on an existing skill (e.g. add `estimated_effort` to issue triage)
- **New input** for an existing skill (e.g. pass repo context to triage)
- **UI change** (e.g. copy-to-clipboard, history panel, export button)

## Rules

### Adding a new skill

1. **Read `src/App.tsx` and `server.js`** before writing anything.
2. Create `src/skills/<SkillName>.tsx` — accept `{ config }` prop (same pattern as `IssueTriage.tsx`).
3. Register it in the `SKILLS` array in `App.tsx` and add the routing case in the main render.
4. Add `POST /api/skills/<skill-id>` route in `server.js`.
5. The backend route must use `client.messages.stream(...).finalMessage()` (proxy always returns SSE).
6. Create `claude_skills/<skill-name>/SKILL.md` and symlink: `ln -s ../../claude_skills/<skill-name> .claude/skills/<skill-name>`.
7. Import the component from `../claude_skills/<skill-name>/<SkillName>` in `App.tsx`.

### Adding a field to an existing skill

1. **Read the skill component and server route** for that skill first.
2. Update the system prompt in `server.js` to include the new field.
3. Update the JSON schema description in the system prompt.
4. Update the response parsing / `res.json()` return value.
5. Update the React component to display the new field (follow the existing badge/chip/section pattern).
6. Keep all existing fields — never remove `severity`, `priority`, `labels`, `recommendedOwner`, `reasoning`.

### UI changes

1. Read the relevant skill component first.
2. Follow the existing inline-styles pattern (`const s = { ... }`).
3. Do not introduce external CSS frameworks or new dependencies unless explicitly asked.

## Session headers (always required)

Every `client.messages.stream()` call must include:
```js
defaultHeaders: {
  'x-session-id': sessionId,
  'x-correlation-id': sessionId,
}
```
And pass `metadata: { user_id: sessionId }` in the request body.

## Workflow

1. Read the files relevant to the requested change.
2. Clarify with the user if the request is ambiguous.
3. Plan which files change and what each change is.
4. Implement — edit all affected files.
5. Summarise what changed and how to test it.
