import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent, ReactNode } from 'react'
import { Comparison } from './components/Comparison'
import { AboutReview } from './components/AboutReview'
import { RemedyCard } from './components/RemedyCard'
import { RemedyDetail } from './components/RemedyDetail'
import { SavedCases } from './components/SavedCases'
import { localRepertory } from './data/repository'
import { essentialSymptomIds, popularSymptomGroups, popularSymptomLabels } from './data/popularSymptoms'
import { rankRemedies, searchSymptoms } from './services/matching'
import { formatCaseSummary } from './services/caseSummary'
import { mergeWorkspace, parseWorkspace, readWorkspace, workspaceKey } from './services/workspaceStorage'
import type { CaseSymptom, Remedy, RemedyMatch, SavedCase, SymptomCategory, Weight, WorkspaceData } from './types'
import './App.css'

const symptoms = localRepertory.getSymptoms()
const remedies = localRepertory.getRemedies()
type IconName = 'leaf' | 'search' | 'plus' | 'close' | 'chevron' | 'sparkle' | 'sliders' | 'clock' | 'bookmark' | 'arrow' | 'info' | 'copy' | 'check' | 'trash' | 'grid' | 'book'

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    leaf: <><path d="M20 4c-8 0-14 3-14 10a5 5 0 0 0 5 5c7 0 9-7 9-15Z"/><path d="M4 21c2-5 5-8 11-11"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    sparkle: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z"/></>,
    sliders: <><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></>,
    clock: <><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></>,
    bookmark: <path d="M6 4h12v17l-6-4-6 4V4Z"/>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>,
    copy: <><rect x="8" y="8" width="11" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    trash: <><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7M10 11v5m4-5v5"/></>,
    grid: <><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></>,
    book: <><path d="M12 6c-2-2-5-2-8-1v14c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1Zm0 0v14"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

