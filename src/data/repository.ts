import { remedies, symptoms } from './repertory'
import type { Remedy, Symptom } from '../types'

export interface RepertoryRepository {
  getRemedies(): Remedy[]
  getSymptoms(): Symptom[]
}

export const localRepertory: RepertoryRepository = {
  getRemedies: () => remedies,
  getSymptoms: () => symptoms,
}
