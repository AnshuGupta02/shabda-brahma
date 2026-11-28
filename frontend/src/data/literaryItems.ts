import { supabase } from '../lib/supabaseClient'
import type {
  Reference,
  ReferenceDraft,
  LiteraryItem,
} from '../types/literaryItem'

export type LiteraryItemFields = Omit<LiteraryItem, 'id'>
export type LiteraryItemChanges = Partial<LiteraryItemFields>

const PAGE_SIZE = 500
const ITEMS_CACHE_KEY = 'shabda-brahma:literary-items'
const ITEMS_CACHE_TTL_MS = 60 * 1000

interface LiteraryItemsCache {
  items: LiteraryItem[]
  cachedAt: number
}

function isLiteraryItem(value: unknown): value is LiteraryItem {
  if (!value || typeof value !== 'object') {
    return false
  }

  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.sanskritVerse === 'string' &&
    typeof item.wordMeanings === 'string' &&
    typeof item.text === 'string' &&
    typeof item.author === 'string' &&
    typeof item.category === 'string' &&
    typeof item.subcategory === 'string' &&
    typeof item.originalSource === 'string' &&
    Array.isArray(item.tags) &&
    item.tags.every((tag) => typeof tag === 'string')
  )
}

function readItemsCache(): LiteraryItemsCache | null {
  try {
    const stored = sessionStorage.getItem(ITEMS_CACHE_KEY)
    if (!stored) {
      return null
    }

    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object') {
      return null
    }

    const cache = parsed as Record<string, unknown>
    if (
      typeof cache.cachedAt !== 'number' ||
      !Array.isArray(cache.items) ||
      !cache.items.every(isLiteraryItem)
    ) {
      return null
    }

    return { items: cache.items, cachedAt: cache.cachedAt }
  } catch {
    return null
  }
}

const initialItemsCache = readItemsCache()
let cachedItems = initialItemsCache?.items ?? null
let itemsCachedAt = initialItemsCache?.cachedAt ?? 0
let itemsFetch: Promise<LiteraryItem[]> | null = null
let itemsCacheRevision = 0

export function getCachedLiteraryItems(): LiteraryItem[] | null {
  return cachedItems
}

function invalidateLiteraryItemsCache() {
  itemsCacheRevision += 1
  cachedItems = null
  itemsCachedAt = 0
  itemsFetch = null
  try {
    sessionStorage.removeItem(ITEMS_CACHE_KEY)
  } catch {
    // The in-memory cache is still invalidated if browser storage is unavailable.
  }
}

function getString(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }

  if (value === null || value === undefined) {
    return ''
  }

  return typeof value === 'object'
    ? JSON.stringify(value)
    : String(value)
}

function getTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((tag): tag is string => typeof tag === 'string')
  }

  return typeof value === 'string'
    ? value.split(',').map((tag) => tag.trim()).filter(Boolean)
    : []
}

function mapLiteraryItem(row: Record<string, unknown>): LiteraryItem {
  return {
    id: String(row.id),
    sanskritVerse: getString(row.sanskrit_verse),
    wordMeanings: getString(row.word_meanings),
    text: getString(row.text),
    author: getString(row.author),
    category: getString(row.category),
    subcategory: getString(row.subcategory),
    originalSource: getString(row.original_source),
    tags: getTags(row.tags),
  }
}

function mapReference(
  row: Record<string, unknown>,
): Reference {
  return {
    id: String(row.id),
    referenceTitle: getString(row.reference_title),
    referenceUrl:
      typeof row.reference_url === 'string' && row.reference_url.trim()
        ? row.reference_url
        : null,
  }
}

export async function fetchLiteraryItems(): Promise<LiteraryItem[]> {
  if (cachedItems && Date.now() - itemsCachedAt < ITEMS_CACHE_TTL_MS) {
    return cachedItems
  }
  if (itemsFetch) {
    return itemsFetch
  }

  const requestRevision = itemsCacheRevision
  const request = (async () => {
    const items: LiteraryItem[] = []

    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from('literary_items')
        .select('*')
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1)

      if (error) {
        throw new Error(`Unable to load literary items: ${error.message}`)
      }

      const rows = data ?? []
      items.push(
        ...rows.map((row: Record<string, unknown>) => mapLiteraryItem(row)),
      )

      if (rows.length < PAGE_SIZE) {
        if (requestRevision === itemsCacheRevision) {
          cachedItems = items
          itemsCachedAt = Date.now()
          try {
            sessionStorage.setItem(
              ITEMS_CACHE_KEY,
              JSON.stringify({ items, cachedAt: itemsCachedAt }),
            )
          } catch {
            // Continue using the in-memory cache if storage is unavailable or full.
          }
        }
        return items
      }
    }
  })()

  itemsFetch = request
  try {
    return await request
  } finally {
    if (itemsFetch === request) {
      itemsFetch = null
    }
  }
}

export async function fetchLiteraryItem(
  id: string,
): Promise<LiteraryItem | null> {
  if (cachedItems && Date.now() - itemsCachedAt < ITEMS_CACHE_TTL_MS) {
    return cachedItems.find((item) => item.id === id) ?? null
  }

  const { data, error } = await supabase
    .from('literary_items')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) {
    throw new Error(`Unable to load this literary item: ${error.message}`)
  }

  return data ? mapLiteraryItem(data as Record<string, unknown>) : null
}

