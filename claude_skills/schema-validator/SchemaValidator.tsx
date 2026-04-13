import { useState } from 'react'

interface Config {
  apiUrl: string
  apiKey: string
  model: string
}

interface ValidatorResult {
  result: Record<string, unknown> | null
  raw: string
  validationErrors: string[] | null
}

const EXAMPLE_SCHEMA = JSON.stringify(
  {
    type: 'object',
    required: ['title', 'severity', 'tags'],
    properties: {
      title: { type: 'string', minLength: 5 },
      severity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
      tags: { type: 'array', items: { type: 'string' }, minItems: 1 },
      estimatedEffort: { type: 'number', minimum: 1, maximum: 40 },
    },
    additionalProperties: false,
  },
  null,
  2
)

const EXAMPLE_PROMPT =
  'Classify this GitHub issue:\n\nTitle: Login page crashes on mobile Safari\n\nBody: Users on iOS 16+ report a blank screen after entering credentials. Affects ~20% of mobile users. No desktop impact.'

export default function SchemaValidator({ config }: { config: Config }) {
  const [schema, setSchema] = useState(EXAMPLE_SCHEMA)
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPT)
  const [schemaError, setSchemaError] = useState('')
  const [result, setResult] = useState<ValidatorResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [piiWarning, setPiiWarning] = useState<string[]>([])

  function validateSchemaInput(value: string): boolean {
    try {
      JSON.parse(value)
      setSchemaError('')
      return true
    } catch {
      setSchemaError('Schema is not valid JSON')
      return false
    }
  }

  function handleSchemaChange(value: string) {
    setSchema(value)
    if (value.trim()) validateSchemaInput(value)
    else setSchemaError('')
  }

  async function handleRun() {
    if (!prompt.trim() || !schema.trim() || loading) return
    if (!validateSchemaInput(schema)) return

    setLoading(true)
    setError('')
    setResult(null)
    setPiiWarning([])

    try {
      const res = await fetch('/api/skills/schema-validator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          schema: schema.trim(),
          apiKey: config.apiKey,
          baseURL: config.apiUrl,
          model: config.model,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || `Request failed: ${res.status}`)
      }

      if (data.piiWarning?.detected) setPiiWarning(data.piiWarning.types)
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const isValid = result && !result.validationErrors
  const hasErrors = result && result.validationErrors && result.validationErrors.length > 0

  return (
    <div style={s.container}>
      <div style={s.header}>
        <h2 style={s.title}>Schema Guard</h2>
        <p style={s.subtitle}>
          Define a JSON Schema, write a prompt, and Claude's response will be validated against the schema.
        </p>
      </div>

      <div style={s.grid}>
        {/* Schema input */}
        <div style={s.inputSection}>
          <div style={s.labelRow}>
            <label style={s.label}>JSON Schema</label>
            <span style={s.labelHint}>Defines the expected output structure</span>
          </div>
          <textarea
            style={{
              ...s.textarea,
              fontFamily: '"SF Mono", "Fira Code", monospace',
              fontSize: 13,
              borderColor: schemaError ? '#fca5a5' : '#d1d5db',
            }}
            value={schema}
            onChange={e => handleSchemaChange(e.target.value)}
            rows={18}
            spellCheck={false}
          />
          {schemaError && <p style={s.fieldError}>{schemaError}</p>}
        </div>

        {/* Prompt input */}
        <div style={s.inputSection}>
          <div style={s.labelRow}>
            <label style={s.label}>Prompt</label>
            <span style={s.labelHint}>What you want Claude to extract or generate</span>
          </div>
          <textarea
            style={s.textarea}
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            rows={18}
            placeholder="Describe the task or paste content for Claude to process…"
          />
        </div>
      </div>

      <button
        style={{ ...s.button, opacity: loading || !prompt.trim() || !schema.trim() || !!schemaError ? 0.6 : 1 }}
        onClick={handleRun}
        disabled={loading || !prompt.trim() || !schema.trim() || !!schemaError}
      >
        {loading ? 'Running…' : 'Run with Schema Guard'}
      </button>

      {error && <p style={s.error}>{error}</p>}

      {piiWarning.length > 0 && (
        <PiiWarningBanner types={piiWarning} onDismiss={() => setPiiWarning([])} />
      )}

      {result && (
        <div style={s.results}>
          {/* Status banner */}
          {isValid ? (
            <div style={{ ...s.statusBanner, ...s.statusBannerValid }}>
              <span style={s.statusIcon}>✓</span>
              <div>
                <p style={s.statusTitle}>Schema validation passed</p>
                <p style={s.statusSub}>Claude's response conforms to all schema constraints.</p>
              </div>
            </div>
          ) : (
            <div style={{ ...s.statusBanner, ...s.statusBannerInvalid }}>
              <span style={s.statusIcon}>✕</span>
              <div style={{ flex: 1 }}>
                <p style={s.statusTitle}>Schema validation failed</p>
                <p style={s.statusSub}>
                  {result.validationErrors?.length} constraint{result.validationErrors!.length !== 1 ? 's' : ''} violated
                </p>
                <ul style={s.errorList}>
                  {result.validationErrors?.map((e, i) => (
                    <li key={i} style={s.errorItem}>{e}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Raw JSON output */}
          {result.result !== null ? (
            <div style={s.outputSection}>
              <span style={s.sectionLabel}>Parsed Output</span>
              <pre style={s.jsonBlock}>{JSON.stringify(result.result, null, 2)}</pre>
            </div>
          ) : (
            <div style={s.outputSection}>
              <span style={s.sectionLabel}>Raw Response</span>
              <pre style={{ ...s.jsonBlock, borderColor: '#fca5a5' }}>{result.raw}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const s = {
  container: {
    padding: '32px',
    maxWidth: 1000,
    margin: '0 auto',
  } as React.CSSProperties,

  header: {
    marginBottom: 28,
  } as React.CSSProperties,

  title: {
    fontSize: 22,
    fontWeight: 700,
    color: '#111',
    margin: '0 0 6px',
  } as React.CSSProperties,

  subtitle: {
    fontSize: 14,
    color: '#666',
    margin: 0,
  } as React.CSSProperties,

  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 20,
    marginBottom: 16,
  } as React.CSSProperties,

  inputSection: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
  } as React.CSSProperties,

  labelRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
  } as React.CSSProperties,

  label: {
    fontSize: 13,
    fontWeight: 600,
    color: '#374151',
  } as React.CSSProperties,

  labelHint: {
    fontSize: 11,
    color: '#9ca3af',
  } as React.CSSProperties,

  textarea: {
    width: '100%',
    padding: '12px',
    border: '1.5px solid #d1d5db',
    borderRadius: 8,
    fontSize: 14,
    fontFamily: 'inherit',
    resize: 'vertical' as const,
    outline: 'none',
    boxSizing: 'border-box' as const,
    color: '#111',
    lineHeight: 1.6,
  } as React.CSSProperties,

  fieldError: {
    color: '#dc2626',
    fontSize: 12,
    margin: 0,
  } as React.CSSProperties,

  button: {
    padding: '11px 28px',
    background: '#1a1a1a',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  } as React.CSSProperties,

  error: {
    color: '#c0392b',
    fontSize: 14,
    marginTop: 12,
  } as React.CSSProperties,

  results: {
    marginTop: 28,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 16,
  } as React.CSSProperties,

  statusBanner: {
    display: 'flex',
    gap: 14,
    padding: '16px 20px',
    borderRadius: 10,
    border: '1.5px solid',
  } as React.CSSProperties,

  statusBannerValid: {
    background: '#f0fdf4',
    borderColor: '#86efac',
  } as React.CSSProperties,

  statusBannerInvalid: {
    background: '#fef2f2',
    borderColor: '#fca5a5',
  } as React.CSSProperties,

  statusIcon: {
    fontSize: 20,
    flexShrink: 0,
    marginTop: 2,
  } as React.CSSProperties,

  statusTitle: {
    fontSize: 14,
    fontWeight: 700,
    margin: '0 0 2px',
    color: '#111',
  } as React.CSSProperties,

  statusSub: {
    fontSize: 13,
    color: '#555',
    margin: '0 0 8px',
  } as React.CSSProperties,

  errorList: {
    margin: 0,
    paddingLeft: 18,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  } as React.CSSProperties,

  errorItem: {
    fontSize: 13,
    color: '#991b1b',
    fontFamily: '"SF Mono", "Fira Code", monospace',
  } as React.CSSProperties,

  outputSection: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
  } as React.CSSProperties,

  sectionLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: '#888',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
  } as React.CSSProperties,

  jsonBlock: {
    margin: 0,
    padding: '16px',
    background: '#f9fafb',
    border: '1.5px solid #e5e7eb',
    borderRadius: 8,
    fontSize: 13,
    fontFamily: '"SF Mono", "Fira Code", monospace',
    lineHeight: 1.6,
    color: '#111',
    overflowX: 'auto' as const,
    whiteSpace: 'pre' as const,
  } as React.CSSProperties,
}

function PiiWarningBanner({ types, onDismiss }: { types: string[]; onDismiss: () => void }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      marginTop: 12, padding: '12px 16px',
      background: '#fffbeb', border: '1.5px solid #fcd34d', borderRadius: 8,
    }}>
      <span style={{ fontSize: 16, flexShrink: 0 }}>🛡️</span>
      <div style={{ flex: 1 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#92400e' }}>
          PII detected and redacted before sending to Claude
        </p>
        <p style={{ margin: '2px 0 0', fontSize: 12, color: '#b45309' }}>
          Redacted: {types.join(', ')}
        </p>
      </div>
      <button onClick={onDismiss} style={{
        background: 'none', border: 'none', cursor: 'pointer',
        fontSize: 16, color: '#92400e', padding: 0, flexShrink: 0,
      }}>✕</button>
    </div>
  )
}
