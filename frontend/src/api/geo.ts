import { apiFetch } from './client'
import type { District, Region, Texnikum } from './types'

export const getRegions = () => apiFetch<Region[]>('/geo/regions/')
export const getDistricts = (regionId?: number) =>
  apiFetch<District[]>(`/geo/districts/${regionId ? `?region=${regionId}` : ''}`)
export const getTexnikums = (districtId?: number) =>
  apiFetch<Texnikum[]>(`/texnikums/${districtId ? `?district=${districtId}` : ''}`)
