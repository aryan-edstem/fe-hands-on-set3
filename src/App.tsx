import { Route, Routes } from 'react-router-dom'
import { FindATimePage } from './features/find-a-time/FindATimePage.tsx'
import { RoomBookingPage } from './features/room-booking/RoomBookingPage.tsx'
import { Layout } from './components/Layout.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="rooms" element={<RoomBookingPage />} />
        <Route path="find-a-time" element={<FindATimePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
