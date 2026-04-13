---
name: issue-triage
description: Context for the Issue Triage skill — UI component and backend route. Use when modifying triage fields, display, or prompt.
user-invocable: false
---

## Issue Triage Skill

**Component:** `claude_skills/issue-triage/IssueTriage.tsx`
**Backend route:** `POST /api/skills/issue-triage` in `server.js`

### Current output schema
```json
{
  "severity": "critical" | "high" | "medium" | "low",
  "priority": "P0" | "P1" | "P2" | "P3",
  "labels": ["string", ...],
  "recommendedOwner": "string",
  "reasoning": "string"
}
```

### To add a new output field
1. Update `TRIAGE_SYSTEM_PROMPT` in `server.js` — add field definition and guidance.
2. Add the field to the JSON schema description in the prompt.
3. Update `res.json({ triage })` if any transformation is needed.
4. Add display in `IssueTriage.tsx` following the existing badge/chip/section pattern.
5. Keep all existing fields — they are always required.

### Display pattern reference (IssueTriage.tsx)
- Colored badge (severity): `SEVERITY_COLORS` map → `bg`, `text`, `border`
- Colored pill (priority): `PRIORITY_COLORS` map → `bg`, `text`
- Tag chips (labels): `labelChip` style
- Text block (reasoning): `reasoning` style inside a `section`
