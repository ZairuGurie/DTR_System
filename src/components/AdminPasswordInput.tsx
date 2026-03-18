import { useState } from 'react'
import type { FormEvent } from 'react'
import './AdminPasswordInput.css'

type AdminPasswordInputProps = {
  role: 'intern' | 'personnel' | 'admin'
  onSuccess: () => void
  onCancel: () => void
}

const ADMIN_PASSWORD = 'CITC2k26'

export default function AdminPasswordInput({ role, onSuccess, onCancel }: AdminPasswordInputProps) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()

    if (password.trim() === ADMIN_PASSWORD) {
      setError('')
      setPassword('')
      onSuccess()
      return
    }

    setError('Password incorrect. Please try again.')
  }

  return (
    <div className="admin-container">
      <p className="admin-title">
        Enter password to continue as <span>{role}</span>.
      </p>

      <form onSubmit={handleSubmit} className="admin-form">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter admin password"
          className="admin-input"
        />

        <div className="admin-buttons">
          <button type="submit" className="btn btn-primary">Submit</button>
          <button type="button" onClick={onCancel} className="btn btn-secondary">Cancel</button>
        </div>
      </form>

      {error && <div className="admin-error">{error}</div>}
    </div>
  )
}