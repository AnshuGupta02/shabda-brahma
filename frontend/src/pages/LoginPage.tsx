import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAdminAccess } from '../auth/useAdminAccess'
import Navbar from '../components/Navbar/Navbar'
import { supabase } from '../lib/supabaseClient'
import './LoginPage.css'

function LoginPage() {
  const navigate = useNavigate()
  const {
    session,
    isAdmin,
    isLoading: authLoading,
    error: authorizationError,
  } = useAdminAccess()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!authLoading && isAdmin) {
      navigate('/admin', { replace: true })
    }
  }, [authLoading, isAdmin, navigate])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage('')

    const normalizedEmail = email.trim()
    if (!normalizedEmail || !password) {
      setErrorMessage('Enter your email address and password.')
      return
    }

    setIsSubmitting(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      })

      if (error) {
        setErrorMessage(error.message)
        return
      }

      navigate('/admin', { replace: true })
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to sign in. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleUnauthorizedSignOut = async () => {
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setErrorMessage(error.message)
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to sign out.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (authLoading || isAdmin) {
    return (
      <main className="login-page">
        <p className="login-status" role="status">Checking your session…</p>
      </main>
    )
  }

  if (session) {
    return (
      <div className="login-page">
        <Navbar />
        <main className="login-content">
          <section className="login-card" aria-labelledby="access-title">
            <p className="login-eyebrow">Śabda Brahma</p>
            <h1 id="access-title">Administrator access required</h1>
            <p className="login-description">
              This account is not authorized to manage the collection.
            </p>
            {authorizationError && (
              <p className="login-error" role="alert">{authorizationError}</p>
            )}
            {errorMessage && (
              <p className="login-error" role="alert">{errorMessage}</p>
            )}
            <button
              type="button"
              className="login-signout-button"
              onClick={handleUnauthorizedSignOut}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing out…' : 'Sign out'}
            </button>
          </section>
        </main>
      </div>
    )
  }

  return (
    <div className="login-page">
      <Navbar />
      <main className="login-content">
        <section className="login-card" aria-labelledby="login-title">
          <p className="login-eyebrow">Śabda Brahma</p>
          <h1 id="login-title">Administrator login</h1>
          <p className="login-description">
            Sign in to manage the collection.
          </p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={isSubmitting}
            />

            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={isSubmitting}
            />

            {errorMessage && (
              <p className="login-error" role="alert">
                {errorMessage}
              </p>
            )}

            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Login'}
            </button>
          </form>
        </section>
      </main>
    </div>
  )
}

export default LoginPage
