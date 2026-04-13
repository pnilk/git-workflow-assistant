import { redactBody } from './piiRedactor.js'

/**
 * Express middleware that applies all guardrails to every skill API call.
 * Currently active guardrails:
 *   1. PII Redactor — scans user-supplied fields and replaces PII before the
 *      content reaches Claude. Injects a `piiWarning` object into the response
 *      so the frontend can surface a notification.
 */
export function applyGuardrails(req, res, next) {
  if (req.method !== 'POST' || !req.path.startsWith('/api/skills/')) {
    return next()
  }

  // ── 1. PII Redaction ───────────────────────────────────────────────────────
  const { redactedBody, detectedTypes } = redactBody(req.body)
  req.body = redactedBody

  if (detectedTypes.length > 0) {
    console.warn(`[guardrail:pii] Redacted from ${req.path}:`, detectedTypes)

    // Wrap res.json so we can inject the warning into any response shape
    const _json = res.json.bind(res)
    res.json = (payload) => {
      payload.piiWarning = {
        detected: true,
        types: detectedTypes,
      }
      return _json(payload)
    }
  }
  // ──────────────────────────────────────────────────────────────────────────

  next()
}
