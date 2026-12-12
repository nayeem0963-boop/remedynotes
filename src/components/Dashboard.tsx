import { useEffect, useState } from 'react'
import type { ChangeEvent, KeyboardEvent, RefObject } from 'react'
import { popularSymptomGroups, popularSymptomLabels } from '../data/popularSymptoms'
import type { CaseSymptom, DocumentFormat, Remedy, RemedyMatch, SavedCase, Symptom, SymptomCategory, Weight } from '../types'
import { SavedCases } from './SavedCases'
import { AnalyticsAndReportsView } from './AnalyticsAndReportsView'
import { SettingsView } from './SettingsView'
import { symptomCategoryLabel } from '../services/symptomCategory'
import type { WorkspaceSettings } from '../types'
import './Dashboard.css'
import './SecondaryViews.css'

type View = 'matches' | 'grid' | 'browse'
type Section = 'case' | 'matches' | 'profile'
type Refinement = Exclude<SymptomCategory, 'general'>
function navigationFromHash() {
  const hash = window.location.hash
  return hash === '#analytics' ? 'analytics' : hash === '#settings' ? 'settings' : hash === '#saved' ? 'saved' : hash === '#results' ? 'lookup' : 'case'
}

interface Props {
  symptoms: Symptom[]
  remedies: Remedy[]
  selected: CaseSymptom[]
  results: RemedyMatch[]
  suggestions: Symptom[]
  query: string
  setQuery: (value: string) => void
  showSuggestions: boolean
  setShowSuggestions: (value: boolean) => void
  activeSuggestion: number
  setActiveSuggestion: (value: number) => void
  searchRef: RefObject<HTMLInputElement | null>
  onSearchKey: (event: KeyboardEvent<HTMLInputElement>) => void
  addSymptom: (id: string) => void
  addCustom: (label: string) => void
  removeSymptom: (id: string) => void
  clearSymptoms: () => void
  setWeight: (id: string, weight: Weight) => void
  refinements: Partial<Record<Refinement, string>>
  caseTitle: string
  setCaseTitle: (value: string) => void
  caseNotes: string
  setCaseNotes: (value: string) => void
  activeCase?: SavedCase
  hasUnsavedCase: boolean
  onClear: () => void
  onSave: () => void
  onCopy: () => void
  ready: boolean
  cases: SavedCase[]
  onLoad: (entry: SavedCase) => boolean
  onDuplicate: (entry: SavedCase) => void
  onDelete: (entry: SavedCase) => void
  onCopyCase: (entry: SavedCase) => void
  onExport: () => void
  onImport: (event: ChangeEvent<HTMLInputElement>, wordOnly?: boolean) => void
  onAbout: () => void
  onDetail: (remedy: Remedy) => void
  compared: string[]
  onCompareToggle: (id: string) => void
  onCompare: (ids: string[]) => void
  settings: WorkspaceSettings
  storageBytes: number
  onSettingsChange: (settings: WorkspaceSettings) => void
  onResetSettings: () => void
  onClearCases: () => void
  onCopyReport: (entry?: SavedCase) => void
  onDownloadCase: (entry?: SavedCase) => void
  onExportDocument: (format: DocumentFormat, entry?: SavedCase) => void
  onExportAllDocuments: (format: DocumentFormat) => void
}

const categories: { key: Refinement; title: string }[] = [
  { key: 'location', title: 'Location / body part' }, { key: 'modality', title: 'Modalities' },
  { key: 'sensation', title: 'Sensation / character' }, { key: 'mental', title: 'Mental / emotional' },
]

