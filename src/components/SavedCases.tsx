import type { ChangeEvent } from 'react'
import type { SavedCase } from '../types'

interface Props {
  cases: SavedCase[]
  ready: boolean
  onLoad: (entry: SavedCase) => void
  onDuplicate: (entry: SavedCase) => void
  onDelete: (entry: SavedCase) => void
  onCopy: (entry: SavedCase) => void
  onExport: () => void
  onImport: (event: ChangeEvent<HTMLInputElement>) => void
}

export function SavedCases({ cases, ready, onLoad, onDuplicate, onDelete, onCopy, onExport, onImport }: Props) {
  return <section className="panel saved-workspace" id="saved" aria-labelledby="saved-title">
    <div className="saved-workspace-heading"><div><div className="section-kicker">YOUR WORKSPACE</div><h2 id="saved-title">Saved cases</h2><p>Reload a case or duplicate it for a follow-up visit.</p></div><div className="backup-actions"><button className="button button-outline" onClick={onExport} disabled={!ready}>Export JSON backup</button><label className="button button-outline import-button">Import JSON backup<input type="file" accept=".json,application/json" disabled={!ready} onChange={onImport}/></label></div></div>
    <p className="privacy-warning"><strong>Privacy:</strong> Cases, practitioner notes, and exported backups are unencrypted. Browser storage and downloads are not appropriate for identifiable patient data. Use anonymous references only; follow your local privacy requirements.</p>
    <p className="backup-hint">Imports merge without overwriting existing case IDs or remedy notes. Conflicts are reported.</p>
    {cases.length ? <div className="case-list">{cases.map((entry) => <article className="saved-case" key={entry.id}><div><strong>{entry.title}</strong><small>{new Date(entry.savedAt).toLocaleString()} · {entry.items.length} details</small><p>{entry.notes || 'No case notes.'}</p></div><div className="case-actions"><button onClick={() => onLoad(entry)}>Load</button><button onClick={() => onDuplicate(entry)}>Duplicate</button><button onClick={() => onCopy(entry)}>Copy summary</button><button onClick={() => onDelete(entry)}>Delete</button></div></article>)}</div> : <p className="saved-empty">No saved cases yet. Add a title and save a case above.</p>}
  </section>
}
