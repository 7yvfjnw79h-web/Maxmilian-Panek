import { Routes, Route, Navigate } from 'react-router-dom';
import PublicLayout from './components/PublicLayout.jsx';
import AppLayout from './components/AppLayout.jsx';
import { RequireAuth, GuestOnly } from './components/RouteGuards.jsx';
import Landing from './pages/public/Landing.jsx';
import { Login, Signup, ForgotPassword, ResetPassword } from './pages/public/AuthPages.jsx';
import { Pricing, About, Contact, Privacy, Terms, NotFound, DevOutbox } from './pages/public/Static.jsx';
import SitterPage from './pages/public/SitterPage.jsx';
import Onboarding from './pages/app/Onboarding.jsx';
import Dashboard from './pages/app/Dashboard.jsx';
import Pets from './pages/app/Pets.jsx';
import PetProfile from './pages/app/PetProfile.jsx';
import PetEdit from './pages/app/PetEdit.jsx';
import Reminders from './pages/app/Reminders.jsx';
import Documents from './pages/app/Documents.jsx';
import Sharing from './pages/app/Sharing.jsx';
import Billing from './pages/app/Billing.jsx';
import Settings from './pages/app/Settings.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="terms" element={<Terms />} />
        {import.meta.env.DEV && <Route path="dev/outbox" element={<DevOutbox />} />}
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="signup" element={<GuestOnly><Signup /></GuestOnly>} />
      <Route path="forgot-password" element={<ForgotPassword />} />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route path="sitter/:token" element={<SitterPage />} />

      <Route path="onboarding" element={<RequireAuth allowNotOnboarded><Onboarding /></RequireAuth>} />

      <Route path="app" element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="pets" element={<Pets />} />
        <Route path="pets/new" element={<PetEdit />} />
        <Route path="pets/:id" element={<PetProfile />} />
        <Route path="pets/:id/edit" element={<PetEdit />} />
        <Route path="reminders" element={<Reminders />} />
        <Route path="documents" element={<Documents />} />
        <Route path="sharing" element={<Sharing />} />
        <Route path="billing" element={<Billing />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
    </Routes>
  );
}
