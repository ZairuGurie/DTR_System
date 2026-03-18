import './App.css'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './supabaseClient'
import AdminPasswordInput from './components/AdminPasswordInput'

export type User = {
  id: number
  name: string
  role: 'intern' | 'personnel'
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

export default function Login() {
  const navigate = useNavigate()
  const [idInput, setIdInput] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [userList, setUserList] = useState<User[]>([])
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceEntry[]>([])
  const [pendingDtrRole, setPendingDtrRole] = useState<'intern' | 'personnel' | null>(null)


  const formatDate = (date: Date) => date.toLocaleDateString('en-CA')
  const formatTime = (date: Date) => date.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' })

  useEffect(() => {
    async function loadUsers() {
      const { data, error } = await supabase
        .from('users')
        .select('id,name,role,active')
        .eq('active', true)

      if (error) {
        console.error('Supabase users read error', error)
        return
      }
      setUserList(data || [])
    }

    async function loadAttendance() {
      const { data, error } = await supabase
        .from('attendance')
        .select('*')

      if (error) {
        console.error('Supabase attendance read error', error)
        return
      }
      setAttendanceRecords(data || [])
    }

    const storedUser = localStorage.getItem('currentUser')
    if (storedUser) {
      try {
        setSelectedUser(JSON.parse(storedUser))
      } catch {
        localStorage.removeItem('currentUser')
      }
    }

    loadUsers()
    loadAttendance()
  }, [])

  const matchingUsers = idInput
    ? userList.filter((user) => user.id.toString().startsWith(idInput))
    : []

  const handleSelectSuggestion = (user: User) => {
    setIdInput(user.id.toString())
    setSelectedUser(user)
    setErrorMessage('')
  }

  const loadLocalAttendance = (): AttendanceEntry[] => {
    const raw = localStorage.getItem('attendanceRecords')
    if (!raw) return []
    try {
      return JSON.parse(raw) as AttendanceEntry[]
    } catch {
      localStorage.removeItem('attendanceRecords')
      return []
    }
  }

  const saveLocalAttendance = (newRecords: AttendanceEntry[]) => {
    setAttendanceRecords(newRecords)
    localStorage.setItem('attendanceRecords', JSON.stringify(newRecords))
  }

  const refreshAttendance = async () => {
    const { data, error } = await supabase.from('attendance').select('*')
    if (!error && data) {
      setAttendanceRecords(data)
      localStorage.setItem('attendanceRecords', JSON.stringify(data))
      return
    }
    setAttendanceRecords(loadLocalAttendance())
  }

  const getTodayRecord = (userId: number) => {
    const todayDate = formatDate(new Date())
    return attendanceRecords.find((r) => r.userId === userId && r.date === todayDate)
  }

  const handleTimeAction = async () => {
    const user = selectedUser
      ? selectedUser
      : userList.find((u) => u.id === Number(idInput) && u.active)

    if (!user) {
      setErrorMessage('Please enter a valid, registered and active ID before timing in/out.')
      setActionMessage('')
      return
    }

    const now = new Date()
    const dateString = formatDate(now)
    const timeString = formatTime(now)

    const todayResult = await supabase
      .from('attendance')
      .select('*')
      .eq('userId', user.id)
      .eq('date', dateString)
      .maybeSingle()

    const todayData = todayResult.data as AttendanceEntry | null
    const selectError = todayResult.error
    let todayRecord = todayData ?? null

    if (selectError) {
      console.warn('Supabase query failure, falling back to localStorage:', selectError)
      const localAttendance = localStorage.getItem('attendanceRecords')
      if (localAttendance) {
        const parsedRecords = JSON.parse(localAttendance) as AttendanceEntry[]
        todayRecord = parsedRecords.find((r) => r.userId === user.id && r.date === dateString) || null
      }
    }

    if (!todayRecord) {
      const newRecord: AttendanceEntry = {
        id: `${Date.now()}-${user.id}`,
        userId: user.id,
        name: user.name,
        role: user.role,
        date: dateString,
        timeIn: timeString,
      }

      const insertResult = await supabase
        .from('attendance')
        .insert([newRecord])
        .select('*')

      const insertData = insertResult.data as AttendanceEntry[] | null
      const insertError = insertResult.error

      if (insertError) {
        console.warn('Supabase insert failed, applying local fallback', insertError)
        saveLocalAttendance([...loadLocalAttendance(), newRecord])
      } else if (insertData && insertData.length > 0) {
        saveLocalAttendance([...loadLocalAttendance(), insertData[0]])
      } else {
        saveLocalAttendance([...loadLocalAttendance(), newRecord])
      }

      setActionMessage(`Time In successful at ${timeString} on ${dateString}`)
      setErrorMessage('')
      setSelectedUser(user)
      localStorage.setItem('currentUser', JSON.stringify(user))
      localStorage.setItem('attendanceUpdated', `${Date.now()}`)
      await refreshAttendance()
      if (user.role === 'intern') {
        navigate('/Dtr_records')
      } else {
        navigate('/Dtr_recordsP')
      }
      return
    }

    if (!todayRecord.timeOut) {
      const updatedRecord = { ...todayRecord, timeOut: timeString }

      const updateResult = await supabase
        .from('attendance')
        .update({ timeOut: timeString })
        .eq('id', todayRecord.id)
        .select('*')

      const updateData = updateResult.data as AttendanceEntry[] | null
      const updateError = updateResult.error

      if (updateError) {
        console.warn('Supabase update failed, applying local fallback', updateError)
        const localRecords = loadLocalAttendance()
        const updatedRecords = localRecords.map((record) =>
          record.userId === user.id && record.date === dateString
            ? updatedRecord
            : record,
        )
        saveLocalAttendance(updatedRecords)
      } else if (updateData && updateData.length > 0) {
        const localRecords = loadLocalAttendance()
        const updatedRecords = localRecords.map((record) =>
          record.userId === user.id && record.date === dateString
            ? updateData[0]
            : record,
        )
        saveLocalAttendance(updatedRecords)
      } else {
        const localRecords = loadLocalAttendance()
        const updatedRecords = localRecords.map((record) =>
          record.userId === user.id && record.date === dateString
            ? updatedRecord
            : record,
        )
        saveLocalAttendance(updatedRecords)
      }

      setActionMessage(`Time Out successful at ${timeString} on ${dateString}`)
      setErrorMessage('')
      localStorage.setItem('attendanceUpdated', `${Date.now()}`)
      await refreshAttendance()
      if (user.role === 'intern') {
        navigate('/Dtr_records')
      } else {
        navigate('/Dtr_recordsP')
      }
      return
    }

    setErrorMessage('You have already timed out today. Come back tomorrow or contact admin.')
    setActionMessage('')
  }

  const handleRoleNavigate = (targetRole: 'intern' | 'personnel') => {
    setErrorMessage('')
    setPendingDtrRole(targetRole)
  }

  const handleAdminRoleSuccess = () => {
    if (!pendingDtrRole) return

    const adminUser = {
      id: 0,
      name: 'Admin',
      role: pendingDtrRole,
      active: true,
    }

    setSelectedUser(adminUser)
    localStorage.setItem('currentUser', JSON.stringify(adminUser))
    setPendingDtrRole(null)
    setErrorMessage('')

    if (pendingDtrRole === 'personnel') {
      navigate('/Dtr_recordsP')
    } else {
      navigate('/Dtr_records')
    }
  }

  return (
    <>
      <div className="Label_Title">
        <p>DTR System</p>
      </div>
      <div className="Login_Container">
        <div className="Login_Box">
          <button className="ButtonTable" onClick={() => handleRoleNavigate('intern')}>
            DTR Intern
          </button>
          <button className="ButtonTable2" onClick={() => handleRoleNavigate('personnel')}>
            DTR Personnel
          </button>
          <button
            className="ButtonTable"
            onClick={() => {
                navigate('/admin')
            }}
            style={{ backgroundColor: '#34495e' }}
          >
            Admin Panel
          </button>

          {pendingDtrRole && (
            <AdminPasswordInput
              role={pendingDtrRole}
              onSuccess={handleAdminRoleSuccess}
              onCancel={() => setPendingDtrRole(null)}
            />
          )}

          <div className="Login_Header">
            <p>Login</p>
          </div>
          <div className="Login_Form">
            <input
              type="text"
              className="inputID"
              placeholder="Enter your ID"
              value={idInput}
              onChange={(e) => {
                const raw = e.target.value
                if (/^[0-9]*$/.test(raw)) {
                  setIdInput(raw)
                  setErrorMessage('')
                }
              }}
            />
            <br />
            {matchingUsers.length > 0 && (
              <div className="suggestions" style={{ marginTop: 8, border: '1px solid #aaa', borderRadius: 4, maxHeight: 120, overflowY: 'auto' }}>
                {matchingUsers.map((user) => (
                  <div
                    key={user.id}
                    style={{ padding: 8, cursor: 'pointer' }}
                    onClick={() => handleSelectSuggestion(user)}
                  >
                    {user.id} - {user.name} ({user.role})
                  </div>
                ))}
              </div>
            )}
            <div style={{ color: 'red', minHeight: 18, marginTop: 8 }}>{errorMessage}</div>
            {selectedUser && (
              <div style={{ color: 'green', marginTop: 8 }}>
                Logged in as: {selectedUser.name} ({selectedUser.role})
              </div>
            )}
            <div style={{ color: 'blue', minHeight: 18, marginTop: 8 }}>{actionMessage}</div>
            <div className="ButtonA" style={{ marginTop: 12 }}>
              <button className="Buttonlog" onClick={handleTimeAction}>
                {selectedUser && getTodayRecord(selectedUser.id)?.timeOut ? 'Already Logged Out' : 'Time In / Time Out'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
