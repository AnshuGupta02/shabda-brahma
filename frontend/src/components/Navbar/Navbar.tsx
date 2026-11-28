import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import AppLogo from '../../assets/AppLogo.png'
import { supabase } from '../../lib/supabaseClient'
import { useAdminAccess } from '../../auth/useAdminAccess'
import './Navbar.css'

function Navbar() {
  const { isAdmin } = useAdminAccess()
  const [isSignOutDialogOpen, setIsSignOutDialogOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const signOutDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = signOutDialogRef.current
    if (!dialog) {
      return
    }

    if (isSignOutDialogOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isSignOutDialogOpen && dialog.open) {
      dialog.close()
    }
  }, [isSignOutDialogOpen])

  const handleSignOut = async () => {
    setSignOutError('')
    setIsSigningOut(true)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setSignOutError(error.message)
      }
    } catch (error) {
      setSignOutError(
        error instanceof Error
          ? error.message
          : 'Unable to sign out. Please try again.',
      )
    } finally {
      setIsSignOutDialogOpen(false)
      setIsSigningOut(false)
    }
  }

  return (
    <>
      <nav className="navbar">
        <Link to="/" className="navbar-brand">
          <img src={AppLogo} alt="Śabda Brahma" />
        </Link>

        <div className="navbar-links">
          <Link to="/#explore">Explore</Link>
          <Link to="/#about">About</Link>
          {isAdmin ? (
            <>
              <Link to="/admin">Admin</Link>
              <button
                type="button"
                className="navbar-auth-button"
                onClick={() => setIsSignOutDialogOpen(true)}
              >
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login">Login</Link>
          )}
        </div>
        {signOutError && (
          <p className="navbar-auth-error" role="alert">
            {signOutError}
          </p>
        )}
      </nav>

      <dialog
        ref={signOutDialogRef}
        className="signout-dialog"
        role="alertdialog"
        aria-labelledby="signout-title"
        aria-describedby="signout-description"
        onClose={() => setIsSignOutDialogOpen(false)}
      >
        <div className="signout-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M10 17l5-5-5-5M15 12H3m9-7h5a2 2 0 012 2v10a2 2 0 01-2 2h-5"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
            />
          </svg>
        </div>
        <h2 id="signout-title">Sign out?</h2>
        <p id="signout-description">
          You’ll need to sign in again to manage the collection.
        </p>
        <div className="signout-actions">
          <button
            type="button"
            className="signout-cancel"
            onClick={() => setIsSignOutDialogOpen(false)}
            disabled={isSigningOut}
          >
            Stay signed in
          </button>
          <button
            type="button"
            className="signout-confirm"
            onClick={handleSignOut}
            disabled={isSigningOut}
          >
            {isSigningOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </dialog>
    </>
  )
}

export default Navbar