export async function fetchReferences(
  literaryItemId: string,
): Promise<Reference[]> {
  const { data, error } = await supabase
    .from('references')
    .select('id, literary_item_id, reference_title, reference_url')
    .eq('literary_item_id', literaryItemId)
    .order('reference_title', { ascending: true })

  if (error) {
    throw new Error(`Unable to load references: ${error.message}`)
  }

  return (data ?? []).map((row: Record<string, unknown>) =>
    mapReference(row),
  )
}

function mapLiteraryItemToDatabase(item: LiteraryItemFields) {
  return {
    sanskrit_verse: item.sanskritVerse,
    word_meanings: item.wordMeanings,
    text: item.text,
    author: item.author,
    category: item.category,
    subcategory: item.subcategory,
    original_source: item.originalSource,
    tags: item.tags,
  }
}

function mapLiteraryItemChangesToDatabase(changes: LiteraryItemChanges) {
  const mapped: Record<string, unknown> = {}

  if (changes.sanskritVerse !== undefined) {
    mapped.sanskrit_verse = changes.sanskritVerse
  }
  if (changes.wordMeanings !== undefined) {
    mapped.word_meanings = changes.wordMeanings
  }
  if (changes.text !== undefined) {
    mapped.text = changes.text
  }
  if (changes.author !== undefined) {
    mapped.author = changes.author
  }
  if (changes.category !== undefined) {
    mapped.category = changes.category
  }
  if (changes.subcategory !== undefined) {
    mapped.subcategory = changes.subcategory
  }
  if (changes.originalSource !== undefined) {
    mapped.original_source = changes.originalSource
  }
  if (changes.tags !== undefined) {
    mapped.tags = changes.tags
  }

  return mapped
}

export async function createLiteraryItem(
  item: LiteraryItemFields,
): Promise<LiteraryItem> {
  const { data, error } = await supabase
    .from('literary_items')
    .insert(mapLiteraryItemToDatabase(item))
    .select('*')
    .single()

  if (error) {
    throw new Error(`Unable to add literary item: ${error.message}`)
  }

  invalidateLiteraryItemsCache()
  return mapLiteraryItem(data as Record<string, unknown>)
}

export async function updateLiteraryItem(
  id: string,
  changes: LiteraryItemChanges,
): Promise<void> {
  const updates = mapLiteraryItemChangesToDatabase(changes)
  const { data, error } = await supabase
    .from('literary_items')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (error) {
    throw new Error(`Unable to update literary item: ${error.message}`)
  }
  if (!data) {
    throw new Error('No literary item was updated. It may have been deleted or access was denied.')
  }
  invalidateLiteraryItemsCache()
}

export async function deleteLiteraryItem(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('literary_items')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (error) {
    throw new Error(`Unable to delete literary item: ${error.message}`)
  }
  if (!data) {
    throw new Error('No literary item was deleted. It may already be gone or access was denied.')
  }
  invalidateLiteraryItemsCache()
}

function normalizeReference(reference: {
  referenceTitle: string
  referenceUrl: string | null
}): string {
  return `${reference.referenceTitle.trim().toLocaleLowerCase()}\u0000${(reference.referenceUrl ?? '').trim().toLocaleLowerCase()}`
}

export async function saveReferences(
  literaryItemId: string,
  references: ReferenceDraft[],
): Promise<void> {
  const seen = new Set<string>()
  for (const reference of references) {
    const key = normalizeReference(reference)
    if (seen.has(key)) {
      throw new Error('Duplicate references are not allowed.')
    }
    seen.add(key)
  }

  const existingReferences = await fetchReferences(literaryItemId)
  const existingIds = new Set(existingReferences.map((reference) => reference.id))
  const retainedIds = new Set<string>()

  for (const reference of references) {
    const title = reference.referenceTitle.trim()
    const url = reference.referenceUrl.trim()
    if (!title) {
      throw new Error('Every reference must have a title.')
    }

    if (reference.id) {
      if (!existingIds.has(reference.id)) {
        throw new Error('A reference does not belong to this item.')
      }

      retainedIds.add(reference.id)
      const current = existingReferences.find((entry) => entry.id === reference.id)
      if (
        current &&
        (current.referenceTitle !== title ||
          (current.referenceUrl ?? '') !== url)
      ) {
        const { data, error } = await supabase
          .from('references')
          .update({
            reference_title: title,
            reference_url: url || null,
          })
          .eq('id', reference.id)
          .eq('literary_item_id', literaryItemId)
          .select('id')
          .maybeSingle()

        if (error) {
          throw new Error(`Unable to update reference: ${error.message}`)
        }
        if (!data) {
          throw new Error('The reference was not updated. It may have been removed or access was denied.')
        }
      }
    } else {
      const alreadySaved = existingReferences.find(
        (existing) =>
          !retainedIds.has(existing.id) &&
          normalizeReference(existing) === normalizeReference(reference),
      )
      if (alreadySaved) {
        retainedIds.add(alreadySaved.id)
        continue
      }

      const { error } = await supabase.from('references').insert({
        literary_item_id: literaryItemId,
        reference_title: title,
        reference_url: url || null,
      })

      if (error) {
        throw new Error(`Unable to add reference: ${error.message}`)
      }
    }
  }

  for (const reference of existingReferences) {
    if (!retainedIds.has(reference.id)) {
      const { data, error } = await supabase
        .from('references')
        .delete()
        .eq('id', reference.id)
        .eq('literary_item_id', literaryItemId)
        .select('id')
        .maybeSingle()

      if (error) {
        throw new Error(`Unable to remove reference: ${error.message}`)
      }
      if (!data) {
        throw new Error('The reference was not removed. It may already be gone or access was denied.')
      }
    }
  }
}
