import { useState } from 'react'

interface Config {
  apiUrl: string
  apiKey: string
  model: string
}

interface RiskItem {
  item: string
  level: 'high' | 'medium' | 'low'
  notes: string
}

interface PRSummaryResult {
  summary: string
  riskChecklist: RiskItem[]
}

const RISK_COLORS: Record<RiskItem['level'], { bg: string; text: string; border: string }> = {
  high:   { bg: '#fef2f2', text: '#991b1b', border: '#fca5a5' },
  medium: { bg: '#fefce8', text: '#854d0e', border: '#fde047' },
  low:    { bg: '#f0fdf4', text: '#166534', border: '#86efac' },
}

const RISK_ICONS: Record<RiskItem['level'], string> = {
  high: '🔴',
  medium: '🟡',
  low: '🟢',
}

export default function PRSummary({ config }: { config: Config }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [diff, setDiff] = useState('')
  const [result, setResult] = useState<PRSummaryResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [piiWarning, setPiiWarning] = useState<string[]>([])

  const canSubmit = title.trim() || description.trim() || diff.trim()

  async function handleGenerate() {
    if (!canSubmit || loading) return
    setLoading(true)
    setError('')
    setResult(null)
    setPiiWarning([])

    try {
      const res = await fetch('/api/skills/pr-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          diff: diff.trim(),
          apiKey: config.apiKey,
          baseURL: config.apiUrl,
          model: config.model,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`)
      if (data.piiWarning?.detected) setPiiWarning(data.piiWarning.types)
      setResult(data.result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={s.container}>
      <div style={s.header}>
        <h2 style={s.title}>PR Summary Generator</h2>
        <p style={s.subtitle}>
          Paste PR details to get a concise technical summary and risk checklist.
        </p>
      </div>

      <div style={s.form}>
        <div style={s.field}>
          <label style={s.label}>PR Title</label>
          <input
            style={s.input}
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. feat: add OAuth2 login via GitHub"
          />
        </div>

        <div style={s.field}>
          <label style={s.label}>Description / Context</label>
          <textarea
            style={s.textarea}
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Paste the PR body, motivation, or any additional context…"
            rows={5}
          />
        </div>

        <div style={s.field}>
          <label style={s.label}>
            Diff Snippets
            <span style={s.labelHint}> — paste key changed files or hunks</span>
          </label>
          <textarea
            style={{ ...s.textarea, fontFamily: 'monospace', fontSize: 12, lineHeight: 1.5 }}
            value={diff}
            onChange={e => setDiff(e.target.value)}
            placeholder={`+ async function loginWithGitHub(code: string) {\n+   const token = await exchangeCode(code)\n+   ...\n- // old auth method removed`}
            rows={8}
          />
        </div>

        <button
          style={{ ...s.button, opacity: loading || !canSubmit ? 0.6 : 1 }}
          onClick={handleGenerate}
          disabled={loading || !canSubmit}
        >
          {loading ? 'Generating…' : 'Generate Summary'}
        </button>

        {error && <p style={s.error}>{error}</p>}
      </div>

      {piiWarning.length > 0 && (
        <PiiWarningBanner types={piiWarning} onDismiss={() => setPiiWarning([])} />
      )}

      {result && (
        <div style={s.results}>
          {/* Summary */}
          <div style={s.summaryCard}>
            <p style={s.sectionLabel}>Technical Summary</p>
            <p style={s.summaryText}>{result.summary}</p>
          </div>

          {/* Risk Checklist */}
          <div>
            <p style={s.sectionLabel}>Risk Checklist</p>
            {result.riskChecklist.length === 0 ? (
              <p style={s.emptyState}>No significant risks identified.</p>
            ) : (
              <div style={s.checklist}>
                {result.riskChecklist.map((item, i) => {
                  const colors = RISK_COLORS[item.level]
                  return (
                    <div
                      key={i}
                      style={{
                        ...s.checkItem,
                        borderLeft: `4px solid ${colors.border}`,
                        background: colors.bg,
                      }}
                    >
                      <div style={s.checkItemHeader}>
                        <span style={s.riskIcon}>{RISK_ICONS[item.level]}</span>
                        <span style={{ ...s.riskBadge, color: colors.text }}>
                          {item.level.charAt(0).toUpperCase() + item.level.slice(1)} risk
                        </span>
                        <span style={s.checkItemTitle}>{item.item}</span>
                      </div>
                      {item.notes && (
                        <p style={s.checkItemNotes}>{item.notes}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const s = {
  container: {
    padding: '32px',
    maxWidth: 760,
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

  form: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 16,
  } as React.CSSProperties,

  field: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
  } as React.CSSProperties,

  label: {
    fontSize: 13,
    fontWeight: 600,
    color: '#374151',
  } as React.CSSProperties,

  labelHint: {
    fontWeight: 400,
    color: '#9ca3af',
    fontSize: 12,
  } as React.CSSProperties,

  input: {
    padding: '10px 12px',
    border: '1.5px solid #d1d5db',
    borderRadius: 8,
    fontSize: 14,
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box' as const,
  } as React.CSSProperties,

  textarea: {
    width: '100%',
    padding: '10px 12px',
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

  button: {
    alignSelf: 'flex-start',
    padding: '10px 24px',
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
    margin: 0,
  } as React.CSSProperties,

  results: {
    marginTop: 32,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 24,
  } as React.CSSProperties,

  sectionLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: '#888',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
    margin: '0 0 10px',
  } as React.CSSProperties,

  summaryCard: {
    padding: '18px 20px',
    background: '#f0f9ff',
    border: '1.5px solid #bae6fd',
    borderRadius: 10,
  } as React.CSSProperties,

  summaryText: {
    fontSize: 15,
    color: '#0c4a6e',
    lineHeight: 1.7,
    margin: 0,
  } as React.CSSProperties,

  emptyState: {
    fontSize: 14,
    color: '#6b7280',
    fontStyle: 'italic',
    margin: 0,
  } as React.CSSProperties,

  checklist: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 10,
  } as React.CSSProperties,

  checkItem: {
    padding: '12px 16px',
    borderRadius: 8,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  } as React.CSSProperties,

  checkItemHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  } as React.CSSProperties,

  riskIcon: {
    fontSize: 14,
    flexShrink: 0,
  } as React.CSSProperties,

  riskBadge: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.04em',
    flexShrink: 0,
  } as React.CSSProperties,

  checkItemTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#111',
  } as React.CSSProperties,

  checkItemNotes: {
    fontSize: 13,
    color: '#4b5563',
    margin: '2px 0 0 22px',
    lineHeight: 1.5,
  } as React.CSSProperties,
}

function PiiWarningBanner({ types, onDismiss }: { types: string[]; onDismiss: () => void }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      marginTop: 16, padding: '12px 16px',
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