function Matrix({ selected, symptoms, results, full }: { selected: CaseSymptom[]; symptoms: Symptom[]; results: RemedyMatch[]; full?: boolean }) {
  const columns = full ? results : results.slice(0, 4)
  return <div className="matrix-wrap"><div className="matrix-heading"><strong>{full ? 'Repertory grid' : 'Case cross-reference'}</strong><span>Sample associations</span></div>
    {!selected.length || !columns.length ? <p className="empty-copy">Add mapped symptoms to see the cross-reference.</p> : <div className="matrix-scroll"><table className="mini-matrix"><thead><tr><th>Active symptom</th>{columns.map(({ remedy }) => <th key={remedy.id}>{remedy.abbreviation}</th>)}</tr></thead><tbody>
      {selected.map((item) => <tr key={item.symptomId}><th>{symptoms.find((s) => s.id === item.symptomId)?.label ?? item.symptomId}</th>{columns.map(({ remedy }) => <td key={remedy.id}>{remedy.symptomIds.includes(item.symptomId) ? <span className="matrix-dot" aria-label="Association recorded">●</span> : <span aria-label="Not recorded">—</span>}</td>)}</tr>)}
    </tbody></table></div>}
    <p className="matrix-note">● Association recorded · — Not recorded. The sample data does not contain rubric grades.</p>
  </div>
}

