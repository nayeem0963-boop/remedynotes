import type { CaseSymptom, Remedy, Symptom } from '../types.ts'

export function buildComparison(remedies: Remedy[], symptoms: Symptom[], caseSymptoms: CaseSymptom[]) {
  const byId = new Map(symptoms.map((item) => [item.id, item]))
  const factors = new Set<string>()
  for (const remedy of remedies) for (const id of remedy.symptomIds) {
    const modality = byId.get(id)?.modality
    if (modality) factors.add(modality.factor)
  }
  const modalities = [...factors].sort().map((factor) => {
    const cells = remedies.map((remedy) => remedy.symptomIds.flatMap((id) => {
      const modality = byId.get(id)?.modality
      return modality?.factor === factor ? [modality.direction] : []
    }))
    const opposite = cells.some((cell, index) => cell.some((direction) =>
      cells.some((other, otherIndex) => otherIndex !== index && other.some((value) => value !== direction))))
    return { factor, cells, opposite }
  })
  const coverage = caseSymptoms.map((item) => ({
    symptom: byId.get(item.symptomId),
    item,
    cells: remedies.map((remedy) => {
      if (remedy.symptomIds.includes(item.symptomId)) return 'matched' as const
      const modality = byId.get(item.symptomId)?.modality
      if (modality && remedy.symptomIds.some((id) => {
        const other = byId.get(id)?.modality
        return other?.factor === modality.factor && other.direction !== modality.direction
      })) return 'conflict' as const
      return 'not recorded' as const
    }),
  }))
  return { modalities, coverage }
}
