# Git Workflow Assistant

A React + Express webapp that uses Claude to automate common Git workflow tasks. Each skill takes text input, sends it to Claude via the Anthropic API, and returns structured, validated output.

## Requirements

- Node.js 18+
- An [Anthropic API key](https://console.anthropic.com/)

## Setup

```bash
# Install dependencies
npm install

# Start both the Vite dev server and the Express API server
npm run dev
```

The app opens at **http://localhost:5173**. The API server runs on port **3003** (proxied automatically by Vite).

On first load, enter your API credentials:

| Field | Description |
|---|---|
| Claude API URL | `https://api.anthropic.com` (or a custom endpoint) |
| API Key | Your `sk-ant-...` key |
| Model | Default: `claude-sonnet-4-6` |

Credentials are held in React state only — they are never written to disk.

---

## Skills

### Issue Triage

Classifies a GitHub issue by severity, priority, labels, and recommended owner.

**Input:** Paste a raw GitHub issue (title + body).

**Output:**

| Field | Values |
|---|---|
| Severity | `critical` / `high` / `medium` / `low` |
| Priority | `P0` / `P1` / `P2` / `P3` |
| Labels | e.g. `bug`, `security`, `performance` |
| Recommended Owner | e.g. `backend team`, `DevOps` |
| Reasoning | 1–2 sentence explanation |

---

### PR Summary

Generates a technical summary and risk checklist for a pull request.

**Input:** Any combination of PR title, description, and diff snippets.

**Output:**

| Field | Description |
|---|---|
| Summary | 2–4 sentence technical overview of what changed and why |
| Risk Checklist | Array of risks, each with a `high` / `medium` / `low` level and specific notes |

Risk categories checked: security, data integrity, performance, error handling, breaking changes, test coverage, deployment.

---

### Commit Digest

Writes a polished stakeholder email from a list of commits.

**Input:** Raw `git log` output or one commit message per line. Optionally set a date range and audience.

**Audience options:** Stakeholders, Executives, Customers, Engineering team

**Output:**

| Field | Description |
|---|---|
| Subject | Email subject line |
| What Changed | 3–6 plain-language bullet points |
| Risk / Impact | 2–4 sentences on deployment risk or user impact |
| Action Needed | Explicit next steps, or "No action required" |

---

### Schema Guard

Validates Claude's output against a JSON Schema you define.

**Input:**
- **JSON Schema** — define the exact structure, types, and constraints the response must satisfy
- **Prompt** — what you want Claude to extract or generate

**How it works:**
1. The schema is embedded in Claude's system prompt, instructing it to return conforming JSON.
2. The response is parsed and validated server-side against the schema.
3. The UI shows a green **passed** banner with the formatted result, or a red **failed** banner listing every violated constraint.

**Supported schema keywords:** `type`, `enum`, `required`, `properties`, `additionalProperties`, `items`, `minLength`, `maxLength`, `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `minItems`, `maxItems`

**Example schema:**

```json
{
  "type": "object",
  "required": ["title", "severity", "tags"],
  "properties": {
    "title":    { "type": "string", "minLength": 5 },
    "severity": { "type": "string", "enum": ["low", "medium", "high", "critical"] },
    "tags":     { "type": "array", "items": { "type": "string" }, "minItems": 1 },
    "estimatedEffort": { "type": "number", "minimum": 1, "maximum": 40 }
  },
  "additionalProperties": false
}
```

---

## Guardrails

All skill API calls pass through two server-side guardrails before reaching Claude.

### PII Redactor

Automatically detects and redacts sensitive data in user-supplied text fields before the content is sent to Claude. A warning banner appears in the UI when redaction occurs.

Detected types: `EMAIL`, `PHONE`, `SSN`, `CREDIT_CARD`, `IP_ADDRESS`, `AWS_KEY`, `PRIVATE_KEY`

### Schema Validator (Schema Guard skill)

Validates Claude's JSON response against the user-defined schema. Returns a structured list of violations if the response does not conform.

---

## Project Structure

```
git-workflow-assistant/
├── server.js                        # Express API — one route per skill
├── src/
│   ├── App.tsx                      # Settings gate, sidebar, skill routing
│   └── main.tsx                     # React entry point
├── guardrails/
│   ├── index.js                     # Middleware that chains all guardrails
│   ├── piiRedactor.js               # PII detection and redaction
│   └── schemaValidator.js           # JSON Schema validation logic
├── claude_skills/
│   ├── issue-triage/
│   │   ├── IssueTriage.tsx
│   │   └── SKILL.md
│   ├── pr-summary/
│   │   ├── PRSummary.tsx
│   │   └── SKILL.md
│   ├── commit-digest/
│   │   ├── CommitDigest.tsx
│   │   └── SKILL.md
│   └── schema-validator/
│       ├── SchemaValidator.tsx
│       └── SKILL.md
├── index.html
├── vite.config.ts                   # Vite proxies /api → localhost:3003
├── tsconfig.json
└── package.json
```

## API Routes

| Method | Path | Skill |
|---|---|---|
| POST | `/api/skills/issue-triage` | Issue Triage |
| POST | `/api/skills/pr-summary` | PR Summary |
| POST | `/api/skills/commit-digest` | Commit Digest |
| POST | `/api/skills/schema-validator` | Schema Guard |

All routes require an `apiKey` field in the request body. The API key is forwarded to the Anthropic SDK and never stored server-side.
