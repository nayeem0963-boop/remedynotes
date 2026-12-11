import type { CaseQuery, RemedyMatch, Symptom, SymptomCategory } from '../types.ts'

export function formatCaseSummary(query: CaseQuery, results: RemedyMatch[], symptoms: Symptom[], selectedRemedy?: RemedyMatch, caseDetails?: { title: string; notes: string; savedAt?: string }): string {
  const categories: { category: SymptomCategory; title: string }[] = [
    { category: 'location', title: 'Locations' },
    { category: 'modality', title: 'Modalities' },
    { category: 'sensation', title: 'Sensations' },
    { category: 'mental', title: 'Mental / emotional' },
    { category: 'general', title: 'Other symptoms' },
  ]
  const byId = new Map(symptoms.map((symptom) => [symptom.id, symptom]))
  const lines = categories.flatMap(({ category, title }) => {
    const items = query.symptoms.filter((item) => byId.get(item.symptomId)?.category === category)
    return items.length ? [`${title}:`, ...items.map((item) => `- ${byId.get(item.symptomId)?.label ?? item.symptomId} (weight ${item.weight})`)] : []
  })
  const candidates = results.slice(0, 3).map((result, index) => {
    const conflicts = result.conflicts.map(({ caseSymptom, remedySymptomId }) =>
      `${byId.get(caseSymptom.symptomId)?.label ?? caseSymptom.symptomId} vs ${byId.get(remedySymptomId)?.label ?? remedySymptomId}`)
    return `${index + 1}. ${result.remedy.name} — score ${result.score}, ${result.coverage}% weighted coverage${conflicts.length ? `; conflicts: ${conflicts.join(', ')}` : ''}`
  })
  return [
    'RemedyNotes clinical case & repertorization summary',
    ...(caseDetails ? [`Case: ${caseDetails.title || 'Untitled'}`, ...(caseDetails.savedAt ? [`Saved: ${caseDetails.savedAt}`] : []), `Practitioner notes: ${caseDetails.notes || 'None'}`, ''] : []),
    ...lines, '',
    'Top illustrative candidates:', ...(candidates.length ? candidates : ['None']), '',
    ...(selectedRemedy ? [`Selected remedy: ${selectedRemedy.remedy.name}`, `Keynote: ${selectedRemedy.remedy.keynote}`, ''] : []),
    'For study/reference only. Not a diagnosis or treatment recommendation.',
  ].join('\n')
}
