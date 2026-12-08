import { Suspense, lazy } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'
import { ServiceModalProvider } from './context/ServiceModalContext'
import { LegalModalProvider } from './context/LegalModalContext'
import ProtectedRoute from './components/common/ProtectedRoute'
import ErrorBoundary from './components/common/ErrorBoundary'

// Public & Auth Core Pages
import HomePage from './pages/public/HomePage'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import OtpVerificationPage from './pages/auth/OtpVerificationPage'

// Lazy-loaded Public Secondary Pages
const ServicesPage = lazy(() => import('./pages/public/ServicesPage'))
const PricingPage = lazy(() => import('./pages/public/PricingPage'))
const ContactPage = lazy(() => import('./pages/public/ContactPage'))
const PrivacyPolicyPage = lazy(() => import('./pages/public/PrivacyPolicyPage'))
const TermsAndConditionsPage = lazy(() => import('./pages/public/TermsAndConditionsPage'))
const HelpCenterPage = lazy(() => import('./pages/public/HelpCenterPage'))
const WhyMeynaaPage = lazy(() => import('./pages/public/WhyMeynaaPage'))
const LandedCostCalculatorPage = lazy(() => import('./pages/public/LandedCostCalculatorPage'))
const NotFoundPage = lazy(() => import('./pages/public/NotFoundPage'))

// Lazy-loaded Service Provider Dashboard Pages
const Dashboard = lazy(() => import('./pages/dashboard/provider/Dashboard'))
const ShipmentsPage = lazy(() => import('./pages/dashboard/provider/ShipmentsPage'))
const RFQPage = lazy(() => import('./pages/dashboard/provider/RFQPage'))
const PaymentsPage = lazy(() => import('./pages/dashboard/provider/PaymentsPage'))
const DocumentsPage = lazy(() => import('./pages/dashboard/provider/DocumentsPage'))
const ReviewsPage = lazy(() => import('./pages/dashboard/provider/ReviewsPage'))
const SettingsPage = lazy(() => import('./pages/dashboard/provider/SettingsPage'))

// Lazy-loaded Importer Dashboard Pages
const ImporterDashboard = lazy(() => import('./pages/dashboard/importer/ImporterDashboard'))
const ImporterShipmentsPage = lazy(() => import('./pages/dashboard/importer/ImporterShipmentsPage'))
const ImporterRFQPage = lazy(() => import('./pages/dashboard/importer/ImporterRFQPage'))
const ImporterDocumentsPage = lazy(() => import('./pages/dashboard/importer/ImporterDocumentsPage'))
const ImporterPaymentsPage = lazy(() => import('./pages/dashboard/importer/ImporterPaymentsPage'))
const ImporterSettingsPage = lazy(() => import('./pages/dashboard/importer/ImporterSettingsPage'))

// Lazy-loaded Super Admin Dashboard Pages
const AdminDashboard = lazy(() => import('./pages/dashboard/admin/AdminDashboard'))
const AdminUsersPage = lazy(() => import('./pages/dashboard/admin/AdminUsersPage'))
const AdminFleetPage = lazy(() => import('./pages/dashboard/admin/AdminFleetPage'))
const AdminShipmentsPage = lazy(() => import('./pages/dashboard/admin/AdminShipmentsPage'))
const AdminFinancePage = lazy(() => import('./pages/dashboard/admin/AdminFinancePage'))
const AdminSupportPage = lazy(() => import('./pages/dashboard/admin/AdminSupportPage'))
const AdminSettingsPage = lazy(() => import('./pages/dashboard/admin/AdminSettingsPage'))

