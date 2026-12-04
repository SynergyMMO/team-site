import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAdmin } from '../../context/AdminContext'
import { API } from '../../api/endpoints'
import styles from './Admin.module.css'

export default function AdminLogin() {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const { login } = useAdmin()
  const navigate = useNavigate()

  async function handleLogin(e) {
    e.preventDefault()
    setMessage('')

    try {
      const res = await fetch(API.adminCheck, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: name, password }),
      })

      if (!res.ok) {
        setMessage(`Server error: ${res.status}`)
        return
      }

      const data = await res.json()

      if (data.authorized) {
        login(name, password, {
          isFullAdmin: data.isFullAdmin,
          allowedTabs: data.allowedTabs,
        })
        navigate('/admin/panel')
      } else {
        setMessage(data.message || 'Invalid credentials')
      }
    } catch {
      setMessage('Error connecting to server')
    }
  }

  return (
    <div className={styles.loginContainer}>
      <h2 className={styles.adminText}>{t('admin.login')}</h2>
      <form onSubmit={handleLogin}>
        <input
          type="text"
          className={styles.adminInput}
          placeholder={t('admin.username')}
          value={name}
          onChange={e => setName(e.target.value)}
        />
        <input
          type="password"
          className={styles.adminInput}
          placeholder={t('admin.password')}
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        <button type="submit" className={styles.loginBtn}>{t('admin.login')}</button>
      </form>
      {message && <div className={styles.adminMessage}>{message}</div>}
    </div>
  )
}
