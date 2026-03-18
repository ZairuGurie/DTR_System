import './DTR_personnel.css'
import '../App.css'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'

type AttendanceEntry = {
  id: string
  userId: number
  name: string
  role: 'intern' | 'personnel'
  date: string
  timeIn: string
  timeOut?: string
}

const normalizeAttendanceRow = (row: any): AttendanceEntry => ({
  id: row.id,
  userId: row.userId || row.userid,
  name: row.name,
  role: row.role,
  date: row.date,
  timeIn: row.timeIn || row.timein,
  timeOut: row.timeOut || row.timeout,
})

export default function Dtr_recordsP() {
  const navigate = useNavigate()
  const [records, setRecords] = useState<AttendanceEntry[]>([])
  const [searchId, setSearchId] = useState('')

  const filteredRecords = searchId
    ? records.filter((record) => record.userId.toString().includes(searchId.trim()))
    : records

  useEffect(() => {
    let mounted = true

    const getLocalAttendance = (): AttendanceEntry[] => {
      const raw = localStorage.getItem('attendanceRecords')
      if (!raw) return []
      try {
        return (JSON.parse(raw) as any[])
          .map(normalizeAttendanceRow)
          .filter((r) => r.role === 'personnel')
      } catch {
        localStorage.removeItem('attendanceRecords')
        return []
      }
    }

    const loadData = async () => {
      const currentUser = localStorage.getItem('currentUser')
      if (!currentUser) {
        navigate('/')
        return
      }

      let parsedUser: { role?: string } = {}
      try {
        parsedUser = JSON.parse(currentUser) as { role?: string }
      } catch {
        navigate('/')
        return
      }

      if (parsedUser.role !== 'personnel') {
        navigate('/')
        return
      }

      const { data, error } = await supabase
        .from('attendance')
        .select('*')
        .order('date', { ascending: false })

      if (error) {
        console.warn('Supabase query error, using localStorage fallback', error)
        const local = getLocalAttendance()
        if (mounted) setRecords(local)
        return
      }

      const all = (data || []).map(normalizeAttendanceRow).filter((r) => r.role === 'personnel')
      if (mounted) setRecords(all)

      if (all.length === 0) {
        const local = getLocalAttendance()
        if (mounted) setRecords(local)
      }
    }

    const refreshOnStorage = (event: StorageEvent) => {
      if (event.key === 'attendanceUpdated') {
        loadData()
      }
    }

    window.addEventListener('storage', refreshOnStorage)
    loadData()

    return () => {
      mounted = false
      window.removeEventListener('storage', refreshOnStorage)
    }
  }, [navigate])

  const getDayOfWeek = (dateISO: string) => {
    const d = new Date(dateISO)
    return d.toLocaleDateString('en-US', { weekday: 'long' })
  }

  return (
    <>
      <div className="DTR_Container">
        <h2 className="Title-Intern">DTR Records - Personnel</h2>
      </div>
      <div style={{ margin: '12px 0' }}>
        <label className="Search1">Search User ID:</label>
        <input
          type="text"
          value={searchId}
          onChange={(e) => setSearchId(e.target.value.replace(/[^0-9]/g, ''))}
          placeholder="Type ID to filter"
          style={{ padding: '6px 8px', width: 180 }}
        />
      </div>
      <div className="Table_Container">
        <table className="DTR_Table">
          <thead>
            <tr>
              <th>User ID</th>
              <th>Name</th>
              <th>Date</th>
              <th>Day</th>
              <th>Time In</th>
              <th>Time Out</th>
            </tr>
          </thead>
          <tbody>
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center' }}>
                  No personnel attendance data found.
                </td>
              </tr>
            ) : (
              filteredRecords.map((record) => (
                <tr key={record.id}>
                  <td>{record.userId}</td>
                  <td>{record.name}</td>
                  <td>{record.date}</td>
                  <td>{getDayOfWeek(record.date)}</td>
                  <td>{record.timeIn}</td>
                  <td>{record.timeOut ?? 'Not yet'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
