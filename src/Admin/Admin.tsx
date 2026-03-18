import './Admin.css'
import '../App.css'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import AdminPasswordInput from '../components/AdminPassword2'

type User = {
  id: number
  name: string
  role: 'intern' | 'personnel' | 'admin'
  active: boolean
}

type AttendanceEntry = {
  id: string
  userId: number
  name: string
  role: 'intern' | 'personnel'
  date: string
  timeIn: string
  timeOut?: string
}

export default function Admin() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<User[]>([])
  const [attendance, setAttendance] = useState<AttendanceEntry[]>([])
  const [selectedUserId, setSelectedUserId] = useState<number | ''>('')
  const [form, setForm] = useState({ id: '', name: '', role: 'intern', active: true })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [adminAuthenticated, setAdminAuthenticated] = useState(false)


  const filteredAttendance = useMemo(() => {
    if (!selectedUserId) return attendance
    return attendance.filter((r) => r.userId === Number(selectedUserId))
  }, [attendance, selectedUserId])

  const loadData = async () => {
    try {
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .order('id', { ascending: true })

      if (userError) {
        console.warn('Supabase users load failed', userError)
        const local = localStorage.getItem('users')
        setUsers(local ? (JSON.parse(local) as User[]) : [])
      } else {
        setUsers(userData || [])
        localStorage.setItem('users', JSON.stringify(userData || []))
      }

      const { data: attData, error: attError } = await supabase
        .from('attendance')
        .select('*')
        .order('date', { ascending: false })

      if (attError) {
        console.warn('Supabase attendance load failed', attError)
        const local = localStorage.getItem('attendance')
        setAttendance(local ? (JSON.parse(local) as AttendanceEntry[]) : [])
      } else {
        setAttendance(attData || [])
        localStorage.setItem('attendance', JSON.stringify(attData || []))
      }
    } catch (err) {
      console.error('Admin loadData unexpected error', err)
      setError('Error loading data. Please refresh the page.')
    }
  }

  useEffect(() => {
    if (!adminAuthenticated) return
    loadData()
  }, [adminAuthenticated, navigate])

  if (!adminAuthenticated) {
    return (
      <div className="DTR_Container">
        <h2>Admin Panel Access</h2>
        <AdminPasswordInput
          role="admin"
          onSuccess={() => setAdminAuthenticated(true)}
          onCancel={() => navigate('/')}
        />
      </div>
    )
  }


  const addOrUpdateUser = async () => {
    setError('')
    setMessage('')

    const idVal = Number(form.id)
    if (!idVal || !form.name.trim()) {
      setError('Please provide a valid ID and name.')
      return
    }

    const existing = users.find((u) => u.id === idVal)

    if (existing) {
      const updated = { ...existing, name: form.name.trim(), role: form.role as 'intern' | 'personnel' | 'admin', active: form.active }
      setUsers((cur) => cur.map((u) => (u.id === idVal ? updated : u)))
      localStorage.setItem('users', JSON.stringify(users.map((u) => (u.id === idVal ? updated : u))))

      const { error: upError } = await supabase
        .from('users')
        .update({ name: updated.name, role: updated.role, active: updated.active })
        .eq('id', idVal)

      if (upError) {
        console.warn('Supabase user update failed', upError)
        setMessage('Local update saved; Supabase update failed.')
      } else {
        setMessage('User updated successfully.')
      }
      return
    }

    const newUser: User = { id: idVal, name: form.name.trim(), role: form.role as any, active: form.active }
    setUsers((cur) => [...cur, newUser])
    localStorage.setItem('users', JSON.stringify([...users, newUser]))

    const { error: insError } = await supabase.from('users').insert([newUser])
    if (insError) {
      console.warn('Supabase user insert failed', insError)
      setMessage('New user saved locally; Supabase insert failed.')
    } else {
      setMessage('New user added successfully.')
    }

    setForm({ id: '', name: '', role: 'intern', active: true })
  }

  const deleteUser = async (userId: number) => {
    setError('')
    setMessage('')

    if (!window.confirm('Delete user ' + userId + '? This cannot be undone.')) return

    setUsers((cur) => cur.filter((u) => u.id !== userId))
    localStorage.setItem('users', JSON.stringify(users.filter((u) => u.id !== userId)))

    const { error: delError } = await supabase.from('users').delete().eq('id', userId)
    if (delError) {
      console.warn('Supabase user delete failed', delError)
      setMessage('Local delete done, Supabase delete failed.')
    } else {
      setMessage('User deleted successfully.')
    }
  }

  const updateAttendance = async (recordId: string, field: 'timeIn' | 'timeOut' | 'date', value: string) => {
    const updated = attendance.map((item) =>
      item.id === recordId
        ? {
            ...item,
            [field]: value,
          }
        : item,
    )

    setAttendance(updated)
    localStorage.setItem('attendance', JSON.stringify(updated))

    const { error: updError } = await supabase.from('attendance').update({ [field]: value }).eq('id', recordId)
    if (updError) {
      console.warn('Supabase attendance update failed', updError)
      setMessage('Attendance update saved locally, Supabase update failed.')
    } else {
      setMessage('Attendance updated successfully.')
    }
  }

  const deleteAttendance = async (recordId: string) => {
    if (!window.confirm('Delete attendance record?')) return

    setAttendance((cur) => cur.filter((a) => a.id !== recordId))
    localStorage.setItem('attendance', JSON.stringify(attendance.filter((a) => a.id !== recordId)))

    const { error: delError } = await supabase.from('attendance').delete().eq('id', recordId)
    if (delError) {
      console.warn('Supabase attendance delete failed', delError)
      setMessage('Local delete done, Supabase delete failed.')
    } else {
      setMessage('Attendance record deleted successfully.')
    }
  }

  const startPage = () => {
    navigate('/')
  }

  return (
    <>
      <div className="Label_Title">
        <p>Admin Panel - User Management</p>
      </div>
      <div className="Login_Container" style={{ alignItems: 'flex-start', minHeight: 'auto' }}>
        <div className="Login_Box" style={{ maxWidth: 1000 }}>
          <button className="ButtonTable" onClick={startPage} style={{ marginBottom: 10 }}>
            Back to Login
          </button>

          <div style={{ marginBottom: 14 }}>
            <strong>User Management</strong>
          </div>

          {error && <div style={{ color: 'red' }}>{error}</div>}
          {message && <div style={{ color: 'green' }}>{message}</div>}

          <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
            <input
              type="number"
              placeholder="ID"
              value={form.id}
              onChange={(e) => setForm((p) => ({ ...p, id: e.target.value }))}
              style={{ width: 100 }}
            />
            <input
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              style={{ width: 240 }}
            />
            <select value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}>
              <option value="intern">intern</option>
              <option value="personnel">personnel</option>
              <option value="admin">admin</option>
            </select>
            <label>
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
              />
              Active
            </label>
            <button className="Buttonlog" onClick={addOrUpdateUser} style={{ minWidth: 150 }}>
              Add/Update User
            </button>
          </div>

          <div style={{ marginBottom: 20 }}>
            <h3 style={{ margin: 0 }}>Users</h3>
            <table className="DTR_Table" style={{ width: '100%', marginTop: 8 }}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Active</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>{user.id}</td>
                    <td>{user.name}</td>
                    <td>{user.role}</td>
                    <td>{user.active ? 'Yes' : 'No'}</td>
                    <td>
                      <button
                        className="ButtonTable"
                        onClick={() => setForm({ id: user.id.toString(), name: user.name, role: user.role, active: user.active })}
                        style={{ marginRight: 6 }}
                      >
                        Edit
                      </button>
                      <button className="ButtonTable2" onClick={() => deleteUser(user.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginBottom: 20 }}>
            <h3 style={{ margin: 0 }}>DTR Records</h3>
            <div style={{ marginTop: 8, marginBottom: 8 }}>
              <label>
                Filter by user ID:
                <input
                  type="number"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value ? Number(e.target.value) : '')}
                  style={{ marginLeft: 8, width: 120 }}
                />
              </label>
            </div>
            <table className="DTR_Table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>User ID</th>
                  <th>Name</th>
                  <th>Date</th>
                  <th>Time In</th>
                  <th>Time Out</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttendance.map((record) => (
                  <tr key={record.id}>
                    <td>{record.id}</td>
                    <td>{record.userId}</td>
                    <td>{record.name}</td>
                    <td>
                      <input
                        style={{ width: 100 }}
                        type="date"
                        value={record.date}
                        onChange={(e) => updateAttendance(record.id, 'date', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        style={{ width: 100 }}
                        type="time"
                        value={record.timeIn}
                        onChange={(e) => updateAttendance(record.id, 'timeIn', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        style={{ width: 100 }}
                        type="time"
                        value={record.timeOut || ''}
                        onChange={(e) => updateAttendance(record.id, 'timeOut', e.target.value)}
                      />
                    </td>
                    <td>
                      <button className="ButtonTable2" onClick={() => deleteAttendance(record.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  )
}
