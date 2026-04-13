import { useState } from 'react'

interface Config {
  apiUrl: string
  apiKey: string
  model: string
}

interface TriageResult {
  severity: 'critical' | 'high' | 'medium' | 'low'
  priority: 'P0' | 'P1' | 'P2' | 'P3'
  labels: string[]
  recommendedOwner: string
  reasoning: string
}

const SEVERITY_COLORS: Record<TriageResult['severity'], { bg: string; text: string; border: string }> = {
  critical: { bg: '#fef2f2', text: '#991b1b', border: '#fca5a5' },
  high:     { bg: '#fff7ed', text: '#9a3412', border: '#fdba74' },
  medium:   { bg: '#fefce8', text: '#854d0e', border: '#fde047' },
  low:      { bg: '#f0fdf4', text: '#166534', border: '#86efac' },
}

const PRIORITY_COLORS: Record<TriageResult['priority'], { bg: string; text: string }> = {
  P0: { bg: '#991b1b', text: '#fff' },
  P1: { bg: '#c2410c', text: '#fff' },
  P2: { bg: '#1d4ed8', text: '#fff' },
  P3: { bg: '#6b7280', text: '#fff' },
}

const PLACEHOLDER = `Example:
Title: Login button unresponsive on Safari 16

Body: Users on Safari 16 (macOS Ventura) report that the login button does not respond to clicks. The issue was introduced in v2.3.1. Workaround: using Chrome or Firefox. Affects ~15% of our user base based on analytics.`

export default function IssueTriage({ config }: { config: Config }) {
  const [issueText, setIssueText] = useState('')
  const [result, setResult] = useState<TriageResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [piiWarning, setPiiWarning] = useState<string[]>([])

  async function handleAnalyze() {
    if (!issueText.trim() || loading) return
    setLoading(true)
    setError('')
    setResult(null)
    setPiiWarning([])

    try {
      const res = await fetch('/api/skills/issue-triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          issueText: issueText.trim(),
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
      setResult(data.triage)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const severityStyle = result ? SEVERITY_COLORS[result.severity] : null
  const priorityStyle = result ? PRIORITY_COLORS[result.priority] : null

  return (
    <div style={s.container}>
      <div style={s.header}>
        <h2 style={s.title}>Issue Triage</h2>
        <p style={s.subtitle}>Paste a GitHub issue to get severity, priority, labels, and recommended owner.</p>
      </div>

      <div style={s.inputSection}>
        <label style={s.label}>Issue Text</label>
        <textarea
          style={s.textarea}
          value={issueText}
          onChange={e => setIssueText(e.target.value)}
          placeholder={PLACEHOLDER}
          rows={10}
        />
        <button
          style={{ ...s.button, opacity: loading || !issueText.trim() ? 0.6 : 1 }}
          onClick={handleAnalyze}
          disabled={loading || !issueText.trim()}
        >
          {loading ? 'Analyzing…' : 'Analyze Issue'}
        </button>
        {error && <p style={s.error}>{error}</p>}
      </div>

      {piiWarning.length > 0 && (
        <PiiWarningBanner types={piiWarning} onDismiss={() => setPiiWarning([])} />
      )}

      {result && severityStyle && priorityStyle && (
        <div style={s.results}>
          <h3 style={s.resultsTitle}>Triage Results</h3>

          <div style={s.badgeRow}>
            {/* Severity */}
            <div style={{ ...s.badge, background: severityStyle.bg, border: `1.5px solid ${severityStyle.border}` }}>
              <span style={s.badgeLabel}>Severity</span>
              <span style={{ ...s.badgeValue, color: severityStyle.text }}>
                {result.severity.charAt(0).toUpperCase() + result.severity.slice(1)}
              </span>
            </div>

            {/* Priority */}
            <div style={{ ...s.badge, background: '#f8fafc', border: '1.5px solid #e2e8f0' }}>
              <span style={s.badgeLabel}>Priority</span>
              <span style={{ ...s.priorityPill, background: priorityStyle.bg, color: priorityStyle.text }}>
                {result.priority}
              </span>
            </div>

            {/* Owner */}
            <div style={{ ...s.badge, background: '#f8fafc', border: '1.5px solid #e2e8f0', flex: 1 }}>
              <span style={s.badgeLabel}>Recommended Owner</span>
              <span style={s.ownerValue}>{result.recommendedOwner}</span>
            </div>
          </div>

          {/* Labels */}
          <div style={s.section}>
            <span style={s.sectionLabel}>Labels</span>
            <div style={s.labelRow}>
              {result.labels.map(label => (
                <span key={label} style={s.labelChip}>{label}</span>
              ))}
            </div>
          </div>

          {/* Reasoning */}
          <div style={s.section}>
            <span style={s.sectionLabel}>Reasoning</span>
            <p style={s.reasoning}>{result.reasoning}</p>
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

  inputSection: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 12,
  } as React.CSSProperties,

  label: {
    fontSize: 13,
    fontWeight: 600,
    color: '#374151',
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
    gap: 20,
  } as React.CSSProperties,

  resultsTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: '#111',
    margin: 0,
  } as React.CSSProperties,

  badgeRow: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap' as const,
  } as React.CSSProperties,

  badge: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
    padding: '14px 18px',
    borderRadius: 10,
    minWidth: 120,
  } as React.CSSProperties,

  badgeLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: '#888',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
  } as React.CSSProperties,

  badgeValue: {
    fontSize: 18,
    fontWeight: 700,
  } as React.CSSProperties,

  priorityPill: {
    display: 'inline-block',
    padding: '3px 12px',
    borderRadius: 20,
    fontSize: 15,
    fontWeight: 700,
    alignSelf: 'flex-start',
  } as React.CSSProperties,

  ownerValue: {
    fontSize: 15,
    fontWeight: 600,
    color: '#1d4ed8',
  } as React.CSSProperties,

  section: {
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

  labelRow: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap' as const,
  } as React.CSSProperties,

  labelChip: {
    padding: '4px 12px',
    background: '#eff6ff',
    color: '#1e40af',
    border: '1px solid #bfdbfe',
    borderRadius: 20,
    fontSize: 13,
    fontWeight: 500,
  } as React.CSSProperties,

  reasoning: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 1.7,
    margin: 0,
    padding: '14px 16px',
    background: '#f9fafb',
    border: '1px solid #e5e7eb',
    borderRadius: 8,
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
