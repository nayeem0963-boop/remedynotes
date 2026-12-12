import type { Symptom } from '../types.ts'

export function symptomCategoryLabel(symptom: Symptom): string {
  if (symptom.id === 'thirst' || symptom.id === 'thirstless') return 'Thirst'
  if (symptom.modality && ['heat', 'cold', 'warmth of bed'].includes(symptom.modality.factor)) return 'Thermal'
  return ({ mental: 'Mind', modality: 'Modalities', sensation: 'Sensation', location: 'Location', general: 'General' })[symptom.category]
}
