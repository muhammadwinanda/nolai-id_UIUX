import { createBrowserRouter, Navigate } from 'react-router'
import { AdminLayout } from '@/layouts/AdminLayout'
import { AppLayout } from '@/layouts/AppLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import AdminOrganizers from '@/pages/admin/Organizers'
import AdminEvents from '@/pages/admin/Events'
import AdminAccess from '@/pages/admin/Access'
import AdminAds from '@/pages/admin/Ads'
import Ads from '@/pages/app/Ads'
import FormBuilder from '@/pages/app/FormBuilder'
import PageBuilder from '@/pages/app/PageBuilder'
import Balance from '@/pages/app/Balance'
import Checkin from '@/pages/app/Checkin'
import Documents from '@/pages/app/Documents'
import { ManageEvent, NewEvent } from '@/pages/app/EventEditor'
import Events from '@/pages/app/Events'
import Participants from '@/pages/app/Participants'
import Settings from '@/pages/app/Settings'
import Team from '@/pages/app/Team'
import Dashboard from '@/pages/Dashboard'
import DesignSystem from '@/pages/DesignSystem'
import EventDetail from '@/pages/EventDetail'
import EventList from '@/pages/EventList'
import Landing from '@/pages/Landing'
import Login from '@/pages/Login'
import NotFound from '@/pages/NotFound'
import Order, { OrderLookup } from '@/pages/Order'
import Ticket from '@/pages/Ticket'

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <Landing /> },
      { path: '/event', element: <EventList /> },
      { path: '/event/:slug', element: <EventDetail /> },
      { path: '/pesanan', element: <OrderLookup /> },
      { path: '/pesanan/:code', element: <Order /> },
      // Tujuan kembali dari halaman pembayaran backend ({FRONTEND_URL}/orders/:code?email=)
      { path: '/orders/:code', element: <Order /> },
      { path: '/tiket/:code', element: <Ticket /> },
      { path: '/design-system', element: <DesignSystem /> },
    ],
  },
  { path: '/masuk', element: <Login /> },
  { path: '/daftar', element: <Login mode="register" /> },
  {
    path: '/app',
    element: <AppLayout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'event', element: <Events /> },
      { path: 'event/baru', element: <NewEvent /> },
      { path: 'event/:eventId', element: <ManageEvent /> },
      { path: 'halaman', element: <PageBuilder /> },
      { path: 'formulir', element: <FormBuilder /> },
      { path: 'iklan', element: <Ads /> },
      { path: 'peserta', element: <Participants /> },
      { path: 'saldo', element: <Balance /> },
      // Alamat lama menu "Pembayaran"
      { path: 'pembayaran', element: <Navigate to="/app/saldo" replace /> },
      { path: 'check-in', element: <Checkin /> },
      { path: 'dokumen', element: <Documents /> },
      { path: 'tim', element: <Team /> },
      { path: 'pengaturan', element: <Settings /> },
    ],
  },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminOrganizers /> },
      { path: 'event', element: <AdminEvents /> },
      { path: 'hak-akses', element: <AdminAccess /> },
      { path: 'iklan', element: <AdminAds /> },
    ],
  },
  { path: '*', element: <NotFound /> },
])
