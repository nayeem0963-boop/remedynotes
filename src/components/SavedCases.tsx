import type { ChangeEvent } from 'react'
import type { DocumentFormat, SavedCase } from '../types'

interface Props {
  cases: SavedCase[]
  ready: boolean
  onLoad: (entry: SavedCase) => void
  onDuplicate: (entry: SavedCase) => void
  onDelete: (entry: SavedCase) => void
  onCopy: (entry: SavedCase) => void
  onExport: () => void
  onImport: (event: ChangeEvent<HTMLInputElement>) => void
  onExportDocument: (format: DocumentFormat, entry?: SavedCase) => void
  onExportAllDocuments: (format: DocumentFormat) => void
}

export function SavedCases({ cases, ready, onLoad, onDuplicate, onDelete, onCopy, onExport, onImport, onExportDocument, onExportAllDocuments }: Props) {
  return <section className="panel saved-workspace" id="saved" aria-labelledby="saved-title">
    <div className="saved-workspace-heading"><div><div className="section-kicker">YOUR WORKSPACE</div><h2 id="saved-title">Saved cases</h2><p>Reload a case or duplicate it for a follow-up visit.</p></div><div className="backup-actions"><button className="button button-outline" onClick={() => onExportAllDocuments('pdf')} disabled={!ready || !cases.length}>Export All Saved Cases (PDF)</button><button className="button button-outline" onClick={() => onExportAllDocuments('docx')} disabled={!ready || !cases.length}>Export All Saved Cases (Word)</button><button className="text-button" onClick={onExport} disabled={!ready}>Export App Backup (.json)</button><label className="button button-outline import-button">Import Cases<input type="file" accept=".json,.docx,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={!ready} onChange={onImport}/></label></div></div>
    <p className="privacy-warning"><strong>Privacy:</strong> Cases, practitioner notes, and exported files are unencrypted. Browser storage and downloads are not appropriate for identifiable patient data. Word documents contain hidden restore data with the original case and displayed remedy notes, even if visible text is edited or deleted. Use anonymous references only; follow your local privacy requirements.</p>
    <p className="backup-hint">Restore cases from a Remedy Notes Word (.docx) or backup file. Existing cases will not be overwritten. Word imports use the original export snapshot, not later edits. PDF opens the browser print dialog.</p>
    {cases.length ? <div className="case-list">{cases.map((entry) => <article className="saved-case" key={entry.id}><div><strong>{entry.title}</strong><small>{new Date(entry.savedAt).toLocaleString()} · {entry.items.length} details</small><p>{entry.notes || 'No case notes.'}</p></div><div className="case-actions"><button onClick={() => onLoad(entry)}>Load</button><button onClick={() => onDuplicate(entry)}>Duplicate</button><button onClick={() => onCopy(entry)}>Copy summary</button><button aria-label={`Export ${entry.title} as PDF`} onClick={() => onExportDocument('pdf', entry)}>PDF</button><button aria-label={`Export ${entry.title} as Word`} onClick={() => onExportDocument('docx', entry)}>Word</button><button onClick={() => onDelete(entry)}>Delete</button></div></article>)}</div> : <p className="saved-empty">No saved cases yet. Add a title and save a case above.</p>}
  </section>
}
