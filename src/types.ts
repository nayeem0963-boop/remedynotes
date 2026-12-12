export type SymptomCategory = 'location' | 'modality' | 'sensation' | 'mental' | 'general'
export type Weight = 1 | 2 | 3
export type DocumentFormat = 'pdf' | 'docx'

export interface Modality {
  direction: 'worse' | 'better'
  factor: string
}

export interface Symptom {
  id: string
  label: string
  category: SymptomCategory
  aliases?: string[]
  modality?: Modality
}

export interface CaseSymptom {
  symptomId: string
  weight: Weight
}

export interface CaseQuery {
  symptoms: CaseSymptom[]
}

export interface SavedCase {
  id: string
  title: string
  notes: string
  savedAt: string
  items: CaseSymptom[]
}

export interface WorkspaceData {
  version: 2
  cases: SavedCase[]
  remedyNotes: Record<string, string>
  settings?: WorkspaceSettings
}

export interface WorkspaceSettings {
  practitionerName: string
  practitionerCredentials: string
  workspaceLabel: string
  showReviewBadge: boolean
  defaultWeight: Weight
  preloadExample: boolean
  compactMode: boolean
  showPercentages: boolean
  showCoverageBars: boolean
  showModalityBonus: boolean
}

export interface Remedy {
  id: string
  name: string
  commonName: string
  abbreviation: string
  color: string
  keynote: string
  description: string
  symptomIds: string[]
  mental: string
  physical: string
  modalities: string
  comparison: string
  potencies: string
  clinicalNotes: string
}

export interface ModalityConflict {
  caseSymptom: CaseSymptom
  remedySymptomId: string
}

export interface RemedyMatch {
  remedy: Remedy
  matched: CaseSymptom[]
  conflicts: ModalityConflict[]
  score: number
  coverage: number
  matchedWeight: number
  totalWeight: number
  modalityBonus: number
  conflictPenalty: number
}
