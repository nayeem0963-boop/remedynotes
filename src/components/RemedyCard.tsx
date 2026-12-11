import type { RemedyMatch, Symptom } from '../types'

interface Props {
  result: RemedyMatch
  symptoms: Symptom[]
  caseSize: number
  isTop: boolean
  onOpen: () => void
  compared: boolean
  compareDisabled: boolean
  onCompare: () => void
}

export function RemedyCard({ result, symptoms, caseSize, isTop, onOpen, compared, compareDisabled, onCompare }: Props) {
  const label = (id: string) => symptoms.find((symptom) => symptom.id === id)?.label ?? id
  return <div className="result-card">
    <button className="result-card-content" onClick={onOpen}>
    <div className="result-top">
      <div className="result-identity"><span className={`remedy-avatar ${result.remedy.color}`}>{result.remedy.abbreviation}</span><span><span className="remedy-name">{result.remedy.name} {isTop && <span className="top-match">TOP MATCH</span>}</span><span className="common-name">{result.remedy.commonName}</span></span></div>
      <div className="score"><strong>{result.coverage}<small>%</small></strong><span>COVERAGE</span></div>
    </div>
    <p className="keynote">{result.remedy.keynote}</p>
    <div className="match-tags">{result.matched.slice(0, 4).map((item) => <span key={item.symptomId}>{label(item.symptomId)}</span>)}{result.matched.length > 4 && <span>+{result.matched.length - 4} more</span>}</div>
    {result.conflicts.map(({ caseSymptom, remedySymptomId }) => <p className="conflict-note" key={caseSymptom.symptomId}>Conflict: case {label(caseSymptom.symptomId)}; remedy {label(remedySymptomId)}.</p>)}
    <p className="score-breakdown">Score {result.score} = {result.matchedWeight} matched + {result.modalityBonus} modality bonus − {result.conflictPenalty} conflict penalty</p>
    <p className="card-reference">Reference only · Potencies: {result.remedy.potencies}. {result.remedy.clinicalNotes}</p>
    <div className="card-bottom"><span><span className="progress-track"><span style={{ width: `${result.coverage}%` }}/></span>{result.matched.length} of {caseSize} details matched</span><span className="view-remedy">View remedy →</span></div>
    </button>
    <label className="compare-check"><input type="checkbox" checked={compared} disabled={!compared && compareDisabled} onChange={onCompare}/> Compare <span className="sr-only">{result.remedy.name}</span></label>
  </div>
}
