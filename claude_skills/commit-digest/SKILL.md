---
name: commit-digest
description: Context for the Commit Digest Email skill — UI component and backend route. Use when modifying email sections, tone, or audience options.
user-invocable: false
---

## Commit Digest Email Skill

**Component:** `claude_skills/commit-digest/CommitDigest.tsx`
**Backend route:** `POST /api/skills/commit-digest` in `server.js`

### Inputs
- `commits` — raw git log or one commit per line (required)
- `fromDate` / `toDate` — optional date range strings
- `audience` — "stakeholders" | "executives" | "customers" | "team"

### Output schema
```json
{
  "subject": "string (email subject line)",
  "whatChanged": "string (bullet list, • prefix)",
  "riskImpact": "string (2-4 sentences)",
  "actionNeeded": "string (explicit next steps or 'No action required')"
}
```

### Section colors
- What Changed → blue (`#eff6ff` bg, `#1d4ed8` heading)
- Risk / Impact → amber (`#fffbeb` bg, `#b45309` heading)
- Action Needed → green (`#f0fdf4` bg, `#166534` heading)

### To add a new section
1. Add the field to `COMMIT_DIGEST_SYSTEM_PROMPT` in `server.js`.
2. Add a new `<Section>` call in `CommitDigest.tsx` after the existing three.
3. Add a corresponding line in `handleCopy()` so it's included when copying.

### To add a new audience option
Add an `<option>` in the select element in `CommitDigest.tsx` and update the tone guidance in `COMMIT_DIGEST_SYSTEM_PROMPT` if the new audience needs different language.