function PageFallback() {
  return (
    <div className="min-h-screen bg-[#F4F6FA] flex items-center justify-center font-almarai" dir="rtl">
      <div className="flex flex-col items-center gap-3 text-[#011222]">
        <div className="w-9 h-9 rounded-full border-4 border-[#FB8731] border-t-transparent animate-spin" />
        <p className="text-xs font-bold text-[#64748B]">جاري تحميل الصفحة...</p>
      </div>
    </div>
  )
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <NotificationProvider>
          <ServiceModalProvider>
            <LegalModalProvider>
              <div className="font-almarai" dir="rtl">
                <ErrorBoundary>
                  <Suspense fallback={<PageFallback />}>
                  <Routes>
                    {/* Public Pages */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/services" element={<ServicesPage />} />
                    <Route path="/pricing" element={<PricingPage />} />
                    <Route path="/calculator" element={<LandedCostCalculatorPage />} />
                    <Route path="/landed-cost" element={<LandedCostCalculatorPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/why-meynaa" element={<WhyMeynaaPage />} />
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsAndConditionsPage />} />
                    <Route path="/help" element={<HelpCenterPage />} />

                    {/* Auth Pages */}
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/verify-otp" element={<OtpVerificationPage />} />
                    <Route path="/verify" element={<OtpVerificationPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                    {/* Service Provider Dashboard Pages */}
                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['PROVIDER', 'SUPER_ADMIN']}>
                          <Dashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/dashboard/shipments"
                      element={
                        <ProtectedRoute allowedRoles={['PROVIDER', 'SUPER_ADMIN']}>
                          <ShipmentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/dashboard/rfq"
                      element={
                        <ProtectedRoute allowedRoles={['PROVIDER', 'SUPER_ADMIN']}>
                          <RFQPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/dashboard/payments"
                      element={
                        <ProtectedRoute allowedRoles={['PROVIDER', 'SUPER_ADMIN']}>
                          <PaymentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/dashboard/documents"
                      element={
                        <ProtectedRoute allowedRoles={['PROVIDER', 'SUPER_ADMIN']}>
                          <DocumentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/dashboard/reviews"
                      element={
                        <ProtectedRoute allowedRoles={['PROVIDER', 'SUPER_ADMIN']}>
                          <ReviewsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/dashboard/settings"
                      element={
                        <ProtectedRoute allowedRoles={['PROVIDER', 'SUPER_ADMIN']}>
                          <SettingsPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Importer Dashboard Pages */}
                    <Route
                      path="/importer"
                      element={
                        <ProtectedRoute allowedRoles={['IMPORTER', 'SUPER_ADMIN']}>
                          <ImporterDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/importer/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['IMPORTER', 'SUPER_ADMIN']}>
                          <ImporterDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/importer/shipments"
                      element={
                        <ProtectedRoute allowedRoles={['IMPORTER', 'SUPER_ADMIN']}>
                          <ImporterShipmentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/importer/rfq"
                      element={
                        <ProtectedRoute allowedRoles={['IMPORTER', 'SUPER_ADMIN']}>
                          <ImporterRFQPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/importer/documents"
                      element={
                        <ProtectedRoute allowedRoles={['IMPORTER', 'SUPER_ADMIN']}>
                          <ImporterDocumentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/importer/payments"
                      element={
                        <ProtectedRoute allowedRoles={['IMPORTER', 'SUPER_ADMIN']}>
                          <ImporterPaymentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/importer/settings"
                      element={
                        <ProtectedRoute allowedRoles={['IMPORTER', 'SUPER_ADMIN']}>
                          <ImporterSettingsPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Super Admin Dashboard Pages */}
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/dashboard"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/users"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminUsersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/fleet"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminFleetPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/shipments"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminShipmentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/trucks"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminShipmentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/finance"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminFinancePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/financial"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminFinancePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/support"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminSupportPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/settings"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/settings/privacy"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/settings/faqs"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin/settings/terms"
                      element={
                        <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']}>
                          <AdminSettingsPage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Fallback */}
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
                </ErrorBoundary>
              </div>
            </LegalModalProvider>
          </ServiceModalProvider>
        </NotificationProvider>
      </AuthProvider>
    </Router>
  )
}

export default App
