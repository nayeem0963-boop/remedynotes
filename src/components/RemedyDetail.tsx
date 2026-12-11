import type { RefObject } from 'react'
import type { RemedyMatch, Symptom, SymptomCategory } from '../types'

interface Props {
  result: RemedyMatch
  symptoms: Symptom[]
  note: string
  onNoteChange: (value: string) => void
  onSaveNote: () => void
  storageReady: boolean
  onClose: () => void
  onCopy: () => void
  copied: boolean
  notice: string
  modalRef: RefObject<HTMLElement | null>
}

export function RemedyDetail({ result, symptoms, note, onNoteChange, onSaveNote, storageReady, onClose, onCopy, copied, notice, modalRef }: Props) {
  const { remedy } = result
  const label = (id: string) => symptoms.find((item) => item.id === id)?.label ?? id
  const groups: { category: SymptomCategory; title: string }[] = [
    { category: 'location', title: 'Locations' }, { category: 'sensation', title: 'Sensations' },
    { category: 'mental', title: 'Mental / emotional' }, { category: 'general', title: 'General' },
    { category: 'modality', title: 'Modalities' },
  ]
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={modalRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-header"><div className="result-identity"><span className={`remedy-avatar large ${remedy.color}`}>{remedy.abbreviation}</span><span><span className="section-kicker">MATERIA MEDICA · SAMPLE</span><h2 id="modal-title">{remedy.name}</h2><span className="common-name">{remedy.commonName}</span></span></div><button className="icon-button" onClick={onClose} aria-label="Close remedy details" autoFocus>✕</button></div>
      <div className="modal-body">
        <div className="modal-keynote"><span>KEYNOTE</span><strong>{remedy.keynote}</strong><p>{remedy.description}</p></div>
        <div className="detail-grid"><div><h3>Mental & emotional</h3><p>{remedy.mental}</p></div><div><h3>Physical picture</h3><p>{remedy.physical}</p></div><div><h3>Modalities</h3><p>{remedy.modalities}</p></div><div><h3>Compare & differentiate</h3><p>{remedy.comparison}</p></div></div>
        <div className="profile-section"><h3>Structured sample symptom profile</h3>{groups.map(({ category, title }) => {
          const entries = remedy.symptomIds.map((id) => symptoms.find((item) => item.id === id)).filter((item) => item?.category === category)
          return entries.length ? <p key={category}><strong>{title}: </strong>{entries.map((item) => item?.label).join(', ')}</p> : null
        })}</div>
        <div className="reference-box"><strong>REFERENCE DATA · NOT PRESCRIBING GUIDANCE</strong><p>Potencies appearing in traditional references: {remedy.potencies}. These examples are not a recommendation. {remedy.clinicalNotes}</p></div>
        {result.totalWeight > 0 && <><div className="modal-match"><strong>Score {result.score} · {result.coverage}% weighted coverage</strong><span>{result.matchedWeight} of {result.totalWeight} case-weight points matched</span></div><p className="score-breakdown">{result.matchedWeight} matched + {result.modalityBonus} modality bonus − {result.conflictPenalty} conflict penalty</p><div className="match-tags">{result.matched.map((item) => <span key={item.symptomId}>{label(item.symptomId)}</span>)}</div>{result.conflicts.map(({ caseSymptom, remedySymptomId }) => <p className="conflict-note" key={caseSymptom.symptomId}>Conflict: case {label(caseSymptom.symptomId)}; remedy {label(remedySymptomId)}.</p>)}</>}
        <label className="personal-note">Personal remedy notes<textarea value={note} onChange={(event) => onNoteChange(event.target.value)} rows={4} placeholder="Study notes only; avoid identifiable patient information."/></label>
        <p className="backup-hint">Notes are stored unencrypted in this browser and included in JSON backups.</p><button className="button button-outline" disabled={!storageReady} onClick={onSaveNote}>Save remedy note</button>
        {notice && <div className="notice modal-notice" role="status">{notice}</div>}
      </div>
      <div className="modal-footer"><span>For reference and study only.</span><button className="button button-primary" onClick={onCopy}>{copied ? 'Copied' : 'Copy case summary'}</button></div>
    </section>
  </div>
}