export function Dashboard(p: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const [view, setView] = useState<View>(() => navigationFromHash() === 'lookup' ? 'browse' : 'matches')
  const [mobileSection, setMobileSection] = useState<Section>(() => navigationFromHash() === 'lookup' ? 'matches' : 'case')
  const [inspectedId, setInspectedId] = useState<string | null>(null)
  const [remedyQuery, setRemedyQuery] = useState('')
  const [custom, setCustom] = useState('')
  const [showCustom, setShowCustom] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [showAllMatches, setShowAllMatches] = useState(false)
  const [nav, setNav] = useState(navigationFromHash)
  useEffect(() => {
    const syncNavigation = () => {
      const target = navigationFromHash()
      setNav(target)
      if (target === 'lookup') { setView('browse'); setMobileSection('matches') }
      if (target === 'case') { setView('matches'); setMobileSection('case') }
    }
    window.addEventListener('hashchange', syncNavigation)
    return () => window.removeEventListener('hashchange', syncNavigation)
  }, [])
  useEffect(() => {
    if (nav === 'saved') document.getElementById('saved')?.scrollIntoView()
  }, [nav])
  const mapped = new Set(p.remedies.flatMap((remedy) => remedy.symptomIds))
  const inspected = inspectedId ? p.remedies.find((remedy) => remedy.id === inspectedId) : p.results[0]?.remedy
  const related = inspected ? p.remedies.filter((remedy) => remedy.id !== inspected.id && inspected.comparison.toLowerCase().includes(remedy.name.toLowerCase())).slice(0, 3) : []
  const relatedFallback = inspected ? p.results.map((result) => result.remedy).filter((remedy) => remedy.id !== inspected.id).slice(0, 3) : []
  const differentials = related.length ? related : relatedFallback
  const browseResults = p.remedies.filter((remedy) => `${remedy.name} ${remedy.commonName} ${remedy.abbreviation}`.toLowerCase().includes(remedyQuery.trim().toLowerCase()))
  const label = (id: string) => p.symptoms.find((symptom) => symptom.id === id)?.label ?? id
  const inspect = (remedy: Remedy) => { setInspectedId(remedy.id); setMobileSection('profile') }
  const navTo = (target: string) => { setNav(target); if (target === 'lookup') { setView('browse'); setMobileSection('matches') } else if (target === 'case') { setView('matches'); setMobileSection('case') } }
  const modalityLabels = (direction: 'better' | 'worse') => inspected?.symptomIds.flatMap((id) => {
    const symptom = p.symptoms.find((item) => item.id === id)
    return symptom?.modality?.direction === direction ? [symptom.label] : []
  }).join(', ') || 'Not recorded in structured data'

  return <div className={`app-shell dashboard ${collapsed ? 'is-collapsed' : ''} ${p.settings.compactMode ? 'compact-mode' : ''}`}>
    <aside className="sidebar">
      <a className="brand" href="#workspace" onClick={() => navTo('case')} aria-label="Remedy Notes home"><span className="brand-mark">❧</span><span className="side-text">Remedy <span className="brand-light">Notes</span><small>PRACTITIONER WORKSPACE</small></span></a>
      <div className="side-label side-text">WORKSPACE</div>
      <nav aria-label="Main navigation">
        <a className={`nav-item ${nav === 'case' ? 'active' : ''}`} href="#workspace" onClick={() => navTo('case')} aria-label="Case workspace" title="Case workspace"><span className="nav-icon">▦</span><span className="side-text">Case workspace</span></a>
        <a className={`nav-item ${nav === 'lookup' ? 'active' : ''}`} href="#results" onClick={() => navTo('lookup')} aria-label="Remedy lookup" title="Remedy lookup"><span className="nav-icon">⌕</span><span className="side-text">Remedy lookup</span></a>
        <a className={`nav-item ${nav === 'saved' ? 'active' : ''}`} href="#saved" onClick={() => navTo('saved')} aria-label="Saved cases" title="Saved cases"><span className="nav-icon">▤</span><span className="side-text">Saved cases</span></a>
        <a className={`nav-item ${nav === 'analytics' ? 'active' : ''}`} href="#analytics" onClick={() => navTo('analytics')} aria-label="Analytics & Reports" title="Analytics & Reports"><span className="nav-icon">▥</span><span className="side-text">Analytics &amp; Reports</span></a>
        <a className={`nav-item ${nav === 'settings' ? 'active' : ''}`} href="#settings" onClick={() => navTo('settings')} aria-label="Settings" title="Settings"><span className="nav-icon">⚙</span><span className="side-text">Settings</span></a>
      </nav>
      <div className="sidebar-spacer"/>
      {p.settings.showReviewBadge && <button className="trust-row" onClick={p.onAbout} aria-label="View reviewer credentials" title="View reviewer credentials"><span className="trust-avatar">SA</span><span className="side-text"><strong>Clinically Reviewed</strong><small>Dr. Sayeed Ahmad, DHMS</small></span><span className="side-text trust-chevron">›</span></button>}
      <button className="collapse-toggle" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>{collapsed ? '»' : '«'} <span className="side-text">Collapse sidebar</span></button>
    </aside>
    <main className="main" id="workspace">
      <header className="case-header">
        <div className="context-top"><div className="breadcrumb"><span>{p.settings.workspaceLabel || 'Local workspace'}</span><span>›</span><strong>{nav === 'analytics' ? 'Analytics & Reports' : nav === 'settings' ? 'Settings' : 'Case workspace'}</strong>{nav !== 'analytics' && nav !== 'settings' && <><span className="breadcrumb-case">/ {p.caseTitle || 'Current case'}</span><span className="active-pill">● Active</span><span className="unsaved">{p.hasUnsavedCase ? 'Unsaved changes' : p.activeCase ? 'Saved locally' : 'Current session'}</span></>}</div><div className="topbar-right"><span className="status-dot"/> Local workspace · unencrypted {p.settings.practitionerName && <span>{p.settings.practitionerName}{p.settings.practitionerCredentials ? `, ${p.settings.practitionerCredentials}` : ''}</span>}<span className="top-avatar">RN</span></div></div>
        {nav !== 'analytics' && nav !== 'settings' && <div className="metadata-strip"><div><strong>{p.caseTitle || 'Current case'}</strong><span>•</span><span>{p.selected.length} active symptoms</span><span>•</span><span>{p.activeCase ? `Saved ${new Date(p.activeCase.savedAt).toLocaleString()}` : 'Not saved'}</span><span>•</span><span>Anonymous references only</span></div><button className="button button-outline" onClick={p.onClear}>Clear case</button></div>}
      </header>
      <div className="content">
        <div className="clinical-disclaimer"><strong>Reference and study only.</strong> Sample associations are not validated; homeopathy is not proven effective and must not replace evidence-based care. <button onClick={p.onAbout}>About &amp; review</button></div>
        {nav === 'analytics' ? <AnalyticsAndReportsView cases={p.cases} current={{ title: p.caseTitle, notes: p.caseNotes, items: p.selected }} includeDraft={p.hasUnsavedCase && p.selected.length > 0} symptoms={p.symptoms} remedies={p.remedies} onLoad={(entry) => { if (p.onLoad(entry)) { setNav('case'); setMobileSection('case'); setInspectedId(null) } }} onCopy={p.onCopyReport} onDownload={p.onDownloadCase} onExportDocument={p.onExportDocument} onExportAllDocuments={p.onExportAllDocuments}/> : nav === 'settings' ? <SettingsView settings={p.settings} ready={p.ready} caseCount={p.cases.length} storageBytes={p.storageBytes} onChange={p.onSettingsChange} onImport={(event) => p.onImport(event, true)} onExportAllDocuments={p.onExportAllDocuments} onClearCases={p.onClearCases} onResetSettings={p.onResetSettings}/> : <>
        <div className="mobile-tabs" role="group" aria-label="Workspace panels">{([['case', '01 Case'], ['matches', '02 Matches'], ['profile', '03 Profile']] as const).map(([id, title]) => <button key={id} aria-pressed={mobileSection === id} onClick={() => setMobileSection(id)}>{title}</button>)}</div>
        <div className={`workspace-grid show-${mobileSection}`}>
          <section className="panel intake-panel workspace-panel" aria-labelledby="case-title">
            <div className="panel-heading"><span className="step-icon">✳</span><div><div className="section-kicker">STEP 01</div><h2 id="case-title">Build your case</h2><p>Capture the details that stand out.</p></div></div>
            <div className="panel-rule"/>
            <label className="field-label" htmlFor="symptom-search">Search symptoms <span>QUICK ADD</span></label>
            <div className="search-wrap"><span aria-hidden="true">⌕</span><input ref={p.searchRef} id="symptom-search" placeholder="Search symptoms, sensations, modalities..." autoComplete="off" value={p.query} onChange={(event) => { p.setQuery(event.target.value); p.setActiveSuggestion(0); p.setShowSuggestions(true) }} onFocus={() => p.setShowSuggestions(true)} onKeyDown={p.onSearchKey} role="combobox" aria-expanded={p.showSuggestions && p.suggestions.length > 0} aria-controls="suggestions" aria-autocomplete="list" aria-activedescendant={p.showSuggestions && p.suggestions[p.activeSuggestion] ? `suggestion-${p.suggestions[p.activeSuggestion].id}` : undefined}/>
              {p.showSuggestions && p.query.trim() && <div className="suggestions" id="suggestions" role="listbox">{p.suggestions.length ? p.suggestions.map((item, index) => <button id={`suggestion-${item.id}`} role="option" aria-selected={index === p.activeSuggestion} key={item.id} onMouseDown={(event) => event.preventDefault()} onClick={() => { p.addSymptom(item.id); p.searchRef.current?.focus() }}><span>{item.label}</span><small>{item.category}</small></button>) : <div className="no-suggestion">No available symptoms found.</div>}</div>}
            </div>
            <div className="section-heading"><h3>Active symptoms <span className="count-badge">{p.selected.length}</span></h3><button className="text-button" onClick={p.clearSymptoms} disabled={!p.selected.length}>Clear all</button></div>
            <div className="active-list">{p.selected.length ? p.selected.map((item) => { const symptom = p.symptoms.find((entry) => entry.id === item.symptomId); if (!symptom) return null; return <div className="active-row" key={item.symptomId}><button className={`weight-pill weight-${item.weight}`} title="Change weight" aria-label={`Weight for ${symptom.label}: ${item.weight}. Click to cycle.`} onClick={() => p.setWeight(item.symptomId, item.weight === 3 ? 1 : (item.weight + 1) as Weight)}>+{item.weight}</button><span className="active-name">{symptom.label}{!mapped.has(item.symptomId) && <small> No sample associations</small>}</span><span className="category-tag">{symptomCategoryLabel(symptom)}</span><button className="remove-button" aria-label={`Remove ${symptom.label}`} onClick={() => p.removeSymptom(item.symptomId)}>×</button></div> }) : <p className="empty-copy">Add a symptom to begin.</p>}</div>
            <p className="weight-help">Select a weight to cycle from +1 to +3. Weights affect match scores.</p>
            <div className="section-heading"><h3>Quick pick</h3><span>ADD OR REMOVE</span></div>
            <div className="quick-groups">{popularSymptomGroups.map((group) => <div className="quick-group" key={group.title}><h4>{group.title}</h4><div className="quick-tags">{(showAll ? group.ids : group.ids.slice(0, 4)).map((id) => { const symptom = p.symptoms.find((item) => item.id === id); if (!symptom) return null; const selected = p.selected.some((item) => item.symptomId === id); return <button key={id} aria-pressed={selected} onClick={() => selected ? p.removeSymptom(id) : p.addSymptom(id)}>{selected ? '✓' : '+'} {popularSymptomLabels[id] ?? symptom.label}{!mapped.has(id) ? ' *' : ''}</button> })}</div></div>)}</div>
            <button className="popular-toggle" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : 'Show all symptoms'}</button>
            <p className="unmapped-hint">* No sample associations; still included in coverage.</p>
            {showCustom ? <form className="custom-form" onSubmit={(event) => { event.preventDefault(); if (!custom.trim()) return; p.addCustom(custom); setCustom(''); setShowCustom(false) }}><label className="sr-only" htmlFor="custom-symptom">Custom symptom</label><input id="custom-symptom" maxLength={120} value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Custom symptom" autoFocus/><button className="button button-primary">Add</button><button type="button" className="text-button" onClick={() => setShowCustom(false)}>Cancel</button></form> : <button className="custom-add" onClick={() => setShowCustom(true)}>+ Add custom symptom</button>}
            <div className="document-actions"><button className="button button-outline" disabled={!p.selected.length} onClick={() => p.onExportDocument('pdf')}>Export Current Case (PDF)</button><button className="button button-outline" disabled={!p.selected.length} onClick={() => p.onExportDocument('docx')}>Export Current Case (Word)</button></div><p className="backup-hint">PDF opens the print dialog; choose Save as PDF. Word restore data is a snapshot and excludes later edits.</p>
            <details className="case-details"><summary>Refine &amp; save case</summary><div className="filter-grid">{categories.map((category) => <label key={category.key}><span>{category.title}</span><select value={p.refinements[category.key] ?? ''} onChange={(event) => { const id = event.target.value; if (id) p.addSymptom(id); else if (p.refinements[category.key]) p.removeSymptom(p.refinements[category.key]!) }}><option value="">Select a detail</option>{p.symptoms.filter((item) => item.category === category.key).map((item) => <option key={item.id} value={item.id}>{item.label}{mapped.has(item.id) ? '' : ' (no sample associations)'}</option>)}</select></label>)}</div>
              <div className="case-fields"><label>Case title / anonymous reference ID<input value={p.caseTitle} onChange={(event) => p.setCaseTitle(event.target.value)} placeholder="e.g. Case 014" maxLength={120}/></label><label>Chief complaint / notes<textarea value={p.caseNotes} onChange={(event) => p.setCaseNotes(event.target.value)} rows={3} placeholder="Do not enter identifying information"/></label><p>Stored unencrypted in this browser; use anonymous references only.</p></div><div className="case-form-actions"><button className="save-case" onClick={p.onSave} disabled={!p.ready}>{p.activeCase ? 'Update saved case' : 'Save case'}</button><button className="save-case" onClick={p.onCopy} disabled={!p.selected.length}>Copy summary</button></div></details>
          </section>
          <section className="panel results-panel workspace-panel" id="results" aria-labelledby="results-title">
            <div className="results-header"><div className="panel-heading"><span className="step-icon">✧</span><div><div className="section-kicker">STEP 02</div><h2 id="results-title">Remedy matches</h2><p>{p.results.length} matches from your case</p></div></div><span className="live-badge"><span/> LOCAL DATA</span></div>
            <div className="mode-tabs" role="group" aria-label="Remedy view">{([['matches', 'Case matches'], ['grid', 'Repertory Grid'], ['browse', 'Browse remedies']] as const).map(([id, text]) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>{text}</button>)}</div>
            {view === 'grid' ? <Matrix selected={p.selected} symptoms={p.symptoms} results={p.results} full/> : view === 'browse' ? <><label className="browse-search">Search remedy name<input type="search" value={remedyQuery} onChange={(event) => setRemedyQuery(event.target.value)} placeholder="Name, common name or abbreviation"/></label><div className="results-meta">{browseResults.length} REMEDIES</div><div className="browse-list">{browseResults.map((remedy) => <div className="browse-row" key={remedy.id}><button onClick={() => inspect(remedy)}><span className={`remedy-avatar ${remedy.color}`}>{remedy.abbreviation}</span><span><strong>{remedy.name}</strong><small>{remedy.commonName}</small></span></button><label className="compare-check"><input type="checkbox" checked={p.compared.includes(remedy.id)} disabled={!p.compared.includes(remedy.id) && p.compared.length >= 3} onChange={() => p.onCompareToggle(remedy.id)}/> Compare <span className="sr-only">{remedy.name}</span></label></div>)}</div>{!browseResults.length && <p className="empty-copy">No remedies found.</p>}</> : <><div className="results-meta"><span>{p.results.length} REMEDIES FOUND</span>{p.settings.showPercentages && <span>WEIGHTED COVERAGE</span>}</div><div className="results-list">{p.results.length ? (showAllMatches ? p.results : p.results.slice(0, 4)).map((result, index) => <article className={`rank-card ${index === 0 ? 'rank-top' : ''} ${inspected?.id === result.remedy.id ? 'is-inspected' : ''}`} key={result.remedy.id}><button className="rank-select" onClick={() => inspect(result.remedy)} aria-pressed={inspected?.id === result.remedy.id}><div className="result-top"><div className="result-identity"><span className={`remedy-avatar ${result.remedy.color}`}>{result.remedy.abbreviation}</span><span><span className="remedy-name">{result.remedy.name}</span><span className="common-name">{result.remedy.commonName}</span></span></div>{p.settings.showPercentages && <div className="score"><strong>{result.coverage}%</strong><span>COVERAGE</span></div>}</div>{index === 0 && result.matched.length > 0 && <span className="top-match">TOP MATCH</span>}{p.settings.showCoverageBars && <div className="coverage-track"><span style={{ width: `${result.coverage}%` }}/></div>}{index === 0 && <p className="keynote">{result.remedy.keynote}</p>}<p className="rank-meta">{result.matched.length} of {p.selected.length} symptoms · score {result.score}{p.settings.showModalityBonus && ` (${result.matchedWeight} matched + ${result.modalityBonus} modality − ${result.conflictPenalty} conflict)`}</p><div className="match-tags">{result.matched.slice(0, index === 0 ? 4 : 2).map((item) => <span key={item.symptomId}>{label(item.symptomId)}</span>)}</div>{result.conflicts.map(({ caseSymptom, remedySymptomId }) => <p className="conflict-note" key={caseSymptom.symptomId}>Conflict: {label(caseSymptom.symptomId)} / {label(remedySymptomId)}</p>)}</button><label className="compare-check"><input type="checkbox" checked={p.compared.includes(result.remedy.id)} disabled={!p.compared.includes(result.remedy.id) && p.compared.length >= 3} onChange={() => p.onCompareToggle(result.remedy.id)}/> Compare <span className="sr-only">{result.remedy.name}</span></label></article>) : <p className="empty-copy">No matches yet. Add symptoms or browse remedies.</p>}</div>{p.results.length > 4 && <button className="popular-toggle" onClick={() => setShowAllMatches(!showAllMatches)}>{showAllMatches ? 'Show fewer matches' : `Show all ${p.results.length} matches`}</button>}<Matrix selected={p.selected} symptoms={p.symptoms} results={p.results}/><p className="results-footnote">Score reflects sample overlap, not clinical effectiveness.</p></>}
          </section>
          <section className="panel profile-panel workspace-panel" aria-labelledby="profile-title">
            <div className="panel-heading"><span className="step-icon">▧</span><div><div className="section-kicker">STEP 03</div><h2 id="profile-title">Materia Medica</h2><p>{inspected ? `Active inspection of ${inspected.name}` : 'Select a remedy to inspect'}</p></div></div><div className="panel-rule"/>
            {inspected ? <><div className="profile-identity"><span className={`remedy-avatar large ${inspected.color}`}>{inspected.abbreviation}</span><div><span className="section-kicker">MATERIA MEDICA QUICK-DRAWER</span><h3>{inspected.name}</h3><p>{inspected.commonName || 'Common name not recorded'}</p></div></div><div className="profile-facts"><span>BOTANICAL FAMILY <strong>Not recorded</strong></span><span>COMMON NAME <strong>{inspected.commonName || 'Not recorded'}</strong></span></div>
              <div className="drawer-section"><h3>Clinical keynotes &amp; mind</h3><p className="drawer-keynote">{inspected.keynote}</p><p>{inspected.mental}</p><p>{inspected.physical}</p></div>
              <div className="drawer-section"><h3>Modalities &amp; triggers</h3><p><strong>Better:</strong> {modalityLabels('better')}</p><p><strong>Worse:</strong> {modalityLabels('worse')}</p><p className="profile-reference">{inspected.modalities}</p></div>
              <div className="drawer-section"><h3>Differential / compare</h3><p>{inspected.comparison || 'No differential notes recorded.'}</p>{differentials.length > 0 && <><p className="profile-reference">{related.length ? 'Referenced remedies' : 'Other case matches (not established differentials)'}</p><div className="differential-list">{differentials.map((remedy) => <button key={remedy.id} onClick={() => inspect(remedy)}><strong>{remedy.name}</strong><span>{remedy.keynote}</span><b>›</b></button>)}</div></>}</div>
              <div className="drawer-actions"><button className="button button-outline" disabled title="Prescription management is not available">+ Add to prescription</button><button className="button button-primary" onClick={() => p.onDetail(inspected)}>View full Materia Medica</button><button className="button button-outline" disabled={!differentials.length} onClick={() => p.onCompare([inspected.id, ...differentials.slice(0, 2).map((remedy) => remedy.id)])}>Compare remedies</button></div><p className="drawer-note">Prescription management is not available. For reference and study only.</p></> : <p className="empty-copy">Your selected remedy profile will appear here.</p>}
          </section>
        </div>
        <SavedCases cases={p.cases} ready={p.ready} onLoad={(entry) => { if (p.onLoad(entry)) { setNav('case'); setMobileSection('case'); setInspectedId(null) } }} onDuplicate={p.onDuplicate} onDelete={p.onDelete} onCopy={p.onCopyCase} onExport={p.onExport} onImport={p.onImport} onExportDocument={p.onExportDocument} onExportAllDocuments={p.onExportAllDocuments}/>
        </>}
        <footer className="page-footer"><span>Practitioner reference and study only.</span><span>ILLUSTRATIVE REPERTORY · LOCAL DATA</span></footer>
      </div>
    </main>
  </div>
}
