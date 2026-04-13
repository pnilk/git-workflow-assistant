import express from 'express'
import Anthropic from '@anthropic-ai/sdk'
import { randomUUID } from 'crypto'
import { applyGuardrails } from './guardrails/index.js'
import { validateSchema } from './guardrails/schemaValidator.js'

const app = express()
app.use(express.json())
app.use(applyGuardrails)

const TRIAGE_SYSTEM_PROMPT = `You are an expert GitHub issue triager. Analyze the provided issue and respond with ONLY a valid JSON object — no markdown, no code fences, no explanation.

The JSON must have exactly these fields:
{
  "severity": "critical" | "high" | "medium" | "low",
  "priority": "P0" | "P1" | "P2" | "P3",
  "labels": ["string", ...],
  "recommendedOwner": "string",
  "reasoning": "string"
}

Severity guidelines:
- critical: system down, data loss, security breach, production outage
- high: major feature broken, significant user impact, no workaround
- medium: feature partially broken, workaround exists, moderate impact
- low: minor issue, cosmetic, typo, nice-to-have improvement

Priority guidelines:
- P0: fix immediately (maps to critical severity)
- P1: fix this sprint (maps to high severity)
- P2: fix next sprint (maps to medium severity)
- P3: backlog (maps to low severity)

Choose labels only from this list (include as many as are relevant):
bug, enhancement, feature, documentation, performance, security, ui, api, testing, ci-cd, dependencies, breaking-change, good-first-issue, help-wanted

For recommendedOwner, infer the best-fit team or role from the issue content.
Examples: "backend team", "frontend team", "DevOps", "security team", "data team", "mobile team", "platform team", "product team", "QA team"

For reasoning, write 1-2 sentences explaining your triage decisions.`

app.post('/api/skills/issue-triage', async (req, res) => {
  const { issueText, apiKey, baseURL, model } = req.body

  if (!issueText || !apiKey) {
    return res.status(400).json({ error: 'issueText and apiKey are required' })
  }

  const sessionId = randomUUID()

  const client = new Anthropic({
    apiKey,
    baseURL: baseURL || 'https://api.anthropic.com',
    defaultHeaders: {
      'x-session-id': sessionId,
      'x-correlation-id': sessionId,
    },
  })

  try {
    const message = await client.messages.stream({
      model: model || 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: TRIAGE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: issueText }],
      metadata: { user_id: sessionId },
    }).finalMessage()

    const raw = message.content.find(b => b.type === 'text')?.text ?? ''

    // Strip markdown code fences if the model wrapped the JSON anyway
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    try {
      const triage = JSON.parse(cleaned)
      res.json({ triage })
    } catch {
      console.error('Failed to parse triage JSON:', raw)
      res.status(500).json({ error: 'Model returned invalid JSON', raw })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    res.status(500).json({ error: message })
  }
})

const PR_SUMMARY_SYSTEM_PROMPT = `You are a senior engineer reviewing a pull request. Analyze the provided PR details and respond with ONLY a valid JSON object — no markdown, no code fences, no explanation.

The JSON must have exactly these fields:
{
  "summary": "string",
  "riskChecklist": [
    { "item": "string", "level": "high" | "medium" | "low", "notes": "string" }
  ]
}

summary: A concise technical summary in 2-4 sentences. Cover what changed, why, and the approach used. Be specific — mention key functions, modules, or patterns involved.

riskChecklist: An array of risk items the reviewer should verify. Each item has:
- item: short name of the risk (e.g. "Missing input validation", "No rollback plan", "Auth bypass possible")
- level: "high" (could cause outage/data loss/security issue), "medium" (could cause bugs or UX issues), "low" (minor concern)
- notes: 1 sentence of specific guidance for this PR

Risk categories to consider:
- Security (auth, injection, secrets exposed in diff)
- Data integrity (migrations, schema changes, missing transactions)
- Performance (N+1 queries, missing indexes, unbounded loops)
- Error handling (unhandled exceptions, missing retries, silent failures)
- Breaking changes (API contract, DB schema, removed exports)
- Test coverage (new code paths with no tests)
- Deployment (env vars needed, infra changes, feature flags)

If there are no meaningful risks, return an empty array for riskChecklist.`

