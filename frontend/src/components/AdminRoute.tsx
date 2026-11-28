import { useEffect, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAdminAccess } from '../auth/useAdminAccess'
import Navbar from './Navbar/Navbar'

interface AdminRouteProps {
  children: ReactNode
}

function AdminRoute({ children }: AdminRouteProps) {
  const { session, isAdmin, isLoading, error } = useAdminAccess()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && !session && !error) {
      navigate('/login', { replace: true })
    }
  }, [error, isLoading, navigate, session])

  if (isLoading || (!session && !error)) {
    return (
      <div className="admin-page">
        <Navbar />
        <p className="admin-status" role="status">Verifying administrator access…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="admin-page">
        <Navbar />
        <main className="admin-message" role="alert">
          <h1>Unable to verify access</h1>
          <p>{error}</p>
          <Link to="/">Return to the public collection</Link>
        </main>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="admin-page">
        <Navbar />
        <main className="admin-message">
          <h1>Administrator access required</h1>
          <p>This account is not authorized to manage literary items.</p>
          <Link to="/">Return to the public collection</Link>
        </main>
      </div>
    )
  }

  return children
}

export default AdminRoute
