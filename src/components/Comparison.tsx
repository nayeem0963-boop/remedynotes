import type { RefObject } from 'react'
import { buildComparison } from '../services/comparison'
import type { CaseSymptom, Remedy, Symptom } from '../types'

interface Props {
  remedies: Remedy[]
  symptoms: Symptom[]
  selected: CaseSymptom[]
  onClose: () => void
  modalRef: RefObject<HTMLElement | null>
}

export function Comparison({ remedies, symptoms, selected, onClose, modalRef }: Props) {
  const { modalities, coverage } = buildComparison(remedies, symptoms, selected)
  const descriptions = [
    { title: 'Keynote & essence', value: (remedy: Remedy) => `${remedy.keynote}. ${remedy.description}` },
    { title: 'Mental / emotional', value: (remedy: Remedy) => remedy.mental },
    { title: 'Physical & sensations', value: (remedy: Remedy) => remedy.physical },
    { title: 'Modalities (reference)', value: (remedy: Remedy) => remedy.modalities },
    { title: 'Differential notes', value: (remedy: Remedy) => remedy.comparison },
    { title: 'Potencies (reference only)', value: (remedy: Remedy) => remedy.potencies },
  ]
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section ref={modalRef} className="modal comparison-modal" role="dialog" aria-modal="true" aria-labelledby="comparison-title">
      <div className="modal-header"><div><div className="section-kicker">DIFFERENTIAL MATRIX · ILLUSTRATIVE</div><h2 id="comparison-title">Compare remedies</h2><p className="comparison-subtitle">Opposite directions for the same factor are highlighted. Reference only.</p></div><button className="icon-button" autoFocus aria-label="Close comparison" onClick={onClose}>✕</button></div>
      <div className="comparison-scroll"><table className="comparison-table"><thead><tr><th scope="col">Case picture</th>{remedies.map((remedy) => <th scope="col" key={remedy.id}>{remedy.name}<small>{remedy.commonName}</small></th>)}</tr></thead><tbody>
        {descriptions.map((row) => <tr key={row.title}><th scope="row">{row.title}</th>{remedies.map((remedy) => <td key={remedy.id}>{row.value(remedy)}</td>)}</tr>)}
        <tr><th colSpan={remedies.length + 1} className="table-section">Structured modalities · opposite directions highlighted</th></tr>
        {modalities.map((row) => <tr key={row.factor}><th scope="row">{row.factor}</th>{row.cells.map((directions, index) => <td className={row.opposite && directions.length ? 'opposite' : ''} key={remedies[index].id}>{directions.length ? `${directions.join(' / ')}${row.opposite ? ' (opposite)' : ''}` : 'Not recorded'}</td>)}</tr>)}
        <tr><th colSpan={remedies.length + 1} className="table-section">Active case coverage</th></tr>
        {coverage.length ? coverage.map((row) => <tr key={row.item.symptomId}><th scope="row">{row.symptom?.label ?? row.item.symptomId} <small>weight {row.item.weight}</small></th>{row.cells.map((cell, index) => <td className={cell === 'conflict' ? 'opposite' : cell === 'matched' ? 'matched-cell' : ''} key={remedies[index].id}>{cell}</td>)}</tr>) : <tr><td colSpan={remedies.length + 1}>No active case symptoms. You can compare the profiles above.</td></tr>}
      </tbody></table></div>
    </section>
  </div>
}
