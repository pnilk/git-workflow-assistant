import { useState } from 'react'
import IssueTriage from '../claude_skills/issue-triage/IssueTriage'
import PRSummary from '../claude_skills/pr-summary/PRSummary'
import CommitDigest from '../claude_skills/commit-digest/CommitDigest'
import SchemaValidator from '../claude_skills/schema-validator/SchemaValidator'

interface Config {
  apiUrl: string
  apiKey: string
  model: string
}

interface Skill {
  id: string
  label: string
  icon: string
  description: string
}

const SKILLS: Skill[] = [
  {
    id: 'issue-triage',
    label: 'Issue Triage',
    icon: '🏷️',
    description: 'Classify severity, priority, labels & owner',
  },
  {
    id: 'pr-summary',
    label: 'PR Summary',
    icon: '📋',
    description: 'Technical summary + risk checklist',
  },
  {
    id: 'commit-digest',
    label: 'Commit Digest',
    icon: '📧',
    description: 'Stakeholder email from commit list',
  },
  {
    id: 'schema-validator',
    label: 'Schema Guard',
    icon: '🔒',
    description: 'Validate output against a JSON Schema',
  },
]

export default function App() {
  const [config, setConfig] = useState<Config>({
    apiUrl: 'https://api.anthropic.com',
    apiKey: '',
    model: 'claude-sonnet-4-6',
  })
  const [isConfigured, setIsConfigured] = useState(false)
  const [activeSkill, setActiveSkill] = useState('issue-triage')
  const [configError, setConfigError] = useState('')

  function handleConfigure() {
    if (!config.apiUrl.trim()) { setConfigError('Claude API URL is required'); return }
    if (!config.apiKey.trim()) { setConfigError('API key is required'); return }
    setConfigError('')
    setIsConfigured(true)
  }

  if (!isConfigured) {
    return (
      <div style={s.centerPage}>
        <div style={s.settingsCard}>
          <div style={s.settingsHeader}>
            <span style={s.appIcon}>⚙️</span>
            <div>
              <h1 style={s.appTitle}>Git Workflow Assistant</h1>
              <p style={s.appSub}>Configure your Claude connection to get started</p>
            </div>
          </div>

          <div style={s.field}>
            <label style={s.label}>Claude API URL</label>
            <input
              style={s.input}
              type="text"
              value={config.apiUrl}
              onChange={e => setConfig(p => ({ ...p, apiUrl: e.target.value }))}
              placeholder="https://api.anthropic.com"
            />
          </div>

          <div style={s.field}>
            <label style={s.label}>API Key</label>
            <input
              style={s.input}
              type="password"
              value={config.apiKey}
              onChange={e => setConfig(p => ({ ...p, apiKey: e.target.value }))}
              placeholder="sk-ant-..."
            />
          </div>

          <div style={s.field}>
            <label style={s.label}>Model</label>
            <input
              style={s.input}
              type="text"
              value={config.model}
              onChange={e => setConfig(p => ({ ...p, model: e.target.value }))}
              placeholder="claude-sonnet-4-6"
              onKeyDown={e => e.key === 'Enter' && handleConfigure()}
            />
          </div>

          {configError && <p style={s.error}>{configError}</p>}

          <button style={s.primaryBtn} onClick={handleConfigure}>Connect</button>
        </div>
      </div>
    )
  }

  return (
    <div style={s.shell}>
      {/* Sidebar */}
      <aside style={s.sidebar}>
        <div style={s.sidebarBrand}>
          <span style={{ fontSize: 18 }}>🔀</span>
          <span style={s.brandText}>Git Assistant</span>
        </div>

        <nav style={s.nav}>
          <p style={s.navGroup}>Skills</p>
          {SKILLS.map(skill => (
            <button
              key={skill.id}
              style={{
                ...s.navItem,
                ...(activeSkill === skill.id ? s.navItemActive : {}),
              }}
              onClick={() => setActiveSkill(skill.id)}
            >
              <span style={s.navIcon}>{skill.icon}</span>
              <div style={s.navText}>
                <span style={s.navLabel}>{skill.label}</span>
                <span style={s.navDesc}>{skill.description}</span>
              </div>
            </button>
          ))}
        </nav>

        <div style={s.sidebarFooter}>
          <div style={s.connectedDot} />
          <span style={s.connectedText}>{config.model}</span>
          <button style={s.settingsBtn} onClick={() => setIsConfigured(false)} title="Change settings">
            ⚙️
          </button>
        </div>
      </aside>

      {/* Main */}
      <main style={s.main}>
        {activeSkill === 'issue-triage' && <IssueTriage config={config} />}
        {activeSkill === 'pr-summary' && <PRSummary config={config} />}
        {activeSkill === 'commit-digest' && <CommitDigest config={config} />}
        {activeSkill === 'schema-validator' && <SchemaValidator config={config} />}
      </main>
    </div>
  )
}

