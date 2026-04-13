import { useState } from 'react'

interface Config {
  apiUrl: string
  apiKey: string
  model: string
}

interface DigestResult {
  subject: string
  whatChanged: string
  riskImpact: string
  actionNeeded: string
}

const PLACEHOLDER = `e.g. paste raw git log output or one commit per line:

a3f1c2e feat: add OAuth2 login via GitHub (#412)
b89d4a1 fix: resolve session timeout on idle users
c12e8f3 chore: upgrade React to v18.3
d7a0912 feat: new dashboard analytics widgets
e55b310 fix: correct rounding error in invoice totals`

export default function CommitDigest({ config }: { config: Config }) {
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [commits, setCommits] = useState('')
  const [audience, setAudience] = useState('stakeholders')
  const [result, setResult] = useState<DigestResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [piiWarning, setPiiWarning] = useState<string[]>([])

  const canSubmit = commits.trim().length > 0

  async function handleGenerate() {
    if (!canSubmit || loading) return
    setLoading(true)
    setError('')
    setResult(null)
    setPiiWarning([])

    try {
      const res = await fetch('/api/skills/commit-digest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commits: commits.trim(),
          fromDate: fromDate.trim(),
          toDate: toDate.trim(),
          audience,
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

  function handleCopy() {
    if (!result) return
    const dateRange = fromDate || toDate
      ? `Period: ${fromDate || '…'} → ${toDate || '…'}\n\n`
      : ''
    const text = [
      `Subject: ${result.subject}`,
      '',
      dateRange,
      '## What Changed',
      result.whatChanged,
      '',
      '## Risk / Impact',
      result.riskImpact,
      '',
      '## Action Needed',
      result.actionNeeded,
    ].join('\n')
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={s.container}>
      <div style={s.header}>
        <h2 style={s.title}>Commit Digest Email</h2>
        <p style={s.subtitle}>
          Paste a list of commits to generate a polished stakeholder email.
        </p>
      </div>

      <div style={s.form}>
        {/* Date range row */}
        <div style={s.row}>
          <div style={{ ...s.field, flex: 1 }}>
            <label style={s.label}>From date</label>
            <input
              style={s.input}
              type="date"
              value={fromDate}
              onChange={e => setFromDate(e.target.value)}
            />
          </div>
          <div style={{ ...s.field, flex: 1 }}>
            <label style={s.label}>To date</label>
            <input
              style={s.input}
              type="date"
              value={toDate}
              onChange={e => setToDate(e.target.value)}
            />
          </div>
          <div style={{ ...s.field, flex: 1 }}>
            <label style={s.label}>Audience</label>
            <select
              style={s.select}
              value={audience}
              onChange={e => setAudience(e.target.value)}
            >
              <option value="stakeholders">Stakeholders</option>
              <option value="executives">Executives</option>
              <option value="customers">Customers</option>
              <option value="team">Engineering team</option>
            </select>
          </div>
        </div>

        {/* Commits textarea */}
        <div style={s.field}>
          <label style={s.label}>
            Commit list
            <span style={s.labelHint}> — paste git log output or one line per commit</span>
          </label>
          <textarea
            style={{ ...s.textarea, fontFamily: 'monospace', fontSize: 12, lineHeight: 1.6 }}
            value={commits}
            onChange={e => setCommits(e.target.value)}
            placeholder={PLACEHOLDER}
            rows={10}
          />
        </div>

        <button
          style={{ ...s.button, opacity: loading || !canSubmit ? 0.6 : 1 }}
          onClick={handleGenerate}
          disabled={loading || !canSubmit}
        >
          {loading ? 'Generating…' : 'Generate Email'}
        </button>

        {error && <p style={s.error}>{error}</p>}
      </div>

      {piiWarning.length > 0 && (
        <PiiWarningBanner types={piiWarning} onDismiss={() => setPiiWarning([])} />
      )}

      {result && (
        <div style={s.results}>
          {/* Email preview card */}
          <div style={s.emailCard}>
            {/* Email header bar */}
            <div style={s.emailHeader}>
              <div style={s.emailMeta}>
                <span style={s.emailLabel}>To:</span>
                <span style={s.emailValue}>{audienceLabel(audience)}</span>
              </div>
              {(fromDate || toDate) && (
                <div style={s.emailMeta}>
                  <span style={s.emailLabel}>Period:</span>
                  <span style={s.emailValue}>
                    {fromDate || '…'} → {toDate || '…'}
                  </span>
                </div>
              )}
              <div style={s.emailSubjectRow}>
                <span style={s.emailLabel}>Subject:</span>
                <span style={s.emailSubject}>{result.subject}</span>
              </div>
              <button
                style={{ ...s.copyBtn, ...(copied ? s.copyBtnDone : {}) }}
                onClick={handleCopy}
              >
                {copied ? '✓ Copied' : 'Copy email'}
              </button>
            </div>

            {/* Email body */}
            <div style={s.emailBody}>
              <Section
                icon="🔧"
                title="What Changed"
                color="#1d4ed8"
                bg="#eff6ff"
                border="#bfdbfe"
                content={result.whatChanged}
              />
              <Section
                icon="⚠️"
                title="Risk / Impact"
                color="#b45309"
                bg="#fffbeb"
                border="#fde68a"
                content={result.riskImpact}
              />
              <Section
                icon="✅"
                title="Action Needed"
                color="#166534"
                bg="#f0fdf4"
                border="#bbf7d0"
                content={result.actionNeeded}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function audienceLabel(audience: string): string {
  const map: Record<string, string> = {
    stakeholders: 'Stakeholders',
    executives: 'Executive Team',
    customers: 'Customers',
    team: 'Engineering Team',
  }
  return map[audience] ?? audience
}

function Section({
  icon, title, color, bg, border, content,
}: {
  icon: string
  title: string
  color: string
  bg: string
  border: string
  content: string
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        marginBottom: 10,
        paddingBottom: 8,
        borderBottom: `2px solid ${border}`,
      }}>
        <span style={{ fontSize: 16 }}>{icon}</span>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color }}>{title}</h3>
      </div>
      <div
        style={{
          background: bg,
          border: `1px solid ${border}`,
          borderRadius: 8,
          padding: '14px 16px',
          fontSize: 14,
          color: '#1f2937',
          lineHeight: 1.75,
          whiteSpace: 'pre-wrap',
        }}
      >
        {content}
      </div>
    </div>
  )
}

const s = {
  container: {
    padding: '32px',
    maxWidth: 800,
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

  row: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap' as const,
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

  select: {
    padding: '10px 12px',
    border: '1.5px solid #d1d5db',
    borderRadius: 8,
    fontSize: 14,
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box' as const,
    background: '#fff',
    cursor: 'pointer',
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
  } as React.CSSProperties,

  emailCard: {
    border: '1.5px solid #e5e7eb',
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
  } as React.CSSProperties,

  emailHeader: {
    background: '#f9fafb',
    borderBottom: '1.5px solid #e5e7eb',
    padding: '16px 20px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
    position: 'relative' as const,
  } as React.CSSProperties,

  emailMeta: {
    display: 'flex',
    gap: 8,
    alignItems: 'baseline',
    fontSize: 13,
  } as React.CSSProperties,

  emailLabel: {
    fontWeight: 600,
    color: '#6b7280',
    minWidth: 56,
    fontSize: 12,
  } as React.CSSProperties,

  emailValue: {
    color: '#374151',
  } as React.CSSProperties,

  emailSubjectRow: {
    display: 'flex',
    gap: 8,
    alignItems: 'baseline',
    marginTop: 4,
  } as React.CSSProperties,

  emailSubject: {
    fontSize: 16,
    fontWeight: 700,
    color: '#111',
  } as React.CSSProperties,

  copyBtn: {
    position: 'absolute' as const,
    top: 16,
    right: 16,
    padding: '6px 14px',
    background: '#1a1a1a',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  } as React.CSSProperties,

  copyBtnDone: {
    background: '#16a34a',
  } as React.CSSProperties,

  emailBody: {
    padding: '24px 24px 8px',
    background: '#fff',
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
