// Fields that are config/credentials — never scan these for PII
const SKIP_FIELDS = new Set(['apiKey', 'baseURL', 'model', 'audience'])

const PATTERNS = [
  {
    name: 'EMAIL',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[EMAIL REDACTED]',
  },
  {
    name: 'PHONE',
    // Matches US formats: (555) 123-4567, 555-123-4567, +1 555 123 4567, 5551234567
    regex: /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]\d{4}\b/g,
    replacement: '[PHONE REDACTED]',
  },
  {
    name: 'SSN',
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    replacement: '[SSN REDACTED]',
  },
  {
    name: 'CREDIT_CARD',
    // 16 digits optionally separated by spaces or dashes
    regex: /\b(?:\d{4}[\s-]?){3}\d{4}\b/g,
    replacement: '[CREDIT CARD REDACTED]',
  },
  {
    name: 'IP_ADDRESS',
    regex: /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
    replacement: '[IP REDACTED]',
  },
  {
    name: 'AWS_KEY',
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
    replacement: '[AWS KEY REDACTED]',
  },
  {
    name: 'PRIVATE_KEY',
    // PEM headers
    regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
    replacement: '[PRIVATE KEY REDACTED]',
  },
]

/**
 * Redact PII from a single string.
 * Returns { redacted: string, detectedTypes: string[] }
 */
export function redactText(text) {
  if (typeof text !== 'string') return { redacted: text, detectedTypes: [] }

  const detected = new Set()
  let out = text

  for (const { name, regex, replacement } of PATTERNS) {
    regex.lastIndex = 0
    if (regex.test(out)) {
      detected.add(name)
      regex.lastIndex = 0
      out = out.replace(regex, replacement)
    }
  }

  return { redacted: out, detectedTypes: [...detected] }
}

/**
 * Walk all string fields in a request body and redact PII.
 * Returns { redactedBody, detectedTypes: string[] }
 */
export function redactBody(body) {
  const allDetected = new Set()
  const redactedBody = {}

  for (const [key, value] of Object.entries(body)) {
    if (SKIP_FIELDS.has(key) || typeof value !== 'string') {
      redactedBody[key] = value
      continue
    }

    const { redacted, detectedTypes } = redactText(value)
    redactedBody[key] = redacted
    for (const t of detectedTypes) allDetected.add(t)
  }

  return { redactedBody, detectedTypes: [...allDetected] }
}
