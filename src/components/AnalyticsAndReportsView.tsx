import { useMemo, useState } from 'react'
import { buildAnalytics } from '../services/analytics'
import { rankRemedies } from '../services/matching'
import type { CaseSymptom, DocumentFormat, Remedy, SavedCase, Symptom } from '../types'

interface Props {
  cases: SavedCase[]
  current: { title: string; notes: string; items: CaseSymptom[] }
  includeDraft: boolean
  symptoms: Symptom[]
  remedies: Remedy[]
  onLoad: (entry: SavedCase) => void
  onCopy: (entry?: SavedCase) => void
  onDownload: (entry?: SavedCase) => void
  onExportDocument: (format: DocumentFormat, entry?: SavedCase) => void
  onExportAllDocuments: (format: DocumentFormat) => void
}

type Filter = 'All' | 'Mind' | 'Thermal' | 'General / Modalities'

export function AnalyticsAndReportsView(p: Props) {
  const [filter, setFilter] = useState<Filter>('All')
  const [reportChoice, setReportChoice] = useState('current')
  const [reportOpen, setReportOpen] = useState(false)
  const { cases: savedCases, current, includeDraft } = p
  const cases = useMemo(() => includeDraft ? [...savedCases, current] : savedCases, [savedCases, current, includeDraft])
  const analytics = useMemo(() => buildAnalytics(cases, p.remedies, p.symptoms), [cases, p.remedies, p.symptoms])
  const symptomRows = analytics.symptoms.filter(({ symptom }) => {
    const thermal = symptom.modality && ['heat', 'cold', 'warmth of bed'].includes(symptom.modality.factor)
    if (filter === 'Mind') return symptom.category === 'mental'
    if (filter === 'Thermal') return thermal
    if (filter === 'General / Modalities') return symptom.category === 'general' || symptom.category === 'modality'
    return true
  })
  const selectedCase = reportChoice === 'current' ? undefined : p.cases.find((entry) => `saved:${entry.id}` === reportChoice)
  const report = selectedCase ?? p.current
  const reportResults = rankRemedies({ symptoms: report.items }, p.remedies, p.symptoms)
  const label = (id: string) => p.symptoms.find((item) => item.id === id)?.label ?? id

  return <div className="secondary-view analytics-view">
    <div className="view-heading"><div><div className="section-kicker">LOCAL WORKSPACE INSIGHTS</div><h1>Analytics &amp; Reports</h1><p>Explore patterns in your saved cases and current session.</p></div><span className="live-badge"><span/> LOCAL DATA</span></div>
    <p className="view-note">Counts use saved snapshots{p.includeDraft ? ' plus the current unsaved case' : ''}. Drafts are not stored between sessions. A loaded, unchanged case is not counted twice; the untouched example is excluded.</p>
    <div className="kpi-grid">
      <article className="panel kpi"><span>SAVED CASES</span><strong>{p.cases.length}</strong><small>+ {p.includeDraft ? 1 : 0} current draft</small></article>
      <article className="panel kpi"><span>MOST MATCHED REMEDY</span><strong className="kpi-name">{analytics.remedies[0]?.remedy.name ?? 'No matches yet'}</strong><small>{analytics.remedies[0] ? `${analytics.remedies[0].count} top matches` : 'Add cases to see patterns'}</small></article>
      <article className="panel kpi"><span>TOP SYMPTOM</span><strong className="kpi-name">{analytics.symptoms[0]?.symptom.label ?? 'No symptoms yet'}</strong><small>{analytics.symptoms[0] ? `${analytics.symptoms[0].count} case(s)` : 'No recorded details'}</small></article>
      <article className="panel kpi"><span>AVERAGE CASE RICHNESS</span><strong>{analytics.averageRichness.toFixed(1)}</strong><small>symptoms per case</small></article>
    </div>
    <div className="analytics-grid">
      <section className="panel insight-card"><div className="card-title"><div><h2>Remedy frequency</h2><p>Top-ranked remedy per case with a recorded match.</p></div><span className="section-kicker">TOP MATCHES</span></div><div className="reference-label">REFERENCE DATA · NOT PRESCRIBING GUIDANCE</div>
        {analytics.remedies.length ? <div className="frequency-list">{analytics.remedies.slice(0, 8).map(({ remedy, count }) => <div key={remedy.id}><div className="frequency-label"><strong>{remedy.name}</strong><span>{count} · {Math.round(count / analytics.caseCount * 100)}% of cases</span></div><div className="frequency-track"><span style={{ width: `${count / analytics.caseCount * 100}%` }}/></div></div>)}</div> : <p className="empty-copy">No matched remedies yet. Add symptoms to a case to begin.</p>}
      </section>
      <section className="panel insight-card"><div className="card-title"><div><h2>Symptoms &amp; modalities</h2><p>Frequency and recorded intensity weights.</p></div></div><div className="analytics-tabs" role="group" aria-label="Symptom category">{(['All', 'Mind', 'Thermal', 'General / Modalities'] as const).map((item) => <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}</div>
        {symptomRows.length ? <div className="symptom-breakdown">{symptomRows.slice(0, 10).map(({ symptom, count, weights }) => <div key={symptom.id}><strong>{symptom.label}</strong><span>{count} case(s) <small>· +1 {weights[0]} / +2 {weights[1]} / +3 {weights[2]}</small></span></div>)}</div> : <p className="empty-copy">No symptoms in this category yet.</p>}
      </section>
    </div>
    <section className="panel insight-card"><div className="card-title"><div><h2>Recent case activity</h2><p>Saved snapshots, most recently updated first.</p></div></div>
      {p.cases.length ? <div className="activity-list">{[...p.cases].sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt)).slice(0, 8).map((entry) => { const top = rankRemedies({ symptoms: entry.items }, p.remedies, p.symptoms).find((result) => result.matched.length > 0); return <article key={entry.id}><div><strong>{entry.title}</strong><small>{new Date(entry.savedAt).toLocaleString()} · {entry.items.slice(0, 3).map((item) => label(item.symptomId)).join(', ')}</small><small>Top sample match: {top?.remedy.name ?? 'None'}</small></div><button className="button button-outline" onClick={() => p.onLoad(entry)}>Open in Case Workspace</button></article> })}</div> : <p className="empty-copy">No saved cases yet. Save a case to see recent activity.</p>}
      <div className="reference-label">REFERENCE DATA · NOT PRESCRIBING GUIDANCE</div>
    </section>
    <section className="panel insight-card report-generator"><div className="card-title"><div><h2>Case summary report</h2><p>Generate a local, printable summary. Use anonymous references only.</p></div></div><div className="report-controls"><label>Case<select value={reportChoice} onChange={(event) => { setReportChoice(event.target.value); setReportOpen(false) }}><option value="current">Current case (session)</option>{p.cases.map((entry) => <option value={`saved:${entry.id}`} key={entry.id}>{entry.title} · {new Date(entry.savedAt).toLocaleDateString()}</option>)}</select></label><button className="button button-primary" disabled={!report.items.length || (reportChoice !== 'current' && !selectedCase)} onClick={() => setReportOpen(true)}>Generate Case Summary Report</button></div><div className="document-actions"><button className="button button-outline" disabled={!report.items.length || (reportChoice !== 'current' && !selectedCase)} onClick={() => p.onExportDocument('pdf', selectedCase)}>Export Selected Case (PDF)</button><button className="button button-outline" disabled={!report.items.length || (reportChoice !== 'current' && !selectedCase)} onClick={() => p.onExportDocument('docx', selectedCase)}>Export Selected Case (Word)</button><button className="button button-outline" disabled={!p.cases.length} onClick={() => p.onExportAllDocuments('pdf')}>Export All Saved Cases (PDF)</button><button className="button button-outline" disabled={!p.cases.length} onClick={() => p.onExportAllDocuments('docx')}>Export All Saved Cases (Word)</button></div><p className="backup-hint">PDF opens the print dialog. Word restore data is a snapshot and excludes later edits.</p>
      {reportOpen && (reportChoice === 'current' || selectedCase) && <article className="report-card" id="printable-report"><div className="report-heading"><div><span className="section-kicker">CASE &amp; REPERTORY SUMMARY</span><h2>{report.title || 'Untitled current case'}</h2><p>{selectedCase ? `Saved ${new Date(selectedCase.savedAt).toLocaleString()}` : 'Current session · not a saved snapshot'}</p></div><span className="reference-label">REFERENCE DATA · NOT PRESCRIBING GUIDANCE</span></div><p className="report-notes"><strong>Notes:</strong> {report.notes || 'None'}</p><h3>Recorded symptoms</h3><ul>{report.items.map((item) => <li key={item.symptomId}>{label(item.symptomId)} <strong>+{item.weight}</strong></li>)}</ul><h3>Ranked sample matches</h3>{reportResults.length ? <ol>{reportResults.slice(0, 3).map((result) => <li key={result.remedy.id}>{result.remedy.name} · {result.coverage}% weighted coverage · score {result.score}</li>)}</ol> : <p>No sample matches.</p>}<p className="report-warning">Illustrative, unvalidated associations; not a diagnosis or treatment recommendation. Homeopathy is not proven effective and must not replace evidence-based care.</p><div className="report-actions"><button className="button button-outline" onClick={() => p.onCopy(selectedCase)}>Copy Summary Text</button><button className="button button-outline" onClick={() => p.onDownload(selectedCase)}>Download JSON Backup</button><button className="button button-primary" onClick={() => window.print()}>Print / Save as PDF</button></div></article>}
    </section>
  </div>
}
