import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import Navbar from '../../components/Navbar/Navbar'
import ResultCard from '../../components/ResultCard/ResultCard'
import {
  fetchLiteraryItems,
  getCachedLiteraryItems,
} from '../../data/literaryItems'
import type { LiteraryItem } from '../../types/literaryItem'

import './CategoryPage.css'

const categoryDetails: Record<
  string,
  { title: string; description: string }
> = {
  '/poems': {
    title: 'Poems',
    description: 'Explore poems on devotion, philosophy, love and life.',
  },
  '/verses': {
    title: 'Verses',
    description: 'Discover verses from scriptures and classical literature.',
  },
  '/quotations': {
    title: 'Quotations',
    description: 'Read memorable thoughts, reflections and timeless wisdom.',
  },
  '/pastimes-stories': {
    title: 'Pastimes & Stories',
    description: 'Explore stories, historical accounts and inspiring narratives.',
  },
}

function CategoryPage() {
  const location = useLocation()
  const category = categoryDetails[location.pathname]
  const [items, setItems] = useState<LiteraryItem[]>(
    () => getCachedLiteraryItems() ?? [],
  )
  const [isLoading, setIsLoading] = useState(
    () => getCachedLiteraryItems() === null,
  )
  const [loadError, setLoadError] = useState('')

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

  const categoryItems = items.filter(
    (item) => item.category === category?.title,
  )

  if (!category) {
    return <p>Category not found.</p>
  }

  return (
    <div className="category-page">
      <Navbar />

      <section className="category-header">
        <Link to="/" className="back-link">
          ← Back to Home
        </Link>

        <h1>{category.title}</h1>
        <p>{category.description}</p>
        {!isLoading && !loadError && (
          <span>{categoryItems.length} items</span>
        )}
      </section>

      <section className="category-content">
        {loadError && items.length > 0 && (
          <p role="alert">
            Unable to refresh the collection. Showing previously loaded items.
          </p>
        )}
        {isLoading ? (
          <div className="category-empty" role="status">
            <p>Loading literary items…</p>
          </div>
        ) : loadError && items.length === 0 ? (
          <div className="category-empty" role="alert">
            <h2>Unable to load the collection</h2>
            <p>{loadError}</p>
          </div>
        ) : categoryItems.length > 0 ? (
          <div className="category-grid">
            {categoryItems.map((item) => (
              <ResultCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="category-empty">
            <h2>
              {items.length === 0 ? 'Collection coming soon' : 'No items in this category'}
            </h2>
            <p>
              {items.length === 0
                ? "We're working on adding more entries to this collection."
                : 'There are no literary items in this category yet.'}
            </p>
          </div>
        )}
      </section>
    </div>
  )
}

export default CategoryPage