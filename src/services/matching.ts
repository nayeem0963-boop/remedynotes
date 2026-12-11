import type { CaseQuery, ModalityConflict, Remedy, RemedyMatch, Symptom } from '../types.ts'

export function searchSymptoms(query: string, symptoms: Symptom[]): Symptom[] {
  const normalize = (value: string) => value.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
  const term = normalize(query)
  if (!term) return []
  return symptoms.filter((symptom) =>
    [symptom.label, ...(symptom.aliases ?? [])].some((text) => normalize(text).includes(term)),
  )
}

export function rankRemedies(query: CaseQuery, remedies: Remedy[], symptoms: Symptom[]): RemedyMatch[] {
  const totalWeight = query.symptoms.reduce((sum, item) => sum + item.weight, 0)
  if (!totalWeight) return []
  const symptomById = new Map(symptoms.map((symptom) => [symptom.id, symptom]))
  return remedies.map((remedy) => {
    const remedyIds = new Set(remedy.symptomIds)
    const matched = query.symptoms.filter((item) => remedyIds.has(item.symptomId))
    const matchedWeight = matched.reduce((sum, item) => sum + item.weight, 0)
    const modalityBonus = matched.reduce((sum, item) => sum + (symptomById.get(item.symptomId)?.modality ? item.weight : 0), 0)
    const conflicts: ModalityConflict[] = []
    for (const item of query.symptoms) {
      const modality = symptomById.get(item.symptomId)?.modality
      if (!modality || remedyIds.has(item.symptomId)) continue
      const opposite = remedy.symptomIds.find((id) => {
        const candidate = symptomById.get(id)?.modality
        return candidate && candidate.factor === modality.factor && candidate.direction !== modality.direction
      })
      if (opposite) conflicts.push({ caseSymptom: item, remedySymptomId: opposite })
    }
    const conflictPenalty = conflicts.reduce((sum, conflict) => sum + conflict.caseSymptom.weight, 0)
    return { remedy, matched, conflicts, matchedWeight, totalWeight, modalityBonus, conflictPenalty,
      score: matchedWeight + modalityBonus - conflictPenalty,
      coverage: Math.round((matchedWeight / totalWeight) * 100) }
  }).filter((result) => result.matched.length > 0 || result.conflicts.length > 0)
    .sort((a, b) => b.score - a.score || b.matched.length - a.matched.length ||
      (a.remedy.name < b.remedy.name ? -1 : a.remedy.name > b.remedy.name ? 1 : a.remedy.id < b.remedy.id ? -1 : a.remedy.id > b.remedy.id ? 1 : 0))
}
