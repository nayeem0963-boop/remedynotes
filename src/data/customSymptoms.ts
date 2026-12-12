import type { Symptom } from '../types.ts'

const prefix = 'custom:'

export function customSymptomFromId(id: string): Symptom | undefined {
  if (!id.startsWith(prefix)) return undefined
  const label = id.slice(prefix.length)
  if (!label || label !== label.trim() || label.length > 120) return undefined
  return { id, label, category: 'general' }
}

export function customSymptomId(label: string): string {
  return `${prefix}${label.trim()}`
}
