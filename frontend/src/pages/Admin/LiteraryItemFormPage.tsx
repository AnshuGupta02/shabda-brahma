import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Navbar from '../../components/Navbar/Navbar'
import {
  createLiteraryItem,
  fetchReferences,
  fetchLiteraryItem,
  saveReferences,
  updateLiteraryItem,
  type LiteraryItemFields,
} from '../../data/literaryItems'
import type {
  ReferenceDraft,
  LiteraryItem,
} from '../../types/literaryItem'
import './AdminPage.css'

const categories = ['Poems', 'Verses', 'Quotations', 'Pastimes & Stories']

const emptyForm: LiteraryItemFields = {
  sanskritVerse: '',
  wordMeanings: '',
  text: '',
  author: '',
  category: '',
  subcategory: '',
  originalSource: '',
  tags: [],
}

interface LiteraryItemFormDraft {
  form: LiteraryItemFields
  references: ReferenceDraft[]
  tagsInput: string
}

const FORM_DRAFT_PREFIX = 'shabda-brahma:item-form-draft'

function getFormDraftKey(id?: string) {
  return `${FORM_DRAFT_PREFIX}:${id ?? 'new'}`
}

function isFormDraft(value: unknown): value is LiteraryItemFormDraft {
  if (!value || typeof value !== 'object') {
    return false
  }

  const draft = value as Record<string, unknown>
  const form = draft.form
  if (!form || typeof form !== 'object' || !Array.isArray(draft.references)) {
    return false
  }

  const fields = form as Record<string, unknown>
  return (
    typeof draft.tagsInput === 'string' &&
    typeof fields.sanskritVerse === 'string' &&
    typeof fields.wordMeanings === 'string' &&
    typeof fields.text === 'string' &&
    typeof fields.author === 'string' &&
    typeof fields.category === 'string' &&
    typeof fields.subcategory === 'string' &&
    typeof fields.originalSource === 'string' &&
    Array.isArray(fields.tags) &&
    fields.tags.every((tag) => typeof tag === 'string') &&
    draft.references.every((reference) => {
      if (!reference || typeof reference !== 'object') {
        return false
      }
      const entry = reference as Record<string, unknown>
      return (
        (entry.id === undefined || typeof entry.id === 'string') &&
        typeof entry.referenceTitle === 'string' &&
        typeof entry.referenceUrl === 'string'
      )
    })
  )
}

function readFormDraft(key: string): LiteraryItemFormDraft | null {
  try {
    const stored = sessionStorage.getItem(key)
    if (!stored) {
      return null
    }

    const parsed: unknown = JSON.parse(stored)
    return isFormDraft(parsed) ? parsed : null
  } catch {
    return null
  }
}

function removeFormDraft(key: string) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // The form remains usable if browser storage is unavailable.
  }
}

