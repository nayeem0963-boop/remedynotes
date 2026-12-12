import { useState } from 'react'
import type { ChangeEvent } from 'react'
import type { DocumentFormat, Weight, WorkspaceSettings } from '../types'

interface Props {
  settings: WorkspaceSettings
  ready: boolean
  caseCount: number
  storageBytes: number
  onChange: (settings: WorkspaceSettings) => void
  onImport: (event: ChangeEvent<HTMLInputElement>) => void
  onExportAllDocuments: (format: DocumentFormat) => void
  onClearCases: () => void
  onResetSettings: () => void
}

export function SettingsView(p: Props) {
  const [confirm, setConfirm] = useState<'cases' | 'settings' | null>(null)
  const set = <K extends keyof WorkspaceSettings,>(key: K, value: WorkspaceSettings[K]) => p.onChange({ ...p.settings, [key]: value })
  return <div className="secondary-view settings-view">
    <div className="view-heading"><div><div className="section-kicker">YOUR WORKSPACE</div><h1>Settings</h1><p>Personalize your local workspace and manage your data.</p></div><span className="live-badge"><span/> LOCAL DATA</span></div>
    <div className="settings-grid">
      <section className="panel insight-card"><div className="card-title"><div><h2>Practitioner &amp; workspace profile</h2><p>Stored locally on this browser.</p></div></div><fieldset className="settings-edit" disabled={!p.ready}><div className="settings-fields"><label>Practitioner name<input maxLength={120} value={p.settings.practitionerName} onChange={(event) => set('practitionerName', event.target.value)} placeholder="Your name"/></label><label>Credentials / title<input maxLength={120} value={p.settings.practitionerCredentials} onChange={(event) => set('practitionerCredentials', event.target.value)} placeholder="e.g. DHMS"/></label><label>Workspace / clinic label<input maxLength={120} value={p.settings.workspaceLabel} onChange={(event) => set('workspaceLabel', event.target.value)} placeholder="Local workspace"/></label></div><label className="setting-toggle"><span><strong>Show practitioner review badge</strong><small>The reviewer is separate from your profile.</small></span><input type="checkbox" checked={p.settings.showReviewBadge} onChange={(event) => set('showReviewBadge', event.target.checked)}/></label></fieldset></section>
      <section className="panel insight-card"><div className="card-title"><div><h2>Repertorization &amp; workspace</h2><p>Choose how your case workspace behaves.</p></div></div><fieldset className="settings-edit" disabled={!p.ready}><div className="settings-fields"><label>Default symptom intensity weight<select value={p.settings.defaultWeight} onChange={(event) => set('defaultWeight', Number(event.target.value) as Weight)}><option value={1}>+1 · Mild</option><option value={2}>+2 · Clear</option><option value={3}>+3 · Keynote</option></select></label></div>
        {([{ key: 'preloadExample', title: 'Preload example case', note: 'On startup and when clearing a case.' }, { key: 'compactMode', title: 'Compact / high-density mode', note: 'Reduce spacing in remedy lists.' }, { key: 'showPercentages', title: 'Show match percentages', note: 'Display weighted coverage on match cards.' }, { key: 'showCoverageBars', title: 'Show coverage bars', note: 'Display progress bars on match cards.' }, { key: 'showModalityBonus', title: 'Show modality bonus details', note: 'Display the score breakdown on match cards.' }] as const).map((item) => <label className="setting-toggle" key={item.key}><span><strong>{item.title}</strong><small>{item.note}</small></span><input type="checkbox" checked={p.settings[item.key]} onChange={(event) => set(item.key, event.target.checked)}/></label>)}
      </fieldset></section>
      <section className="panel insight-card settings-data"><div className="card-title"><div><h2>Local data, privacy &amp; backups</h2><p>Data and downloads are unencrypted. Use anonymous references only.</p></div></div><div className="storage-stats"><span><strong>{p.ready ? 'Local workspace' : 'Storage unavailable'}</strong>Storage status</span><span><strong>{p.caseCount}</strong>Saved cases</span><span><strong>~{(p.storageBytes / 1024).toFixed(1)} KB</strong>Workspace data</span></div><div className="backup-actions"><button className="button button-primary" disabled={!p.ready || !p.caseCount} onClick={() => p.onExportAllDocuments('pdf')}>Download All Cases (PDF)</button><button className="button button-outline" disabled={!p.ready || !p.caseCount} onClick={() => p.onExportAllDocuments('docx')}>Download All Cases (Word .docx)</button><label className="button button-outline import-button">Import Cases<input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={!p.ready} onChange={p.onImport}/></label></div>
        <p className="view-note">PDF opens the print dialog; select Save as PDF. Restore cases from a Remedy Notes Word (.docx) file. Existing cases will not be overwritten. Word files contain hidden restore data with the original case and displayed remedy notes, even if visible text is later changed or deleted. Imports use that snapshot, not later edits; resaving may remove restore data.</p>
        <div className="danger-zone"><h3>Reset / clear local data</h3><p>Clearing cases retains remedy notes, settings, and the current case. Resetting settings retains all cases and notes.</p>{confirm ? <div className="confirm-row"><strong>{confirm === 'cases' ? 'Permanently clear all saved cases?' : 'Reset all settings to defaults?'}</strong><button className="button danger-button" disabled={!p.ready} onClick={() => { if (confirm === 'cases') p.onClearCases(); else p.onResetSettings(); setConfirm(null) }}>Yes, {confirm === 'cases' ? 'clear cases' : 'reset settings'}</button><button className="button button-outline" onClick={() => setConfirm(null)}>Cancel</button></div> : <div className="backup-actions"><button className="button button-outline" disabled={!p.ready || !p.caseCount} onClick={() => setConfirm('cases')}>Clear saved cases</button><button className="button button-outline" disabled={!p.ready} onClick={() => setConfirm('settings')}>Reset settings</button></div>}</div>
      </section>
    {!p.ready && <p className="view-note" role="status">Settings are unavailable because workspace storage could not be read.</p>}</div>
  </div>
}
