import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { Comparison } from './components/Comparison'
import { AboutReview } from './components/AboutReview'
import { Dashboard } from './components/Dashboard'
import { customSymptomFromId, customSymptomId } from './data/customSymptoms'
import { RemedyDetail } from './components/RemedyDetail'
import { localRepertory } from './data/repository'
import { rankRemedies, searchSymptoms } from './services/matching'
import { formatCaseSummary } from './services/caseSummary'
import { defaultSettings, mergeWorkspace, parseWorkspace, readWorkspace, removeLegacyCases, workspaceKey, workspaceStorageBytes } from './services/workspaceStorage'
import type { CaseSymptom, DocumentFormat, Remedy, RemedyMatch, SavedCase, SymptomCategory, WorkspaceData, WorkspaceSettings } from './types'
import './App.css'

const baseSymptoms = localRepertory.getSymptoms()
const remedies = localRepertory.getRemedies()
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
function refinementsFromCase(items: CaseSymptom[]): Partial<Record<RefinementCategory, string>> {
  const values: Partial<Record<RefinementCategory, string>> = {}
  for (const item of items) {
    const category = baseSymptoms.find((symptom) => symptom.id === item.symptomId)?.category
    if (category && category !== 'general') values[category] = item.symptomId
  }
  return values
}
function App() {
  const [query, setQuery] = useState('')
  const [activeSuggestion, setActiveSuggestion] = useState(0)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [detail, setDetail] = useState<RemedyMatch | null>(null)
  const [storageInitial] = useState<{ data: WorkspaceData; bytes: number; ready: boolean; notice: string }>(() => {
    try { return { data: readWorkspace(localStorage, baseSymptoms), bytes: workspaceStorageBytes(localStorage), ready: true, notice: '' } }
    catch { return { data: { version: 2 as const, cases: [], remedyNotes: {} }, bytes: 0, ready: false, notice: 'Saved data could not be read. Storage may be unavailable or contain invalid data; existing data has not been overwritten.' } }
  })
  const [workspace, setWorkspace] = useState<WorkspaceData>(storageInitial.data)
  const [storageBytes, setStorageBytes] = useState(storageInitial.bytes)
  const settings = workspace.settings ?? defaultSettings
  const initialCase = (storageInitial.data.settings ?? defaultSettings).preloadExample ? exampleCase : []
  const [baseline, setBaseline] = useState<CaseSymptom[]>(initialCase)
  const [selected, setSelected] = useState<CaseSymptom[]>(initialCase)
  const [refinements, setRefinements] = useState(() => refinementsFromCase(initialCase))
  const [notice, setNotice] = useState(storageInitial.notice)
  const [copied, setCopied] = useState(false)
  const [caseTitle, setCaseTitle] = useState('')
  const [caseNotes, setCaseNotes] = useState('')
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null)
  const [draftId, setDraftId] = useState(() => crypto.randomUUID())
  const [noteDraft, setNoteDraft] = useState('')
  const [compared, setCompared] = useState<string[]>([])
  const [showComparison, setShowComparison] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const modalRef = useRef<HTMLElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const symptoms = useMemo(() => {
    const ids = new Set([...selected.map((item) => item.symptomId), ...workspace.cases.flatMap((entry) => entry.items.map((item) => item.symptomId))])
    return [...baseSymptoms, ...[...ids].flatMap((id) => { const symptom = customSymptomFromId(id); return symptom ? [symptom] : [] })]
  }, [selected, workspace.cases])
  const results = useMemo(() => rankRemedies({ symptoms: selected }, remedies, symptoms), [selected, symptoms])
  const suggestions = useMemo(() => searchSymptoms(query, symptoms).filter((item) => !selected.some((entry) => entry.symptomId === item.id)).slice(0, 7), [query, selected, symptoms])
  const comparisonRemedies = compared.flatMap((id) => remedies.filter((remedy) => remedy.id === id))
  const isModalOpen = Boolean(detail) || showComparison || showAbout
  const activeCase = workspace.cases.find((entry) => entry.id === activeCaseId)
  const hasUnsavedCase = activeCase
    ? caseTitle !== activeCase.title || caseNotes !== activeCase.notes || JSON.stringify(selected) !== JSON.stringify(activeCase.items)
    : Boolean(caseTitle || caseNotes || JSON.stringify(selected) !== JSON.stringify(baseline))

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
    setSelected((current) => current.some((item) => item.symptomId === id) ? current : [...current, { symptomId: id, weight: settings.defaultWeight }])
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
    try { localStorage.setItem(workspaceKey, JSON.stringify(next)); setWorkspace(next); setStorageBytes(workspaceStorageBytes(localStorage)); return true }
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
    setSelected(entry.items.map((item) => ({ ...item }))); setRefinements(refinementsFromCase(entry.items)); setCaseTitle(entry.title); setCaseNotes(entry.notes); setActiveCaseId(entry.id); setQuery('')
    window.location.hash = 'workspace'
    setNotice('Saved case loaded.')
  }
  function confirmDiscard() { return !hasUnsavedCase || window.confirm('Discard unsaved case changes?') }
  function loadCase(entry: SavedCase): boolean { if (!confirmDiscard()) return false; applyCase(entry); return true }
  function duplicateCase(entry: SavedCase) {
    if (!confirmDiscard()) return
    const copy: SavedCase = { ...entry, id: crypto.randomUUID(), title: `${entry.title} (follow-up)`, savedAt: new Date().toISOString(), items: entry.items.map((item) => ({ ...item })) }
    if (persistWorkspace({ ...workspace, cases: [copy, ...workspace.cases] })) { applyCase(copy); setNotice('Follow-up copy created and loaded.') }
  }
  function deleteCase(entry: SavedCase) {
    if (!window.confirm(`Delete saved case "${entry.title}"?`)) return
    if (persistWorkspace({ ...workspace, cases: workspace.cases.filter((item) => item.id !== entry.id) })) { if (activeCaseId === entry.id) setActiveCaseId(null); setNotice('Saved case deleted.') }
  }
  function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function downloadBackup(data: WorkspaceData, filename: string) {
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename)
  }
  function exportBackup() { downloadBackup({ ...workspace, settings }, 'remedynotes-backup.json') }
  function currentSnapshot(): SavedCase {
    return { id: activeCaseId ?? draftId, title: caseTitle.trim() || 'Untitled current case', notes: caseNotes, savedAt: new Date().toISOString(), items: selected.map((item) => ({ ...item })) }
  }
  function downloadCase(entry?: SavedCase) {
    const snapshot = entry ?? currentSnapshot()
    downloadBackup({ version: 2, cases: [snapshot], remedyNotes: {} }, 'remedynotes-case-backup.json')
  }
  async function exportDocuments(format: DocumentFormat, entries: SavedCase[]) {
    if (!entries.length || entries.some((entry) => !entry.items.length)) { setNotice('Add symptoms or save a case before exporting.'); return }
    try {
      const { buildCaseDocuments, makeWordDocument, printCaseDocuments } = await import('./services/caseDocuments')
      const documents = buildCaseDocuments(entries, symptoms, remedies, workspace.remedyNotes)
      if (format === 'docx') {
        downloadBlob(await makeWordDocument(documents), entries.length === 1 ? 'remedynotes-case.docx' : 'remedynotes-cases.docx')
        setNotice('Word document downloaded. Its restore data reflects the original export, not later Word edits.')
      } else {
        printCaseDocuments(documents, setNotice)
        setNotice('In the print dialog, choose Save as PDF to create a PDF file.')
      }
    } catch (error) { setNotice(`Could not export cases: ${error instanceof Error ? error.message : 'Unexpected error.'}`) }
  }
  async function copyReport(entry?: SavedCase) {
    const items = entry?.items ?? selected
    const ranked = entry ? rankRemedies({ symptoms: items }, remedies, symptoms) : results
    const text = `${formatCaseSummary({ symptoms: items }, ranked, symptoms, undefined, entry ?? { title: caseTitle, notes: caseNotes })}\nREFERENCE DATA · NOT PRESCRIBING GUIDANCE`
    try { await navigator.clipboard.writeText(text); setNotice('Case report copied.') }
    catch { setNotice('Could not copy the report. Please check clipboard permissions.') }
  }
  async function importBackup(event: ChangeEvent<HTMLInputElement>, wordOnly = false) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('The selected file exceeds the 20 MB import limit.')
      const name = file.name.toLowerCase()
      if (wordOnly && !name.endsWith('.docx')) throw new Error('Choose a Remedy Notes Word (.docx) file.')
      let imported: WorkspaceData
      if (name.endsWith('.docx')) {
        const { readWordSnapshot } = await import('./services/caseDocuments')
        imported = readWordSnapshot(new Uint8Array(await file.arrayBuffer()), symptoms)
      } else if (name.endsWith('.json')) {
        imported = parseWorkspace(JSON.parse(await file.text()), symptoms)
      } else throw new Error('Choose a Remedy Notes Word document or JSON backup.')
      const merged = mergeWorkspace(workspace, imported)
      if (persistWorkspace(merged.data)) setNotice(`Import complete: ${merged.addedCases} cases added; ${merged.skippedCases} existing case IDs and ${merged.skippedNotes} conflicting remedy notes skipped.${imported.settings ? ' Settings restored.' : ''}${name.endsWith('.docx') ? ' Word changes after export are not imported.' : ''}`)
    } catch (error) { setNotice(`Import failed: ${error instanceof Error ? error.message : 'Invalid file.'}`) }
  }

  return <>
    <Dashboard symptoms={symptoms} remedies={remedies} selected={selected} results={results} suggestions={suggestions}
      query={query} setQuery={setQuery} showSuggestions={showSuggestions} setShowSuggestions={setShowSuggestions}
      activeSuggestion={activeSuggestion} setActiveSuggestion={setActiveSuggestion} searchRef={searchRef} onSearchKey={handleSearchKey}
      addSymptom={addSymptom} addCustom={(label) => { const id = customSymptomId(label); if (selected.some((item) => item.symptomId === id)) { setNotice('That custom symptom is already in the case.'); return } addSymptom(id) }} removeSymptom={removeSymptom}
      clearSymptoms={clearSymptoms} setWeight={(id, weight) => setSelected((current) => current.map((item) => item.symptomId === id ? { ...item, weight } : item))}
      refinements={refinements} caseTitle={caseTitle} setCaseTitle={setCaseTitle} caseNotes={caseNotes} setCaseNotes={setCaseNotes}
      activeCase={activeCase} hasUnsavedCase={hasUnsavedCase} settings={settings} storageBytes={storageBytes}
      onSettingsChange={(next: WorkspaceSettings) => { if (storageInitial.ready) persistWorkspace({ ...workspace, settings: next }) }}
      onResetSettings={() => { if (persistWorkspace({ ...workspace, settings: { ...defaultSettings } })) setNotice('Settings reset to defaults.') }}
      onClearCases={() => { if (persistWorkspace({ ...workspace, cases: [] })) { setActiveCaseId(null); setBaseline([]); try { removeLegacyCases(localStorage); setStorageBytes(workspaceStorageBytes(localStorage)); setNotice('Saved cases cleared. The current case and remedy notes were retained.') } catch { setNotice('Saved cases were cleared from the workspace, but legacy case data could not be removed from browser storage.') } } }}
      onClear={() => { if (!confirmDiscard()) return; const next = settings.preloadExample ? exampleCase.map((item) => ({ ...item })) : []; setBaseline(next); setSelected(next); setRefinements(refinementsFromCase(next)); setQuery(''); setCaseTitle(''); setCaseNotes(''); setActiveCaseId(null); setDraftId(crypto.randomUUID()) }}
      onSave={saveCase} onCopy={() => void copySummary()} ready={storageInitial.ready} cases={workspace.cases}
      onLoad={loadCase} onDuplicate={duplicateCase} onDelete={deleteCase} onCopyCase={(entry) => void copySummary(undefined, entry)}
      onExport={exportBackup} onImport={(event, wordOnly) => void importBackup(event, wordOnly)} onAbout={openAbout} onCopyReport={(entry) => void copyReport(entry)} onDownloadCase={downloadCase}
      onExportDocument={(format, entry) => void exportDocuments(format, [entry ?? currentSnapshot()])} onExportAllDocuments={(format) => void exportDocuments(format, workspace.cases)}
      onDetail={(remedy) => openDetail(matchForRemedy(remedy))} compared={compared} onCompareToggle={toggleCompare}
      onCompare={(ids) => { returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setCompared(ids); setShowComparison(true) }}/>
    {notice && !detail && <div className="dashboard-notice notice" role="status">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}>?</button></div>}
    {compared.length >= 2 && !detail && !showComparison && <div className="comparison-bar"><div><strong>{compared.length} remedies selected</strong><span>{comparisonRemedies.map((item) => item.name).join(' ? ')}</span></div><button className="button button-outline" onClick={() => setCompared([])}>Clear</button><button className="button button-primary" onClick={() => { returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setShowComparison(true) }}>Compare remedies</button></div>}
    {detail && <RemedyDetail result={detail} symptoms={symptoms} note={noteDraft} onNoteChange={setNoteDraft} storageReady={storageInitial.ready} onClose={closeDetail} onCopy={() => void copySummary(detail)} copied={copied} notice={notice} modalRef={modalRef} onSaveNote={() => { if (persistWorkspace({ ...workspace, remedyNotes: { ...workspace.remedyNotes, [detail.remedy.id]: noteDraft } })) setNotice('Remedy note saved locally.') }}/>}
    {showComparison && <Comparison remedies={comparisonRemedies} symptoms={symptoms} selected={selected} modalRef={modalRef} onClose={() => setShowComparison(false)}/>}
    {showAbout && <AboutReview modalRef={modalRef} onClose={() => setShowAbout(false)}/>}
  </>
}

export default App
