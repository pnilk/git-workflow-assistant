---
name: pr-summary
description: Context for the PR Summary Generator skill — UI component and backend route. Use when modifying summary fields, risk categories, or display.
user-invocable: false
---

## PR Summary Generator Skill

**Component:** `claude_skills/pr-summary/PRSummary.tsx`
**Backend route:** `POST /api/skills/pr-summary` in `server.js`

### Inputs
- `title` — PR title string (optional if others provided)
- `description` — PR body / context (optional)
- `diff` — diff snippets (optional, rendered monospace)

### Output schema
```json
{
  "summary": "string (2-4 sentence technical summary)",
  "riskChecklist": [
    { "item": "string", "level": "high"|"medium"|"low", "notes": "string" }
  ]
}
```

### Risk levels → colors
- high → red (`#fef2f2` bg, `#991b1b` text)
- medium → yellow (`#fefce8` bg, `#854d0e` text)
- low → green (`#f0fdf4` bg, `#166534` text)

### To add a new output field
1. Update `PR_SUMMARY_SYSTEM_PROMPT` in `server.js`.
2. Add the field to the JSON schema description in the prompt.
3. Display it in `PRSummary.tsx` following the existing card/section pattern.

### To add a new risk category to the prompt
Edit the "Risk categories to consider" section in `PR_SUMMARY_SYSTEM_PROMPT` in `server.js`.
