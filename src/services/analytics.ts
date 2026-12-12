import { rankRemedies } from './matching.ts'
import type { CaseSymptom, Remedy, Symptom } from '../types.ts'

export interface AnalyticsCase {
  items: CaseSymptom[]
}

export function buildAnalytics(cases: AnalyticsCase[], remedies: Remedy[], symptoms: Symptom[]) {
  const remedyCounts = new Map<string, { remedy: Remedy; count: number }>()
  const symptomCounts = new Map<string, { symptom: Symptom; count: number; weights: [number, number, number] }>()
  const byId = new Map(symptoms.map((symptom) => [symptom.id, symptom]))
  let totalSymptoms = 0
  for (const entry of cases) {
    totalSymptoms += entry.items.length
    const top = rankRemedies({ symptoms: entry.items }, remedies, symptoms).find((result) => result.matched.length > 0)
    if (top) {
      const current = remedyCounts.get(top.remedy.id)
      remedyCounts.set(top.remedy.id, { remedy: top.remedy, count: (current?.count ?? 0) + 1 })
    }
    for (const item of entry.items) {
      const symptom = byId.get(item.symptomId)
      if (!symptom) continue
      const current = symptomCounts.get(item.symptomId) ?? { symptom, count: 0, weights: [0, 0, 0] as [number, number, number] }
      current.count++
      current.weights[item.weight - 1]++
      symptomCounts.set(item.symptomId, current)
    }
  }
  return {
    caseCount: cases.length,
    averageRichness: cases.length ? totalSymptoms / cases.length : 0,
    remedies: [...remedyCounts.values()].sort((a, b) => b.count - a.count || a.remedy.name.localeCompare(b.remedy.name)),
    symptoms: [...symptomCounts.values()].sort((a, b) => b.count - a.count || a.symptom.label.localeCompare(b.symptom.label)),
  }
}
