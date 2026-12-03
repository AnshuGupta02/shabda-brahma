import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Navbar from '../../components/Navbar/Navbar'
import {
  deleteLiteraryItem,
  fetchLiteraryItems,
  getCachedLiteraryItems,
} from '../../data/literaryItems'
import type { LiteraryItem } from '../../types/literaryItem'
import './AdminPage.css'

const categories = ['All categories', 'Poems', 'Verses', 'Quotations', 'Pastimes & Stories']
const DASHBOARD_FILTERS_KEY = 'shabda-brahma:admin-dashboard-filters'

function readDashboardFilters() {
  try {
    const stored = sessionStorage.getItem(DASHBOARD_FILTERS_KEY)
    if (!stored) {
      return { search: '', categoryFilter: 'All categories' }
    }

    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object') {
      return { search: '', categoryFilter: 'All categories' }
    }
    const filters = parsed as Record<string, unknown>
    return {
      search: typeof filters.search === 'string' ? filters.search : '',
      categoryFilter:
        typeof filters.categoryFilter === 'string' &&
        categories.includes(filters.categoryFilter)
          ? filters.categoryFilter
          : 'All categories',
    }
  } catch {
    return { search: '', categoryFilter: 'All categories' }
  }
}

function saveDashboardFilters(search: string, categoryFilter: string) {
  try {
    sessionStorage.setItem(
      DASHBOARD_FILTERS_KEY,
      JSON.stringify({ search, categoryFilter }),
    )
  } catch {
    // Keep filters usable even when browser storage is unavailable.
  }
}