const s = {
  centerPage: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f5f5f5',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    padding: 24,
  } as React.CSSProperties,

  settingsCard: {
    background: '#fff',
    borderRadius: 12,
    padding: 40,
    width: '100%',
    maxWidth: 460,
    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 20,
  } as React.CSSProperties,

  settingsHeader: {
    display: 'flex',
    gap: 14,
    alignItems: 'center',
    marginBottom: 4,
  } as React.CSSProperties,

  appIcon: {
    fontSize: 36,
  } as React.CSSProperties,

  appTitle: {
    fontSize: 20,
    fontWeight: 700,
    color: '#111',
    margin: '0 0 2px',
  } as React.CSSProperties,

  appSub: {
    fontSize: 13,
    color: '#777',
    margin: 0,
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

  input: {
    padding: '10px 12px',
    border: '1.5px solid #d1d5db',
    borderRadius: 8,
    fontSize: 14,
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box' as const,
  } as React.CSSProperties,

  error: {
    color: '#c0392b',
    fontSize: 13,
    margin: 0,
  } as React.CSSProperties,

  primaryBtn: {
    padding: '11px',
    background: '#1a1a1a',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    marginTop: 4,
  } as React.CSSProperties,

  // Shell layout
  shell: {
    display: 'flex',
    minHeight: '100vh',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    background: '#f8fafc',
  } as React.CSSProperties,

  sidebar: {
    width: 220,
    background: '#1a1a2e',
    display: 'flex',
    flexDirection: 'column' as const,
    flexShrink: 0,
  } as React.CSSProperties,

  sidebarBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '20px 16px',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  } as React.CSSProperties,

  brandText: {
    color: '#fff',
    fontWeight: 700,
    fontSize: 15,
  } as React.CSSProperties,

  nav: {
    flex: 1,
    padding: '16px 8px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  } as React.CSSProperties,

  navGroup: {
    fontSize: 10,
    fontWeight: 700,
    color: 'rgba(255,255,255,0.35)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    margin: '0 8px 8px',
  } as React.CSSProperties,

  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '9px 10px',
    borderRadius: 8,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    textAlign: 'left' as const,
    width: '100%',
  } as React.CSSProperties,

  navItemActive: {
    background: 'rgba(255,255,255,0.12)',
  } as React.CSSProperties,

  navIcon: {
    fontSize: 18,
    flexShrink: 0,
  } as React.CSSProperties,

  navText: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 1,
  } as React.CSSProperties,

  navLabel: {
    fontSize: 13,
    fontWeight: 600,
    color: '#fff',
  } as React.CSSProperties,

  navDesc: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.45)',
  } as React.CSSProperties,

  sidebarFooter: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '14px 16px',
    borderTop: '1px solid rgba(255,255,255,0.08)',
  } as React.CSSProperties,

  connectedDot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    background: '#4ade80',
    flexShrink: 0,
  } as React.CSSProperties,

  connectedText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  } as React.CSSProperties,

  settingsBtn: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    fontSize: 14,
    padding: 2,
    flexShrink: 0,
  } as React.CSSProperties,

  main: {
    flex: 1,
    overflow: 'auto',
  } as React.CSSProperties,
}
