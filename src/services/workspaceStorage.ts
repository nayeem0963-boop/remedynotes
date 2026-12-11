import type { CaseSymptom, SavedCase, Symptom, WorkspaceData } from '../types.ts'

export const workspaceKey = 'remedynotes-workspace-v2'
const legacyKey = 'remedynotes-saved-cases-v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseCases(value: unknown, symptoms: Symptom[], legacy: boolean): SavedCase[] {
  if (!Array.isArray(value)) throw new Error('Cases must be an array.')
  const known = new Set(symptoms.map((item) => item.id))
  const ids = new Set<string>()
  return value.map((entry) => {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id || ids.has(entry.id) ||
      typeof entry.savedAt !== 'string' || Number.isNaN(Date.parse(entry.savedAt)) ||
      !Array.isArray(entry.items) || !entry.items.length ||
      (!legacy && (typeof entry.title !== 'string' || typeof entry.notes !== 'string'))) throw new Error('A saved case is invalid.')
    ids.add(entry.id)
    const itemIds = new Set<string>()
    const items: CaseSymptom[] = entry.items.map((item: unknown) => {
      if (!isRecord(item) || typeof item.symptomId !== 'string' || !known.has(item.symptomId) ||
        itemIds.has(item.symptomId) || (item.weight !== 1 && item.weight !== 2 && item.weight !== 3)) {
        throw new Error('A saved case has invalid or unknown symptoms.')
      }
      itemIds.add(item.symptomId)
      return { symptomId: item.symptomId, weight: item.weight }
    })
    return {
      id: entry.id, savedAt: entry.savedAt, items,
      title: typeof entry.title === 'string' ? entry.title : 'Untitled combination',
      notes: typeof entry.notes === 'string' ? entry.notes : '',
    }
  })
}

export function parseWorkspace(value: unknown, symptoms: Symptom[]): WorkspaceData {
  if (!isRecord(value) || value.version !== 2 || !isRecord(value.remedyNotes)) throw new Error('Unsupported or invalid backup format.')
  const noteEntries = Object.entries(value.remedyNotes)
  if (!noteEntries.every(([, note]) => typeof note === 'string')) throw new Error('Remedy notes must be text.')
  const remedyNotes: Record<string, string> = {}
  for (const [id, note] of noteEntries) {
    if (typeof note !== 'string' || id === '__proto__') throw new Error('Invalid remedy note.')
    Object.defineProperty(remedyNotes, id, { value: note, enumerable: true, writable: true, configurable: true })
  }
  return { version: 2, cases: parseCases(value.cases, symptoms, false), remedyNotes }
}

export function readWorkspace(storage: Storage, symptoms: Symptom[]): WorkspaceData {
  const raw = storage.getItem(workspaceKey)
  if (raw !== null) return parseWorkspace(JSON.parse(raw), symptoms)
  const legacy = storage.getItem(legacyKey)
  return { version: 2, cases: legacy === null ? [] : parseCases(JSON.parse(legacy), symptoms, true), remedyNotes: {} }
}

export function mergeWorkspace(existing: WorkspaceData, imported: WorkspaceData) {
  const existingIds = new Set(existing.cases.map((item) => item.id))
  const newCases = imported.cases.filter((item) => !existingIds.has(item.id))
  const remedyNotes = { ...existing.remedyNotes }
  let skippedNotes = 0
  for (const [id, note] of Object.entries(imported.remedyNotes)) {
    if (Object.hasOwn(remedyNotes, id)) {
      if (remedyNotes[id] !== note) skippedNotes++
    } else {
      Object.defineProperty(remedyNotes, id, { value: note, enumerable: true, writable: true, configurable: true })
    }
  }
  return { data: { version: 2 as const, cases: [...newCases, ...existing.cases], remedyNotes },
    addedCases: newCases.length, skippedCases: imported.cases.length - newCases.length, skippedNotes }
}
