---
name: schema-validator
description: Schema Guard — validate Claude's output against a user-defined JSON Schema
---

## Purpose

Lets users define a JSON Schema, send an arbitrary prompt to Claude, and automatically validates Claude's response against the schema. Surfaces any constraint violations clearly in the UI.

## Backend route

`POST /api/skills/schema-validator`

### Request body

| Field    | Type   | Required | Description |
|----------|--------|----------|-------------|
| prompt   | string | yes      | What Claude should extract or generate |
| schema   | string | yes      | JSON Schema as a JSON string |
| apiKey   | string | yes      | Anthropic API key |
| baseURL  | string | no       | API base URL (default: https://api.anthropic.com) |
| model    | string | no       | Model ID (default: claude-sonnet-4-6) |

### Response body

```json
{
  "result": { ... },           // parsed JSON from Claude, or null if unparseable
  "raw": "...",                // cleaned raw text from Claude
  "validationErrors": null     // null = valid; string[] = list of violations
}
```

## Guardrail

Validation logic lives in `guardrails/schemaValidator.js`.

Supported JSON Schema keywords:
- `type` (string, number, integer, boolean, array, object, null; also arrays of types)
- `enum`
- `required`
- `properties` + nested schemas
- `additionalProperties: false`
- `items` (for arrays)
- `minLength` / `maxLength`
- `minimum` / `maximum` / `exclusiveMinimum` / `exclusiveMaximum`
- `minItems` / `maxItems`