const exampleCase: CaseSymptom[] = [
  { symptomId: 'head', weight: 2 },
  { symptomId: 'throbbing', weight: 3 },
  { symptomId: 'worse-motion', weight: 2 },
  { symptomId: 'thirst', weight: 1 },
]
type RefinementCategory = Exclude<SymptomCategory, 'general'>
const categories: { key: RefinementCategory; title: string; placeholder: string }[] = [
  { key: 'location', title: 'Location / body part', placeholder: 'Select a location' },
  { key: 'modality', title: 'Modalities', placeholder: 'Select a modality' },
  { key: 'sensation', title: 'Sensation / character', placeholder: 'Select a sensation' },
  { key: 'mental', title: 'Mental / emotional', placeholder: 'Select a state' },
]
const mappedSymptomIds = new Set(remedies.flatMap((remedy) => remedy.symptomIds))
function refinementsFromCase(items: CaseSymptom[]): Partial<Record<RefinementCategory, string>> {
  const values: Partial<Record<RefinementCategory, string>> = {}
  for (const item of items) {
    const category = symptoms.find((symptom) => symptom.id === item.symptomId)?.category
    if (category && category !== 'general') values[category] = item.symptomId
  }
  return values
}
function App() {
  const [selected, setSelected] = useState<CaseSymptom[]>(exampleCase)
  const [refinements, setRefinements] = useState(() => refinementsFromCase(exampleCase))
  const [showAllPopular, setShowAllPopular] = useState(false)
  const [query, setQuery] = useState('')
  const [activeSuggestion, setActiveSuggestion] = useState(0)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [detail, setDetail] = useState<RemedyMatch | null>(null)
  const [storageInitial] = useState(() => {
    try { return { data: readWorkspace(localStorage, symptoms), ready: true, notice: '' } }
    catch { return { data: { version: 2 as const, cases: [], remedyNotes: {} }, ready: false, notice: 'Saved data could not be read. Storage may be unavailable or contain invalid data; existing data has not been overwritten.' } }
  })
  const [workspace, setWorkspace] = useState<WorkspaceData>(storageInitial.data)
  const [notice, setNotice] = useState(storageInitial.notice)
  const [copied, setCopied] = useState(false)
  const [caseTitle, setCaseTitle] = useState('')
  const [caseNotes, setCaseNotes] = useState('')
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState('')
  const [browse, setBrowse] = useState(false)
  const [remedyQuery, setRemedyQuery] = useState('')
  const [compared, setCompared] = useState<string[]>([])
  const [showComparison, setShowComparison] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const modalRef = useRef<HTMLElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const results = useMemo(() => rankRemedies({ symptoms: selected }, remedies, symptoms), [selected])
  const suggestions = useMemo(() => searchSymptoms(query, symptoms).filter((item) => !selected.some((entry) => entry.symptomId === item.id)).slice(0, 7), [query, selected])
  const comparisonRemedies = compared.flatMap((id) => remedies.filter((remedy) => remedy.id === id))
  const browsedRemedies = remedies.filter((remedy) => `${remedy.name} ${remedy.commonName} ${remedy.abbreviation}`.toLowerCase().includes(remedyQuery.trim().toLowerCase()))
  const isModalOpen = Boolean(detail) || showComparison || showAbout
  const activeCase = workspace.cases.find((entry) => entry.id === activeCaseId)
  const hasUnsavedCase = activeCase
    ? caseTitle !== activeCase.title || caseNotes !== activeCase.notes || JSON.stringify(selected) !== JSON.stringify(activeCase.items)
    : Boolean(caseTitle || caseNotes || (selected.length && JSON.stringify(selected) !== JSON.stringify(exampleCase)))

  useEffect(() => {
    if (!isModalOpen) return
    return () => { returnFocusRef.current?.focus() }
  }, [isModalOpen])

  useEffect(() => {
    if (!detail && !showComparison && !showAbout) return
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (detail && noteDraft !== (workspace.remedyNotes[detail.remedy.id] ?? '') && !window.confirm('Discard unsaved remedy note changes?')) return
        setDetail(null); setShowComparison(false); setShowAbout(false)
      }
      if (event.key !== 'Tab') return
      const controls = modalRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not(:disabled), input:not(:disabled)')
      if (!controls?.length) return
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [detail, showComparison, showAbout, noteDraft, workspace.remedyNotes])

  function addSymptom(id: string) {
    if (!id) return
    setSelected((current) => current.some((item) => item.symptomId === id) ? current : [...current, { symptomId: id, weight: 1 }])
    const category = symptoms.find((item) => item.id === id)?.category
    if (category && category !== 'general') setRefinements((current) => ({ ...current, [category]: id }))
    setQuery('')
    setShowSuggestions(false)
    setActiveSuggestion(0)
  }

  function removeSymptom(id: string) {
    setSelected((current) => current.filter((item) => item.symptomId !== id))
    setRefinements((current) => {
      const next = { ...current }
      for (const category of categories) if (next[category.key] === id) delete next[category.key]
      return next
    })
  }

  function clearSymptoms() { setSelected([]); setRefinements({}) }

  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && suggestions.length) { event.preventDefault(); setShowSuggestions(true); setActiveSuggestion((index) => (index + 1) % suggestions.length) }
    if (event.key === 'ArrowUp' && suggestions.length) { event.preventDefault(); setShowSuggestions(true); setActiveSuggestion((index) => (index - 1 + suggestions.length) % suggestions.length) }
    if (event.key === 'Enter' && suggestions.length) { event.preventDefault(); addSymptom(suggestions[activeSuggestion]?.id ?? suggestions[0].id) }
    if (event.key === 'Escape') setShowSuggestions(false)
  }

  function persistWorkspace(next: WorkspaceData): boolean {
    try { localStorage.setItem(workspaceKey, JSON.stringify(next)); setWorkspace(next); return true }
    catch { setNotice('Could not save data in this browser. Check your storage settings.'); return false }
  }

  function saveCase() {
    if (!selected.length || !caseTitle.trim()) { setNotice('Add at least one symptom and a case title before saving.'); return }
    const entry: SavedCase = { id: activeCaseId ?? crypto.randomUUID(), title: caseTitle.trim(), notes: caseNotes, items: selected.map((item) => ({ ...item })), savedAt: new Date().toISOString() }
    if (persistWorkspace({ ...workspace, cases: [entry, ...workspace.cases.filter((item) => item.id !== entry.id)] })) {
      setActiveCaseId(entry.id); setNotice('Case saved locally.')
    }
  }

  async function copySummary(result?: RemedyMatch, saved?: SavedCase) {
    const items = saved?.items ?? selected
    const ranked = saved ? rankRemedies({ symptoms: items }, remedies, symptoms) : results
    const text = formatCaseSummary({ symptoms: items }, ranked, symptoms, result, saved ?? { title: caseTitle, notes: caseNotes })
    try { await navigator.clipboard.writeText(text); setCopied(true); setNotice('Case summary copied.') }
    catch { setNotice('Could not copy the summary. Please check clipboard permissions.') }
  }

  function matchForRemedy(remedy: Remedy): RemedyMatch {
    return results.find((result) => result.remedy.id === remedy.id) ?? { remedy, matched: [], conflicts: [], score: 0, coverage: 0, matchedWeight: 0, totalWeight: selected.reduce((sum, item) => sum + item.weight, 0), modalityBonus: 0, conflictPenalty: 0 }
  }
  function openDetail(result: RemedyMatch) { returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setCopied(false); setNoteDraft(workspace.remedyNotes[result.remedy.id] ?? ''); setDetail(result) }
  function openAbout() { returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setShowAbout(true) }
  function closeDetail() {
    if (detail && noteDraft !== (workspace.remedyNotes[detail.remedy.id] ?? '') && !window.confirm('Discard unsaved remedy note changes?')) return
    setDetail(null)
  }
  function toggleCompare(id: string) { setCompared((current) => current.includes(id) ? current.filter((item) => item !== id) : current.length < 3 ? [...current, id] : current) }
  function applyCase(entry: SavedCase) {
    setSelected(entry.items.map((item) => ({ ...item }))); setRefinements(refinementsFromCase(entry.items)); setCaseTitle(entry.title); setCaseNotes(entry.notes); setActiveCaseId(entry.id); setQuery(''); setBrowse(false)
    window.location.hash = 'workspace'
    setNotice('Saved case loaded.')
  }
  function confirmDiscard() { return !hasUnsavedCase || window.confirm('Discard unsaved case changes?') }
  function loadCase(entry: SavedCase) { if (confirmDiscard()) applyCase(entry) }
  function duplicateCase(entry: SavedCase) {
    if (!confirmDiscard()) return
    const copy: SavedCase = { ...entry, id: crypto.randomUUID(), title: `${entry.title} (follow-up)`, savedAt: new Date().toISOString(), items: entry.items.map((item) => ({ ...item })) }
    if (persistWorkspace({ ...workspace, cases: [copy, ...workspace.cases] })) { applyCase(copy); setNotice('Follow-up copy created and loaded.') }
  }
  function deleteCase(entry: SavedCase) {
    if (!window.confirm(`Delete saved case "${entry.title}"?`)) return
    if (persistWorkspace({ ...workspace, cases: workspace.cases.filter((item) => item.id !== entry.id) })) { if (activeCaseId === entry.id) setActiveCaseId(null); setNotice('Saved case deleted.') }
  }
  function exportBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a'); link.href = url; link.download = 'remedynotes-backup.json'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const imported = parseWorkspace(JSON.parse(await file.text()), symptoms)
      const merged = mergeWorkspace(workspace, imported)
      if (persistWorkspace(merged.data)) setNotice(`Backup imported: ${merged.addedCases} cases added; ${merged.skippedCases} existing case IDs and ${merged.skippedNotes} conflicting remedy notes skipped.`)
    } catch (error) { setNotice(`Backup not imported: ${error instanceof Error ? error.message : 'Invalid file.'}`) }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Remedy Notes home"><span className="brand-mark"><Icon name="leaf" size={23}/></span><span>Remedy <span className="brand-light">Notes</span><small>PRACTITIONER WORKSPACE</small></span></a>
        <div className="side-label">WORKSPACE</div>
        <nav aria-label="Main navigation"><a className="nav-item active" href="#workspace"><Icon name="grid"/> Case workspace <span className="nav-dot"/></a><a className="nav-item" href="#results" onClick={() => setBrowse(true)}><Icon name="book"/> Remedy lookup</a><a className="nav-item" href="#saved"><Icon name="bookmark"/> Saved cases</a><a className="nav-item" href="#about-review" onClick={(event) => { event.preventDefault(); openAbout() }}><Icon name="info"/> About &amp; Review</a></nav>
        <div className="sidebar-bottom"><div className="sidebar-note-icon"><Icon name="sparkle" size={19}/></div><span className="review-badge">CLINICALLY REVIEWED</span><strong>A little more clarity.</strong><p>Features reviewed by Dr. Sayeed Ahmad, DHMS, MCom (1st Class First)</p><a className="credentials-link" href="#about-review" onClick={(event) => { event.preventDefault(); openAbout() }}>View credentials <Icon name="arrow" size={13}/></a></div>
        <div className="side-footer"><span className="avatar">RN</span><div><strong>Remedy Notes</strong><small>Local workspace</small></div><span className="online-dot"/></div>
      </aside>

      <main className="main" id="workspace">
        <header className="topbar"><div className="breadcrumb">Workspace <Icon name="chevron" size={13}/> <strong>Case workspace</strong></div><div className="topbar-right"><span className="status-dot"/> Local workspace · unencrypted <span className="top-avatar">RN</span></div></header>
        <div className="content">
          <div className="page-heading"><div><div className="eyebrow"><Icon name="sparkle" size={14}/> YOUR REPERTORY WORKSPACE</div><h1>Find the whole picture<span>.</span></h1><p>Bring the details together. Discover remedies that resonate.</p><p className="example-note">An illustrative example case is preloaded; replace it with your own details.</p></div><button className="button button-outline clear-button" onClick={() => { if (!confirmDiscard()) return; clearSymptoms(); setQuery(''); setCaseTitle(''); setCaseNotes(''); setActiveCaseId(null) }}><Icon name="trash" size={16}/> Clear case</button></div>

          {notice && <div className="notice" role="status">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}><Icon name="close" size={15}/></button></div>}

          <div className="workspace-grid">
            <section className="panel intake-panel" aria-labelledby="case-title">
              <div className="panel-heading"><div className="heading-icon"><Icon name="sliders" size={19}/></div><div><div className="section-kicker">STEP 01</div><h2 id="case-title">Build your case</h2><p>Add the symptoms and details that stand out.</p></div></div>
              <div className="section-divider"/>
              <label className="field-label" htmlFor="symptom-search">Search symptoms <span>QUICK ADD</span></label>
              <div className="search-wrap"><Icon name="search" size={19}/><input ref={searchRef} id="symptom-search" placeholder="Search a symptom, sensation..." autoComplete="off" value={query} onChange={(event) => { setQuery(event.target.value); setActiveSuggestion(0); setShowSuggestions(true) }} onFocus={() => setShowSuggestions(true)} onKeyDown={handleSearchKey} role="combobox" aria-expanded={showSuggestions && suggestions.length > 0} aria-controls="suggestions" aria-autocomplete="list" aria-activedescendant={showSuggestions && suggestions[activeSuggestion] ? `suggestion-${suggestions[activeSuggestion].id}` : undefined}/><span className="search-shortcut">↵</span>
                {showSuggestions && query.trim() && <div className="suggestions" id="suggestions" role="listbox">{suggestions.length ? suggestions.map((item, index) => <button id={`suggestion-${item.id}`} role="option" aria-selected={index === activeSuggestion} key={item.id} onMouseDown={(event) => event.preventDefault()} onClick={() => { addSymptom(item.id); searchRef.current?.focus() }}><span>{item.label}</span><small>{item.category}</small></button>) : <div className="no-suggestion">No available symptoms found.</div>}</div>}
              </div>
              <div className="quick-label">Popular symptoms <span>Click to add or remove</span></div>
              <div id="popular-symptoms">
                {(showAllPopular ? popularSymptomGroups : [{ title: 'Essentials', ids: essentialSymptomIds }]).map((group) => <div className="quick-group" key={group.title}>
                  {showAllPopular && <h4>{group.title}</h4>}
                  <div className="quick-tags">{group.ids.map((id) => { const symptom = symptoms.find((item) => item.id === id)!; const label = popularSymptomLabels[id] ?? symptom.label; const isSelected = selected.some((item) => item.symptomId === id); const isMapped = mappedSymptomIds.has(id); return <button key={id} type="button" aria-pressed={isSelected} aria-label={`${label}${isMapped ? '' : ' (no sample remedy associations)'}`} onClick={() => isSelected ? removeSymptom(id) : addSymptom(id)}><Icon name={isSelected ? 'check' : 'plus'} size={13}/>{label}{!isMapped && <span aria-hidden="true">*</span>}</button> })}</div>
                </div>)}
              </div>
              <button className="popular-toggle" type="button" aria-expanded={showAllPopular} aria-controls="popular-symptoms" onClick={() => setShowAllPopular((current) => !current)}>{showAllPopular ? 'Show fewer symptoms' : 'Show all symptoms'}</button>
              <p className="unmapped-hint">* No sample remedy associations. These details still count toward case coverage.</p>
              <div className="section-divider roomy"/>
              <div className="subsection-title"><div><h3>Refine your case</h3><p>Choose multiple details; clearing a field removes its displayed choice.</p></div><Icon name="sliders" size={17}/></div>
              <div className="filter-grid">{categories.map((category) => <label key={category.key}><span>{category.title}</span><select value={refinements[category.key] ?? ''} onChange={(event) => { const id = event.target.value; if (id) addSymptom(id); else if (refinements[category.key]) removeSymptom(refinements[category.key]!) }}><option value="">{category.placeholder}</option>{symptoms.filter((item) => item.category === category.key).map((item) => <option key={item.id} value={item.id}>{item.label}{mappedSymptomIds.has(item.id) ? '' : ' (no sample associations)'}</option>)}</select></label>)}</div>
              <div className="section-divider roomy"/>
              <div className="selected-heading"><div><h3>Selected symptoms <span className="count-badge">{selected.length}</span></h3><p>Set a weight for each symptom.</p></div><button className="text-button" onClick={clearSymptoms} disabled={!selected.length}>Clear all</button></div>
              <div className="selected-list">{selected.length ? selected.map((item) => { const symptom = symptoms.find((entry) => entry.id === item.symptomId); if (!symptom) return null; return <div className="selected-row" key={item.symptomId}><div className="selected-name"><span className="selected-dot"/><span>{symptom.label}<small>{symptom.category === 'modality' ? 'MODALITY' : symptom.category.toUpperCase()}{mappedSymptomIds.has(item.symptomId) ? '' : ' · NO SAMPLE ASSOCIATIONS'}</small></span></div><label className="weight-select"><span className="sr-only">Weight for {symptom.label}</span><select value={item.weight} onChange={(event) => setSelected((current) => current.map((entry) => entry.symptomId === item.symptomId ? { ...entry, weight: Number(event.target.value) as Weight } : entry))}><option value={1}>1 · Mild</option><option value={2}>2 · Clear</option><option value={3}>3 · Keynote</option></select></label><button className="remove-button" aria-label={`Remove ${symptom.label}`} onClick={() => removeSymptom(item.symptomId)}><Icon name="close" size={15}/></button></div> }) : <div className="empty-selection">Your case is clear. Add a symptom to begin.</div>}</div>
              <div className="weight-hint"><Icon name="info" size={15}/> <span>Weight: <strong>1</strong> mild / common &nbsp;·&nbsp; <strong>2</strong> clear &nbsp;·&nbsp; <strong>3</strong> keynote</span></div>
              <div className="case-fields"><label>Case title / anonymous reference ID<input value={caseTitle} onChange={(event) => setCaseTitle(event.target.value)} placeholder="e.g. Case 014" maxLength={120}/></label><label>Chief complaint / clinical notes<textarea value={caseNotes} onChange={(event) => setCaseNotes(event.target.value)} rows={3} placeholder="Optional notes (do not enter identifying information)"/></label><p>Stored unencrypted in this browser; use anonymous references only.</p></div>
              <div className="case-form-actions"><button className="save-case" onClick={saveCase} disabled={!storageInitial.ready}><Icon name="bookmark" size={16}/> {activeCaseId ? 'Update saved case' : 'Save case'}</button><button className="save-case" onClick={() => void copySummary()} disabled={!selected.length}><Icon name="copy" size={16}/> Copy summary</button></div>
            </section>

            <div className="right-column">
              <section className="panel results-panel" id="results" aria-labelledby="results-title">
                <div className="results-header"><div className="panel-heading"><div className="heading-icon result-icon"><Icon name="sparkle" size={19}/></div><div><div className="section-kicker">STEP 02</div><h2 id="results-title">{browse ? 'Remedy lookup' : 'Remedy matches'}</h2><p>{browse ? 'Browse the full sample materia medica.' : 'Ranked by your case details, as you go.'}</p></div></div><span className="live-badge"><span/> LOCAL DATA</span></div>
                <div className="mode-tabs" role="group" aria-label="Remedy view"><button aria-pressed={!browse} onClick={() => setBrowse(false)}>Case matches</button><button aria-pressed={browse} onClick={() => setBrowse(true)}>Browse remedies</button></div>
                {browse ? <><label className="browse-search">Search remedy name<input type="search" value={remedyQuery} onChange={(event) => setRemedyQuery(event.target.value)} placeholder="Name, common name or abbreviation"/></label><div className="results-meta">{browsedRemedies.length} REMEDIES</div><div className="browse-list">{browsedRemedies.map((remedy) => <div className="browse-row" key={remedy.id}><button onClick={() => openDetail(matchForRemedy(remedy))}><span className={`remedy-avatar ${remedy.color}`}>{remedy.abbreviation}</span><span><strong>{remedy.name}</strong><small>{remedy.commonName} · {remedy.keynote}</small></span></button><label className="compare-check"><input type="checkbox" checked={compared.includes(remedy.id)} disabled={!compared.includes(remedy.id) && compared.length >= 3} onChange={() => toggleCompare(remedy.id)}/> Compare <span className="sr-only">{remedy.name}</span></label></div>)}</div>{!browsedRemedies.length && <p className="saved-empty">No remedies found.</p>}</> : <><div className="results-meta"><span>{results.length} {results.length === 1 ? 'REMEDY' : 'REMEDIES'} FOUND</span><span>WEIGHTED COVERAGE <Icon name="info" size={14}/></span></div><div className="results-list">{results.length ? results.map((result, index) => <RemedyCard key={result.remedy.id} result={result} symptoms={symptoms} caseSize={selected.length} isTop={index === 0 && result.matched.length > 0} onOpen={() => openDetail(result)} compared={compared.includes(result.remedy.id)} compareDisabled={compared.length >= 3} onCompare={() => toggleCompare(result.remedy.id)}/>) : <div className="empty-results"><span><Icon name="search" size={24}/></span><h3>No matches yet</h3><p>Add symptoms or browse remedies to begin.</p></div>}</div><div className="results-footnote"><Icon name="info" size={15}/> Score = matched weight + matching modality weight − conflicting modality weight. Coverage is matched weight divided by total weight. Neither measures clinical effectiveness.</div></>}
              </section>
            </div>
          </div>
          <SavedCases cases={workspace.cases} ready={storageInitial.ready} onLoad={loadCase} onDuplicate={duplicateCase} onDelete={deleteCase} onCopy={(entry) => void copySummary(undefined, entry)} onExport={exportBackup} onImport={(event) => void importBackup(event)}/>
          <footer className="page-footer"><span>Thoughtfully made for the art of listening.</span><span>ILLUSTRATIVE REPERTORY · LOCAL DATA</span></footer>
        </div>
      </main>
      {compared.length >= 2 && !detail && !showComparison && <div className="comparison-bar"><div><strong>{compared.length} remedies selected</strong><span>{comparisonRemedies.map((item) => item.name).join(' · ')}</span></div><button className="button button-outline" onClick={() => setCompared([])}>Clear</button><button className="button button-primary" onClick={() => { returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setShowComparison(true) }}>Compare remedies</button></div>}
      {detail && <RemedyDetail result={detail} symptoms={symptoms} note={noteDraft} onNoteChange={setNoteDraft} storageReady={storageInitial.ready} onClose={closeDetail} onCopy={() => void copySummary(detail)} copied={copied} notice={notice} modalRef={modalRef} onSaveNote={() => { if (persistWorkspace({ ...workspace, remedyNotes: { ...workspace.remedyNotes, [detail.remedy.id]: noteDraft } })) setNotice('Remedy note saved locally.') }}/>}
      {showComparison && <Comparison remedies={comparisonRemedies} symptoms={symptoms} selected={selected} modalRef={modalRef} onClose={() => setShowComparison(false)}/>}
      {showAbout && <AboutReview modalRef={modalRef} onClose={() => setShowAbout(false)}/>}
    </div>
  )
}

export default App
