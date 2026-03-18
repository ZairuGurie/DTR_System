import './App.css'
import { Route, Routes, Navigate } from 'react-router-dom'
import Login from './Login'
import Dtr_records from './Intern/Dtr_records'
import Dtr_recordsP from './Dtr_records_Personnel/DTR_recordsP'
import Admin from './Admin/Admin'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/Dtr_records" element={<Dtr_records />} />
      <Route path="/DTR_records" element={<Dtr_records />} />
      <Route path="/Dtr_recordsP" element={<Dtr_recordsP />} />
      <Route path="/DTR_recordsP" element={<Dtr_recordsP />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
