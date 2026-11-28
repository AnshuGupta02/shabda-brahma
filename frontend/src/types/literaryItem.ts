export interface LiteraryItem {
  id: string
  text: string
  author: string
  category: string
  subcategory: string
  originalSource: string
  tags: string[]
  sanskritVerse: string
  wordMeanings: string
}

export interface Reference {
  id: string
  referenceTitle: string
  referenceUrl: string | null
}

export interface ReferenceDraft {
  id?: string
  referenceTitle: string
  referenceUrl: string
}