function itemToForm(item: LiteraryItem): LiteraryItemFields {
  return {
    sanskritVerse: item.sanskritVerse,
    wordMeanings: item.wordMeanings,
    text: item.text,
    author: item.author,
    category: item.category,
    subcategory: item.subcategory,
    originalSource: item.originalSource,
    tags: [...item.tags],
  }
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function getChangedFields(
  original: LiteraryItem,
  updated: LiteraryItemFields,
): Partial<LiteraryItemFields> {
  const changes: Partial<LiteraryItemFields> = {}

  for (const field of Object.keys(updated) as (keyof LiteraryItemFields)[]) {
    const originalValue = original[field]
    const updatedValue = updated[field]
    const isEqual = Array.isArray(originalValue) && Array.isArray(updatedValue)
      ? originalValue.length === updatedValue.length &&
        originalValue.every((value, index) => value === updatedValue[index])
      : originalValue === updatedValue

    if (!isEqual) {
      Object.assign(changes, { [field]: updatedValue })
    }
  }

  return changes
}

function LiteraryItemFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const isEditing = Boolean(id)
  const navigationState = location.state as {
    error?: string
    startNew?: boolean
    returnTo?: string
    returnState?: unknown
  } | null
  const startNewForm = !id && navigationState?.startNew === true
  const returnTo = isEditing
    ? navigationState?.returnTo ?? '/admin'
    : '/admin'
  const draftKey = getFormDraftKey(id)
  const [initialDraft] = useState(() =>
    startNewForm ? null : readFormDraft(draftKey),
  )
  const [form, setForm] = useState<LiteraryItemFields>(
    () => initialDraft?.form ?? emptyForm,
  )
  const [originalItem, setOriginalItem] = useState<LiteraryItem | null>(null)
  const [references, setReferences] = useState<ReferenceDraft[]>(
    () => initialDraft?.references ?? [],
  )
  const [tagsInput, setTagsInput] = useState(
    () => initialDraft?.tagsInput ?? '',
  )
  const [isLoading, setIsLoading] = useState(
    isEditing && initialDraft === null,
  )
  const [isDraftReady, setIsDraftReady] = useState(
    () => !isEditing || initialDraft !== null,
  )
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState(
    navigationState?.error ?? '',
  )
  const currentDraftKey = useRef(draftKey)
  const draftCleared = useRef(false)

  const persistDraft = (
    nextForm: LiteraryItemFields,
    nextReferences: ReferenceDraft[],
    nextTagsInput: string,
  ) => {
    if (
      !isDraftReady ||
      draftCleared.current ||
      currentDraftKey.current !== draftKey
    ) {
      return
    }

    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({
          form: nextForm,
          references: nextReferences,
          tagsInput: nextTagsInput,
        } satisfies LiteraryItemFormDraft),
      )
    } catch {
      setErrorMessage('Unable to preserve this unsaved form in this browser session.')
    }
  }

  useEffect(() => {
    if (startNewForm) {
      removeFormDraft(draftKey)
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [draftKey, location.pathname, navigate, startNewForm])

  useEffect(() => {
    const keyChanged = currentDraftKey.current !== draftKey
    currentDraftKey.current = draftKey
    const savedDraft = readFormDraft(draftKey)

    if (keyChanged) {
      setForm(savedDraft?.form ?? emptyForm)
      setReferences(savedDraft?.references ?? [])
      setTagsInput(savedDraft?.tagsInput ?? '')
      setOriginalItem(null)
      setIsDraftReady(Boolean(savedDraft) || !id)
      setErrorMessage('')
      draftCleared.current = false
    }

    if (!id) {
      return
    }

    let active = true
    Promise.all([fetchLiteraryItem(id), fetchReferences(id)])
      .then(([item, loadedReferences]) => {
        if (!active) {
          return
        }
        if (!item) {
          setErrorMessage('This literary item could not be found.')
          return
        }
        setOriginalItem(item)
        if (!savedDraft) {
          setForm(itemToForm(item))
          setReferences(
            loadedReferences.map((reference) => ({
              ...reference,
              referenceUrl: reference.referenceUrl ?? '',
            })),
          )
        }
        setIsDraftReady(true)
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error ? error.message : 'Unable to load this item.',
          )
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [draftKey, id])

  const updateField = <K extends keyof LiteraryItemFields>(
    field: K,
    value: LiteraryItemFields[K],
  ) => {
    const updatedForm = { ...form, [field]: value }
    setForm(updatedForm)
    persistDraft(updatedForm, references, tagsInput)
  }

  const addTags = () => {
    const additions = tagsInput
      .split(/[,\n]/)
      .map((tag) => tag.trim())
      .filter(Boolean)

    if (!additions.length) {
      return
    }

    const tags = [...form.tags]
    for (const tag of additions) {
      if (!tags.some((existing) => existing.toLocaleLowerCase() === tag.toLocaleLowerCase())) {
        tags.push(tag)
      }
    }
    const updatedForm = { ...form, tags }
    setForm(updatedForm)
    setTagsInput('')
    persistDraft(updatedForm, references, '')
  }

  const handleTagsKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTags()
    }
  }

  const handleReferenceChange = (
    index: number,
    field: 'referenceTitle' | 'referenceUrl',
    value: string,
  ) => {
    const updatedReferences = references.map((reference, referenceIndex) =>
      referenceIndex === index
        ? { ...reference, [field]: value }
        : reference,
    )
    setReferences(updatedReferences)
    persistDraft(form, updatedReferences, tagsInput)
  }

  const handleTagsInputChange = (value: string) => {
    setTagsInput(value)
    persistDraft(form, references, value)
  }

  const addReference = () => {
    const updatedReferences = [
      ...references,
      { referenceTitle: '', referenceUrl: '' },
    ]
    setReferences(updatedReferences)
    persistDraft(form, updatedReferences, tagsInput)
  }

  const removeReference = (index: number) => {
    const updatedReferences = references.filter(
      (_, referenceIndex) => referenceIndex !== index,
    )
    setReferences(updatedReferences)
    persistDraft(form, updatedReferences, tagsInput)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage('')

    if (isEditing && !originalItem) {
      setErrorMessage('This literary item could not be loaded for editing.')
      return
    }

    const enteredTags = tagsInput
      .split(/[,\n]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
    const allTags = [...form.tags]
    for (const tag of enteredTags) {
      if (!allTags.some((existing) => existing.toLocaleLowerCase() === tag.toLocaleLowerCase())) {
        allTags.push(tag)
      }
    }

    const values: LiteraryItemFields = {
      ...form,
      text: form.text.trim(),
      category: form.category.trim(),
      tags: allTags.map((tag) => tag.trim()).filter(Boolean),
    }

    if (!values.text || !categories.includes(values.category)) {
      setErrorMessage('Enter the text and choose a valid category.')
      return
    }

    const referencesToSave = references
      .map((reference) => ({
        ...reference,
        referenceTitle: reference.referenceTitle.trim(),
        referenceUrl: reference.referenceUrl.trim(),
      }))
      .filter((reference) => reference.referenceTitle || reference.referenceUrl)

    for (const reference of referencesToSave) {
      if (!reference.referenceTitle) {
        setErrorMessage('Every reference needs a title.')
        return
      }
      if (reference.referenceUrl && !isHttpUrl(reference.referenceUrl)) {
        setErrorMessage('Reference URLs must be valid HTTP or HTTPS links.')
        return
      }
    }

    setIsSaving(true)
    try {
      if (originalItem && id) {
        await updateLiteraryItem(id, getChangedFields(originalItem, values))
        try {
          await saveReferences(id, referencesToSave)
        } catch (error) {
          throw new Error(
            `The literary item was saved, but its references could not all be saved. ${
              error instanceof Error ? error.message : 'Please retry.'
            }`,
            { cause: error },
          )
        }
        draftCleared.current = true
        removeFormDraft(draftKey)
        navigate(returnTo, {
          replace: true,
          state:
            returnTo === '/admin'
              ? { success: 'Literary item updated successfully.' }
              : navigationState?.returnState,
        })
        return
      }

      const item = await createLiteraryItem(values)
      try {
        await saveReferences(item.id, referencesToSave)
      } catch (error) {
        draftCleared.current = true
        removeFormDraft(draftKey)
        navigate(`/admin/items/${item.id}/edit`, {
          replace: true,
          state: {
            error: `The literary item was created, but its references could not all be saved. ${
              error instanceof Error ? error.message : 'Please retry.'
            }`,
          },
        })
        return
      }

      draftCleared.current = true
      removeFormDraft(draftKey)
      navigate('/admin', {
        replace: true,
        state: { success: 'Literary item added successfully.' },
      })
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to save literary item.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="admin-page">
      <Navbar />
      <main className="admin-content admin-form-content">
        <Link
          to={returnTo}
          state={navigationState?.returnState}
          className="admin-back-link"
          onClick={() => {
            draftCleared.current = true
            removeFormDraft(draftKey)
          }}
        >
          {returnTo === '/admin' ? '← Back to dashboard' : '← Cancel'}
        </Link>
        <header className="admin-heading">
          <p>Content management</p>
          <h1>{isEditing ? 'Edit literary item' : 'Add literary item'}</h1>
        </header>

        {isLoading ? (
          <p className="admin-status" role="status">Loading literary item…</p>
        ) : isEditing && !originalItem && initialDraft === null ? (
          <div className="admin-error" role="alert">
            {errorMessage || 'This literary item could not be loaded for editing.'}
            <p><Link to={returnTo} state={navigationState?.returnState}>
              {returnTo === '/admin' ? 'Return to dashboard' : 'Return to item'}
            </Link></p>
          </div>
        ) : (
          <form className="admin-form" onSubmit={handleSubmit}>
            {errorMessage && <p className="admin-error" role="alert">{errorMessage}</p>}
            {isLoading && initialDraft && (
              <p className="admin-status" role="status">
                Checking the saved item before enabling changes…
              </p>
            )}

            <div className="admin-form-grid">
              <div>
                <label htmlFor="item-category">Category <span aria-hidden="true">*</span></label>
                <select
                  id="item-category"
                  value={form.category}
                  onChange={(event) => updateField('category', event.target.value)}
                  required
                  disabled={isSaving}
                >
                  <option value="">Choose category</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="item-subcategory">Subcategory</label>
                <input
                  id="item-subcategory"
                  value={form.subcategory}
                  onChange={(event) => updateField('subcategory', event.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="admin-form-full">
                <label htmlFor="item-sanskrit-verse">Sanskrit Verse</label>
                <textarea
                  id="item-sanskrit-verse"
                  value={form.sanskritVerse}
                  onChange={(event) => updateField('sanskritVerse', event.target.value)}
                  rows={4}
                  disabled={isSaving}
                />
              </div>
              <div className="admin-form-full">
                <label htmlFor="item-word-meanings">Word Meanings</label>
                <textarea
                  id="item-word-meanings"
                  value={form.wordMeanings}
                  onChange={(event) => updateField('wordMeanings', event.target.value)}
                  rows={3}
                  disabled={isSaving}
                />
              </div>
              <div className="admin-form-full">
                <label htmlFor="item-text">Text (Translation) <span aria-hidden="true">*</span></label>
                <textarea
                  id="item-text"
                  value={form.text}
                  onChange={(event) => updateField('text', event.target.value)}
                  required
                  rows={7}
                  disabled={isSaving}
                />
              </div>
              <div>
                <label htmlFor="item-author">Author</label>
                <input
                  id="item-author"
                  value={form.author}
                  onChange={(event) => updateField('author', event.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="admin-form-full">
                <label htmlFor="item-original-source">Original Source</label>
                <input
                  id="item-original-source"
                  value={form.originalSource}
                  onChange={(event) => updateField('originalSource', event.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="admin-form-full">
                <label htmlFor="item-tags">Tags</label>
                <div className="admin-tag-entry">
                  <input
                    id="item-tags"
                    value={tagsInput}
                    onChange={(event) => handleTagsInputChange(event.target.value)}
                    onKeyDown={handleTagsKeyDown}
                    placeholder="Type a tag and press Enter"
                    disabled={isSaving}
                  />
                  <button type="button" className="admin-secondary-button" onClick={addTags} disabled={isSaving}>
                    Add tag
                  </button>
                </div>
                {form.tags.length > 0 && (
                  <div className="admin-tag-list">
                    {form.tags.map((tag) => (
                      <span className="admin-tag" key={tag}>
                        {tag}
                        <button
                          type="button"
                          aria-label={`Remove ${tag}`}
                          onClick={() => updateField('tags', form.tags.filter((entry) => entry !== tag))}
                          disabled={isSaving}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <section className="admin-references">
              <div className="admin-section-heading">
                <div>
                  <h2>References</h2>
                  <p>Add one or more references related to this item.</p>
                </div>
                <button
                  type="button"
                  className="admin-secondary-button"
                  onClick={addReference}
                  disabled={isSaving}
                >
                  Add reference
                </button>
              </div>
              {references.map((reference, index) => (
                <div className="admin-reference-row" key={reference.id ?? `new-${index}`}>
                  <div>
                    <label htmlFor={`reference-title-${index}`}>
                      Reference title <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`reference-title-${index}`}
                      value={reference.referenceTitle}
                      onChange={(event) => handleReferenceChange(index, 'referenceTitle', event.target.value)}
                      required
                      disabled={isSaving}
                    />
                  </div>
                  <div>
                    <label htmlFor={`reference-url-${index}`}>Reference URL</label>
                    <input
                      id={`reference-url-${index}`}
                      type="url"
                      value={reference.referenceUrl}
                      onChange={(event) => handleReferenceChange(index, 'referenceUrl', event.target.value)}
                      placeholder="https://"
                      disabled={isSaving}
                    />
                  </div>
                  <button
                    type="button"
                    className="admin-remove-reference"
                    onClick={() => removeReference(index)}
                    disabled={isSaving}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </section>

            <div className="admin-form-actions">
              <Link
                to={returnTo}
                state={navigationState?.returnState}
                className="admin-cancel-button"
                onClick={() => {
                  draftCleared.current = true
                  removeFormDraft(draftKey)
                }}
              >
                Cancel
              </Link>
              <button
                type="submit"
                className="admin-primary-button"
                disabled={isSaving || isLoading || (isEditing && !originalItem)}
              >
                {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Add literary item'}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}

export default LiteraryItemFormPage
