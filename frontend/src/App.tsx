import { lazy, Suspense } from 'react'
import { Routes, Route, useParams } from 'react-router-dom'
import HomePage from './pages/HomePage/HomePage'
import CategoryPage from './pages/CategoryPage/CategoryPage'
import LiteraryItemPage from './pages/LiteraryItemPage/LiteraryItemPage'
import LoginPage from './pages/LoginPage'
import AdminRoute from './components/AdminRoute'

const AdminDashboardPage = lazy(
  () => import('./pages/Admin/AdminDashboardPage'),
)
const LiteraryItemFormPage = lazy(
  () => import('./pages/Admin/LiteraryItemFormPage'),
)

function LiteraryItemFormRoute() {
  const { id } = useParams()
  return <LiteraryItemFormPage key={id ?? 'new-item'} />
}

function App() {
  return (
    <Suspense fallback={<p role="status">Loading content management…</p>}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/poems" element={<CategoryPage />} />
        <Route path="/verses" element={<CategoryPage />} />
        <Route path="/quotations" element={<CategoryPage />} />
        <Route path="/pastimes-stories" element={<CategoryPage />} />
        <Route path="/item/:id" element={<LiteraryItemPage />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminDashboardPage />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/items/new"
          element={
            <AdminRoute>
              <LiteraryItemFormRoute />
            </AdminRoute>
          }
        />
        <Route
          path="/admin/items/:id/edit"
          element={
            <AdminRoute>
              <LiteraryItemFormRoute />
            </AdminRoute>
          }
        />
      </Routes>
    </Suspense>
  )
}

export default App