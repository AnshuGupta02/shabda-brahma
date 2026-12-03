import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'

import { useAdminAccess } from '../../auth/useAdminAccess'
import Navbar from '../../components/Navbar/Navbar'
import {
  fetchReferences,
  fetchLiteraryItem,
  getCachedLiteraryItems,
} from '../../data/literaryItems'
import type {
  Reference,
  LiteraryItem,
} from '../../types/literaryItem'

import './LiteraryItemPage.css'

function LiteraryItemPage() {
  const location = useLocation()
  const { isAdmin } = useAdminAccess()

  const returnState = location.state as {
    returnTo?: string
    searchQuery?: string
    currentPage?: number
  } | null

  const cameFromAdmin = returnState?.returnTo === '/admin'
  const cameFromSearch = Boolean(returnState?.searchQuery)

  const { id } = useParams()
  const [item, setItem] = useState<LiteraryItem | null>(
    () => getCachedLiteraryItems()?.find((cachedItem) => cachedItem.id === id) ?? null,
  )
  const [references, setReferences] = useState<Reference[]>([])
  const [isLoading, setIsLoading] = useState(
    () => !getCachedLiteraryItems()?.some((cachedItem) => cachedItem.id === id),
  )
  const [loadError, setLoadError] = useState('')
  const [referencesError, setReferencesError] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [copyErrorKey, setCopyErrorKey] = useState('')
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const wordMeaningLines = item?.wordMeanings
    .split(/\r?\n/)
    .flatMap((line) => line.split(';'))
    .map((line) => line.trim())
    .filter(Boolean) ?? []

  useEffect(() => {
    return () => {
      if (copyTimer.current) {
        clearTimeout(copyTimer.current)
      }
    }
  }, [])

  const copyText = async (key: string, value: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        throw new Error('Clipboard API is unavailable.')
      }
      setCopiedKey(key)
      setCopyErrorKey('')
      if (copyTimer.current) {
        clearTimeout(copyTimer.current)
      }
      copyTimer.current = setTimeout(() => setCopiedKey(''), 1800)
    } catch {
      try {
        const temporaryInput = document.createElement('textarea')
        temporaryInput.value = value
        temporaryInput.setAttribute('readonly', '')
        temporaryInput.style.position = 'fixed'
        temporaryInput.style.opacity = '0'
        document.body.appendChild(temporaryInput)
        try {
          temporaryInput.select()
          if (!document.execCommand('copy')) {
            throw new Error('Clipboard copy was rejected.')
          }
        } finally {
          document.body.removeChild(temporaryInput)
        }

        setCopiedKey(key)
        setCopyErrorKey('')
        if (copyTimer.current) {
          clearTimeout(copyTimer.current)
        }
        copyTimer.current = setTimeout(() => setCopiedKey(''), 1800)
      } catch {
        setCopiedKey('')
        setCopyErrorKey(key)
      }
    }
  }

  const renderCopyButton = (key: string, value: string) => (
    <span className="item-copy-control">
      <button
        type="button"
        className={`item-copy-button${copiedKey === key ? ' is-copied' : ''}`}
        onClick={() => void copyText(key, value)}
        aria-label={
          copiedKey === key
            ? 'Copied!'
            : key === 'verse'
              ? 'Copy Sanskrit verse'
              : key === 'synonyms'
                ? 'Copy synonyms'
                : key === 'text'
                  ? 'Copy literary text'
                  : 'Copy reference URL'
        }
        title={copiedKey === key ? 'Copied!' : 'Copy'}
      >
        {copiedKey === key ? (
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M4 10.5l4 4 8-9"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="7" y="6" width="9" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M13 6V4.5A1.5 1.5 0 0011.5 3h-7A1.5 1.5 0 003 4.5v9A1.5 1.5 0 004.5 15H7" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        )}
      </button>
      {copyErrorKey === key && (
        <span className="item-copy-error" role="status">
          Could not copy. Please copy the text manually.
        </span>
      )}
    </span>
  )

  useEffect(() => {
    let isActive = true

    const loadItem = async () => {
      if (!id) {
        setIsLoading(false)
        return
      }

      const cachedItem = getCachedLiteraryItems()?.find(
        (candidate) => candidate.id === id,
      )
      setItem(cachedItem ?? null)
      setIsLoading(!cachedItem)
      setLoadError('')
      setReferencesError('')

      try {
        const loadedItem = await fetchLiteraryItem(id)
        if (!isActive) {
          return
        }

        setItem(loadedItem)
        setIsLoading(false)

        if (loadedItem) {
          try {
            const loadedReferences = await fetchReferences(id)
            if (isActive) {
              setReferences(loadedReferences)
            }
          } catch (error) {
            if (isActive) {
              setReferencesError(
                error instanceof Error
                  ? error.message
                  : 'Unable to load references.',
              )
            }
          }
        } else {
          setReferences([])
        }
      } catch (error) {
        if (isActive) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Unable to load this literary item.',
          )
          setIsLoading(false)
        }
      }
    }

    void loadItem()

    return () => {
      isActive = false
    }
  }, [id])

  if (isLoading) {
    return (
      <div className="item-page">
        <Navbar />
        <div className="item-not-found" role="status">
          <p>Loading literary item…</p>
        </div>
      </div>
    )
  }

  if (loadError || !item) {
    return (
      <div className="item-page">
        <Navbar />
        <div className="item-not-found">
          <h2>{loadError ? 'Unable to load this item' : 'Item not found'}</h2>
          {loadError && <p role="alert">{loadError}</p>}
          <Link to="/">Return to Home</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="item-page">
      <Navbar />

      <main className="item-content">

        {cameFromAdmin ? (
          <Link to="/admin" className="back-link">
            ← Back to Content Management
          </Link>
        ) : cameFromSearch ? (
          <Link
            to="/"
            state={{
              searchQuery: returnState?.searchQuery,
              currentPage: returnState?.currentPage,
            }}
            className="back-link"
          >
            ← Back to Search Results
          </Link>
        ) : (
          <Link
            to={`/${item.category === 'Pastimes & Stories' ? 'pastimes-stories' : item.category.toLowerCase()}`}
            className="back-link"
          >
            ← Back to {item.category}
          </Link>
        )}

        <div className="item-heading">
          <span className="item-category">{item.category}</span>
          <div className="item-title-row">
            <h1>{item.subcategory}</h1>
            {isAdmin && (
              <Link
                to={`/admin/items/${item.id}/edit`}
                state={{
                  returnTo: `/item/${item.id}`,
                  returnState: location.state,
                }}
                className="item-edit-link"
                aria-label={`Edit ${item.subcategory || 'literary item'}`}
                title="Edit literary item"
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L8 18l-4 1 1-4 11.5-11.5z"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                  />
                </svg>
              </Link>
            )}
          </div>
        </div>

        {item.sanskritVerse.trim() && (
          <section className="item-sanskrit-section" aria-label="Sanskrit verse">
            {renderCopyButton('verse', item.sanskritVerse)}
            <p>{item.sanskritVerse}</p>
          </section>
        )}

        {wordMeaningLines.length > 0 && (
          <section className="item-word-meanings" aria-labelledby="word-meanings-title">
            <div className="item-section-heading">
              <h2 id="word-meanings-title">Synonyms</h2>
              {renderCopyButton('synonyms', item.wordMeanings)}
            </div>
            <div className="item-word-meaning-list">
              {wordMeaningLines.map((line, index) => {
                const match = line.match(/^(.+?)\s*(?:—|–|:)\s*(.+)$/)
                return (
                  <span
                    className="item-word-meaning-entry"
                    key={`${index}-${line}`}
                  >
                    {match ? (
                      <>
                        <span>
                          {match[1]
                            .split(/(\*[^*]+\*)/g)
                            .map((part, partIndex) =>
                              part.startsWith('*') && part.endsWith('*') ? (
                                <em key={partIndex}>{part.slice(1, -1)}</em>
                              ) : (
                                part
                              ),
                            )}
                        </span>
                        <span> — {match[2]}</span>
                      </>
                    ) : (
                      line
                    )}
                  </span>
                )
              })}
            </div>
          </section>
        )}

        <article className="item-text">
          {renderCopyButton('text', item.text)}
          <p>{item.text.replace(/(?:\r?\n[ \t]*){2,}/g, '\n\n')}</p>
        </article>

        {(item.author.trim() || item.originalSource.trim() || item.tags.length > 0) && (
          <section className="item-information" aria-label="Work details">
            {item.author.trim() && (
              <div className="item-detail">
                <strong>Author</strong>
                <span>{item.author}</span>
              </div>
            )}

            {item.originalSource.trim() && (
              <div className="item-detail">
                <strong>Original Source</strong>
                <span>{item.originalSource}</span>
              </div>
            )}

            {item.tags.length > 0 && (
              <div className="item-tags">
                {item.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            )}
          </section>
        )}

        {referencesError && <p role="alert">{referencesError}</p>}

        {references.length > 0 && (
          <section className="item-references" aria-labelledby="references-title">
            <h2 id="references-title">References</h2>
            <ul>
              {references.map((reference) => (
                <li key={reference.id}>
                  <div className="reference-entry">
                    {reference.referenceUrl ? (
                      <a
                        href={reference.referenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                          <path
                            d="M11 3h6v6M17 3l-8 8M15 11v5a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1h5"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.3"
                          />
                        </svg>
                        <span>{reference.referenceTitle}</span>
                      </a>
                    ) : (
                      <span className="reference-unlinked">
                        {reference.referenceTitle}
                      </span>
                    )}
                    {reference.referenceUrl &&
                      renderCopyButton(
                        `reference-${reference.id}`,
                        reference.referenceUrl,
                      )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}

export default LiteraryItemPage