app.post('/api/skills/pr-summary', async (req, res) => {
  const { title, description, diff, apiKey, baseURL, model } = req.body

  if (!apiKey) {
    return res.status(400).json({ error: 'apiKey is required' })
  }
  if (!title && !description && !diff) {
    return res.status(400).json({ error: 'Provide at least one of: title, description, diff' })
  }

  const sessionId = randomUUID()

  const client = new Anthropic({
    apiKey,
    baseURL: baseURL || 'https://api.anthropic.com',
    defaultHeaders: {
      'x-session-id': sessionId,
      'x-correlation-id': sessionId,
    },
  })

  const parts = []
  if (title)       parts.push(`PR TITLE:\n${title}`)
  if (description) parts.push(`PR DESCRIPTION:\n${description}`)
  if (diff)        parts.push(`DIFF SNIPPETS:\n${diff}`)
  const userContent = parts.join('\n\n---\n\n')

  try {
    const message = await client.messages.stream({
      model: model || 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: PR_SUMMARY_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
      metadata: { user_id: sessionId },
    }).finalMessage()

    const raw = message.content.find(b => b.type === 'text')?.text ?? ''
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    try {
      const result = JSON.parse(cleaned)
      res.json({ result })
    } catch {
      console.error('Failed to parse PR summary JSON:', raw)
      res.status(500).json({ error: 'Model returned invalid JSON', raw })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    res.status(500).json({ error: message })
  }
})

const COMMIT_DIGEST_SYSTEM_PROMPT = `You are a technical communications expert. Given a list of commits, write a polished stakeholder email and respond with ONLY a valid JSON object — no markdown, no code fences, no explanation.

The JSON must have exactly these fields:
{
  "subject": "string",
  "whatChanged": "string",
  "riskImpact": "string",
  "actionNeeded": "string"
}

subject: A concise, professional email subject line (e.g. "Engineering Update: New Login Flow & Performance Improvements — Week of Jan 13").

whatChanged: 3-6 bullet points (use "• " prefix) describing what was delivered. Group related commits. Use plain language — avoid jargon. Mention user-facing value, not implementation details. Example: "• Faster checkout: payment page now loads 40% quicker".

riskImpact: 2-4 sentences covering potential impact on users, systems, or processes. Include: any downtime risk, breaking changes, data migrations, or "no significant impact expected" if truly low-risk. Be honest but measured — don't alarm unnecessarily.

actionNeeded: Clear instructions for what the audience must do (if anything). Examples: "No action required — changes deploy automatically." or "• Teams using the /auth API must update tokens before Friday Jan 17." If nothing is needed, say so explicitly.

Tone: professional, clear, confident. Write for a non-technical audience unless the audience is "Engineering team" — in that case you may use technical terms.
The audience will be provided in the user message.`

app.post('/api/skills/commit-digest', async (req, res) => {
  const { commits, fromDate, toDate, audience, apiKey, baseURL, model } = req.body

  if (!apiKey) {
    return res.status(400).json({ error: 'apiKey is required' })
  }
  if (!commits) {
    return res.status(400).json({ error: 'commits is required' })
  }

  const sessionId = randomUUID()

  const client = new Anthropic({
    apiKey,
    baseURL: baseURL || 'https://api.anthropic.com',
    defaultHeaders: {
      'x-session-id': sessionId,
      'x-correlation-id': sessionId,
    },
  })

  const parts = []
  if (fromDate || toDate) parts.push(`DATE RANGE: ${fromDate || 'start'} to ${toDate || 'today'}`)
  parts.push(`AUDIENCE: ${audience || 'stakeholders'}`)
  parts.push(`COMMITS:\n${commits}`)
  const userContent = parts.join('\n\n')

  try {
    const message = await client.messages.stream({
      model: model || 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: COMMIT_DIGEST_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
      metadata: { user_id: sessionId },
    }).finalMessage()

    const raw = message.content.find(b => b.type === 'text')?.text ?? ''
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    try {
      const result = JSON.parse(cleaned)
      res.json({ result })
    } catch {
      console.error('Failed to parse commit digest JSON:', raw)
      res.status(500).json({ error: 'Model returned invalid JSON', raw })
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    res.status(500).json({ error: message })
  }
})

app.post('/api/skills/schema-validator', async (req, res) => {
  const { prompt, schema, apiKey, baseURL, model } = req.body

  if (!apiKey) {
    return res.status(400).json({ error: 'apiKey is required' })
  }
  if (!prompt) {
    return res.status(400).json({ error: 'prompt is required' })
  }
  if (!schema) {
    return res.status(400).json({ error: 'schema is required' })
  }

  // Parse and validate the schema itself before sending to Claude
  let parsedSchema
  try {
    parsedSchema = JSON.parse(schema)
  } catch {
    return res.status(400).json({ error: 'schema is not valid JSON' })
  }

  const sessionId = randomUUID()

  const client = new Anthropic({
    apiKey,
    baseURL: baseURL || 'https://api.anthropic.com',
    defaultHeaders: {
      'x-session-id': sessionId,
      'x-correlation-id': sessionId,
    },
  })

  const systemPrompt = `You are a precise data-extraction assistant.

The user will give you a task. You must respond with ONLY a valid JSON object — no markdown, no code fences, no explanation.

Your response MUST conform to this JSON Schema exactly:
${JSON.stringify(parsedSchema, null, 2)}

Rules:
- Output raw JSON only — no \`\`\`json wrappers, no prose before or after.
- Every required field must be present.
- Every value must match the specified type and constraints.
- Do not add fields not defined in the schema's properties.`

  try {
    const message = await client.messages.stream({
      model: model || 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: 'user', content: prompt }],
      metadata: { user_id: sessionId },
    }).finalMessage()

    const raw = message.content.find(b => b.type === 'text')?.text ?? ''
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

    let parsed
    try {
      parsed = JSON.parse(cleaned)
    } catch {
      console.error('[schema-validator] Model returned non-JSON:', raw)
      return res.status(200).json({
        result: null,
        raw,
        validationErrors: ['Model did not return valid JSON'],
      })
    }

    const validationErrors = validateSchema(parsed, parsedSchema)

    res.json({
      result: parsed,
      raw: cleaned,
      validationErrors: validationErrors.length > 0 ? validationErrors : null,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    res.status(500).json({ error: message })
  }
})

const PORT = 3003
app.listen(PORT, () => {
  console.log(`Git Workflow Assistant API running on http://localhost:${PORT}`)
})
