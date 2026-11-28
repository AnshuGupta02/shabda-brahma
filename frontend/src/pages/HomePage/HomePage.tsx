import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import Navbar from '../../components/Navbar/Navbar'
import SearchBar from '../../components/SearchBar/SearchBar'
import ResultCard from '../../components/ResultCard/ResultCard'
import ExploreCard from '../../components/ExploreCard/ExploreCard'

import {
  fetchLiteraryItems,
  getCachedLiteraryItems,
} from '../../data/literaryItems'
import type { LiteraryItem } from '../../types/literaryItem'

import './HomePage.css'

const RESULTS_PER_PAGE = 12
const HOME_VIEW_STATE_KEY = 'shabda-brahma:home-view-state'

interface HomeViewState {
  searchQuery: string
  currentPage: number
}

function readHomeViewState(): HomeViewState | null {
  try {
    const stored = sessionStorage.getItem(HOME_VIEW_STATE_KEY)
    if (!stored) {
      return null
    }

    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object') {
      return null
    }
    const state = parsed as Record<string, unknown>
    return typeof state.searchQuery === 'string' &&
      typeof state.currentPage === 'number' &&
      Number.isInteger(state.currentPage) &&
      state.currentPage > 0
      ? { searchQuery: state.searchQuery, currentPage: state.currentPage }
      : null
  } catch {
    return null
  }
}

function saveHomeViewState(state: HomeViewState) {
  try {
    sessionStorage.setItem(HOME_VIEW_STATE_KEY, JSON.stringify(state))
  } catch {
    // The page remains usable if browser storage is unavailable.
  }
}