function AdminDashboardPage() {
  const location = useLocation()
  const [items, setItems] = useState<LiteraryItem[]>(
    () => getCachedLiteraryItems() ?? [],
  )
  const [savedFilters] = useState(readDashboardFilters)
  const [search, setSearch] = useState(savedFilters.search)
  const [categoryFilter, setCategoryFilter] = useState(savedFilters.categoryFilter)
  const [isLoading, setIsLoading] = useState(
    () => getCachedLiteraryItems() === null,
  )
  const [isDeleting, setIsDeleting] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionMessage, setActionMessage] = useState(
    (location.state as { success?: string } | null)?.success ?? '',
  )
  const [selectedItem, setSelectedItem] = useState<LiteraryItem | null>(null)
  const deleteDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let active = true

    fetchLiteraryItems()
      .then((loadedItems) => {
        if (active) {
          setItems(loadedItems)
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : 'Unable to load literary items.',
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
  }, [])

  useEffect(() => {
    const dialog = deleteDialogRef.current
    if (!dialog) {
      return
    }

    if (selectedItem && !dialog.open) {
      dialog.showModal()
    } else if (!selectedItem && dialog.open) {
      dialog.close()
    }
  }, [selectedItem])

  const filteredItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return items.filter((item) => {
      const matchesCategory =
        categoryFilter === 'All categories' || item.category === categoryFilter
      const searchable = [
        item.text,
        item.author,
        item.category,
        item.subcategory,
        item.originalSource,
        ...item.tags,
      ].join(' ').toLocaleLowerCase()
      return matchesCategory && (!query || searchable.includes(query))
    })
  }, [categoryFilter, items, search])

  const confirmDelete = async () => {
    if (!selectedItem) {
      return
    }

    setIsDeleting(true)
    setLoadError('')
    setActionMessage('')
    try {
      await deleteLiteraryItem(selectedItem.id)
      setItems((currentItems) =>
        currentItems.filter((item) => item.id !== selectedItem.id),
      )
      setSelectedItem(null)
      setActionMessage('Literary item and its references were deleted.')
      setLoadError('')
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Unable to delete literary item.',
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="admin-page">
      <Navbar />
      <main className="admin-content">
        <header className="admin-dashboard-heading">
          <div className="admin-heading">
            <p>Śabda Brahma</p>
            <h1>Content management</h1>
          </div>
          <Link
            to="/admin/items/new"
            state={{ startNew: true }}
            className="admin-primary-button"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M10 4v12M4 10h12"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.7"
              />
            </svg>
            <span>Add Literary Item</span>
          </Link>
        </header>

        {actionMessage && (
          <p className="admin-success" role="status">{actionMessage}</p>
        )}
        {loadError && <p className="admin-error" role="alert">{loadError}</p>}

        <section className="admin-list-panel" aria-label="Literary items">
          <div className="admin-list-tools">
            <label htmlFor="admin-search">Search items</label>
            <input
              id="admin-search"
              type="search"
              value={search}
              onChange={(event) => {
                const nextSearch = event.target.value
                setSearch(nextSearch)
                saveDashboardFilters(nextSearch, categoryFilter)
              }}
              placeholder="Search literary items"
            />
            <label htmlFor="admin-category">Category</label>
            <select
              id="admin-category"
              value={categoryFilter}
              onChange={(event) => {
                const nextCategory = event.target.value
                setCategoryFilter(nextCategory)
                saveDashboardFilters(search, nextCategory)
              }}
            >
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
            {!isLoading && <span className="admin-item-count">{filteredItems.length} items</span>}
          </div>

          {isLoading ? (
            <p className="admin-list-message" role="status">Loading literary items…</p>
          ) : filteredItems.length === 0 ? (
            <div className="admin-list-message">
              <p>{loadError ? 'Items could not be loaded.' : items.length ? 'No matching items.' : 'No literary items yet.'}</p>
            </div>
          ) : (
            <div className="admin-table-scroll">
              <table className="admin-items-table">
                <thead>
                  <tr>
                    <th scope="col">Literary Item</th>
                    <th scope="col">Category</th>
                    <th scope="col">Author</th>
                    <th scope="col">Original Source</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.id}>
                      <td className="admin-table-item">
                        <Link
                          to={`/item/${item.id}`}
                          state={{ returnTo: '/admin' }}
                          className="admin-table-item-link"
                        >
                          {item.subcategory || item.text.slice(0, 100) || 'Untitled item'}
                        </Link>
                      </td>
                      <td>{item.category || '—'}</td>
                      <td>{item.author || '—'}</td>
                      <td>{item.originalSource?.trim() || ''}</td>
                      <td>
                        <div className="admin-item-actions">
                          <Link
                            to={`/admin/items/${item.id}/edit`}
                            className="admin-icon-action"
                            aria-label={`Edit ${item.subcategory || 'literary item'}`}
                            title="Edit"
                          >
                            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                              <path
                                d="M11.5 4.5l4 4M3.5 16.5l3.7-.8L16 6.9a1.77 1.77 0 00-2.5-2.5l-8.8 8.8-.8 3.3z"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="1.4"
                              />
                            </svg>
                          </Link>
                          <button
                            type="button"
                            className="admin-icon-action admin-icon-delete"
                            aria-label={`Delete ${item.subcategory || 'literary item'}`}
                            title="Delete"
                            onClick={() => setSelectedItem(item)}
                          >
                            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                              <path
                                d="M4.5 6h11m-9.8 0l.6 10h8.4l.6-10M8 6V4h4v2m-3 3v4m2-4v4"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="1.4"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <dialog
        ref={deleteDialogRef}
        className="admin-confirm-dialog"
        role="alertdialog"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
        onClose={() => setSelectedItem(null)}
      >
        <h2 id="delete-title">Delete this literary item?</h2>
        <p id="delete-description">
          Delete “{selectedItem?.subcategory || selectedItem?.text.slice(0, 80)}”
          and its associated references?
        </p>
        <div className="admin-form-actions">
          <button
            type="button"
            className="admin-cancel-button"
            onClick={() => setSelectedItem(null)}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="admin-delete-button"
            onClick={confirmDelete}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting…' : 'Delete item'}
          </button>
        </div>
      </dialog>
    </div>
  )
}

export default AdminDashboardPage