function normalizeSearchText(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

const categories = [
  {
    title: 'Poems',
    description: 'Explore poems on devotion, philosophy, love and life.',
    path: '/poems',
  },
  {
    title: 'Verses',
    description: 'Discover verses from scriptures and classical literature.',
    path: '/verses',
  },
  {
    title: 'Quotations',
    description: 'Read memorable thoughts, reflections and timeless wisdom.',
    path: '/quotations',
  },
  {
    title: 'Pastimes & Stories',
    description: 'Explore stories, historical accounts and inspiring narratives.',
    path: '/pastimes-stories',
  },
]

function getPageNumbers(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const pages: (number | '...')[] = [1]

  if (currentPage > 3) {
    pages.push('...')
  }

  const startPage = Math.max(2, currentPage - 1)
  const endPage = Math.min(totalPages - 1, currentPage + 1)

  for (let page = startPage; page <= endPage; page++) {
    pages.push(page)
  }

  if (currentPage < totalPages - 2) {
    pages.push('...')
  }

  pages.push(totalPages)

  return pages
}

function HomePage() {
  const location = useLocation()

  const navigationState = location.state as {
    searchQuery?: string
    currentPage?: number
  } | null

  const [savedViewState] = useState(readHomeViewState)
  const [searchQuery, setSearchQuery] = useState(
    navigationState?.searchQuery ?? savedViewState?.searchQuery ?? '',
  )

  const [currentPage, setCurrentPage] = useState(
    navigationState?.currentPage ?? savedViewState?.currentPage ?? 1,
  )
  const [items, setItems] = useState<LiteraryItem[]>(
    () => getCachedLiteraryItems() ?? [],
  )
  const [isLoading, setIsLoading] = useState(
    () => getCachedLiteraryItems() === null,
  )
  const [loadError, setLoadError] = useState('')

  const navigate = useNavigate()

  useEffect(() => {
    const sectionId = location.hash.slice(1)

    if (sectionId) {
      document.getElementById(sectionId)?.scrollIntoView()
    }
  }, [location.hash])

  useEffect(() => {
    let isActive = true

    fetchLiteraryItems()
      .then((loadedItems) => {
        if (isActive) {
          setItems(loadedItems)
        }
      })
      .catch((error: unknown) => {
        if (isActive) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Unable to load literary items.',
          )
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false)
        }
      })

    return () => {
      isActive = false
    }
  }, [])

  const filteredItems = items.filter((item) => {
    const searchableContent = normalizeSearchText(
      [
        item.text,
        item.author,
        item.originalSource,
        item.category,
        item.subcategory,
        item.sanskritVerse,
        item.wordMeanings,
        ...item.tags,
      ].join(' '),
    )

    return searchableContent.includes(normalizeSearchText(searchQuery))
  })

  const totalPages = Math.ceil(filteredItems.length / RESULTS_PER_PAGE)
  const activePage = Math.max(1, Math.min(currentPage, totalPages || 1))
  const startIndex = (activePage - 1) * RESULTS_PER_PAGE

  const paginatedItems = filteredItems.slice(
    startIndex,
    startIndex + RESULTS_PER_PAGE,
  )

  const handleSearch = (query: string) => {
    const nextSearchQuery = query.trim()
    setSearchQuery(nextSearchQuery)
    setCurrentPage(1)
    saveHomeViewState({ searchQuery: nextSearchQuery, currentPage: 1 })
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    saveHomeViewState({ searchQuery, currentPage: page })

    document.querySelector('.search-results')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  return (
    <div className="app">
      <Navbar />

      <section className="hero">
        <p className="hero-subtitle">
          A Literary Collection from the Lectures of Indradyumna Swami
        </p>

        <h1>Śabda Brahma</h1>

        <p className="hero-description">
          Discover the words behind the wisdom. Explore a collection of poems,
          verses, quotations and stories from timeless literary traditions.
        </p>

        <SearchBar
          onSearch={handleSearch}
          initialQuery={searchQuery}
        />

        <p className="search-hint">
          Search by words, authors, books or topics
        </p>
        {!searchQuery && loadError && (
          <p className="no-results" role="alert">
            {loadError}
          </p>
        )}
      </section>

      {searchQuery && (
        <section className="search-results">
          <div className="section-heading">
            <h2>Search Results</h2>
            <p>
              {isLoading
                ? 'Loading literary items…'
                : `${filteredItems.length} items found for "${searchQuery}"`}
            </p>
          </div>

          {loadError && items.length > 0 && (
            <p className="no-results" role="alert">
              Unable to refresh the collection. Showing previously loaded items.
            </p>
          )}

          {isLoading ? (
            <div className="no-results" role="status">
              <p>Loading literary items…</p>
            </div>
          ) : loadError && items.length === 0 ? (
            <div className="no-results" role="alert">
              <h3>Unable to load the collection</h3>
              <p>{loadError}</p>
            </div>
          ) : filteredItems.length > 0 ? (
            <>
              <p className="results-count">
                Showing {startIndex + 1}–
                {Math.min(startIndex + RESULTS_PER_PAGE, filteredItems.length)}{' '}
                of {filteredItems.length} results
              </p>

              <div className="results-grid">
                {paginatedItems.map((item) => (
                  <ResultCard
                    key={item.id}
                    item={item}
                    returnState={{
                      searchQuery,
                      currentPage: activePage,
                    }}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="pagination">
                  <button
                    type="button"
                    className="pagination-arrow"
                    onClick={() => handlePageChange(activePage - 1)}
                    disabled={activePage === 1}
                  >
                    Previous
                  </button>

                  <div className="pagination-pages">
                    {getPageNumbers(activePage, totalPages).map(
                      (page, index) =>
                        page === '...' ? (
                          <span
                            className="pagination-ellipsis"
                            key={`ellipsis-${index}`}
                          >
                            ...
                          </span>
                        ) : (
                          <button
                            type="button"
                            key={page}
                            className={`pagination-number ${
                              activePage === page ? 'active' : ''
                            }`}
                            onClick={() => handlePageChange(page)}
                            aria-current={
                              activePage === page ? 'page' : undefined
                            }
                          >
                            {page}
                          </button>
                        ),
                    )}
                  </div>

                  <button
                    type="button"
                    className="pagination-arrow"
                    onClick={() => handlePageChange(activePage + 1)}
                    disabled={activePage === totalPages}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="no-results">
              <h3>
                {items.length === 0 ? 'No items available yet' : 'No results found'}
              </h3>
              <p>
                {items.length === 0
                  ? 'There are no literary items to display yet.'
                  : 'Try searching with different words or topics.'}
              </p>
            </div>
          )}
        </section>
      )}

      <section className="explore-section" id="explore">
        <div className="section-heading">
          <h2>Explore the Collection</h2>
          <p>Browse the collection by literary category.</p>
        </div>

        <div className="explore-grid">
          {categories.map((category) => (
            <ExploreCard
              key={category.title}
              title={category.title}
              description={category.description}
              onClick={() => navigate(category.path)}
            />
          ))}
        </div>
      </section>

      <section className="about-section" id="about">
        <h2>About Śabda Brahma</h2>

        <p>
          Śabda Brahma is a growing literary collection of poems, verses,
          quotations and stories shared or referenced in the lectures of
          Indradyumna Swami. It brings together literary works and their
          sources in one searchable archive.
        </p>
      </section>

      <footer className="app-footer">
        <span>Śabda Brahma</span>
        <p>Discover the words behind the wisdom.</p>
      </footer>
    </div>
  )
}

export default HomePage