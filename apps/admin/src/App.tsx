import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AdminLayout } from '@/components/layout'
import { PageSpinner } from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { AnalyticsPage } from '@/pages/analytics'
import { CategoriesPage } from '@/pages/categories'
import { ContentPageAdmin } from '@/pages/content'
import { CustomerDetailPage, CustomersPage } from '@/pages/customers'
import { DashboardPage } from '@/pages/dashboard'
import { DeliveryZonesPage } from '@/pages/delivery'
import { EnquiriesPage } from '@/pages/enquiries'
import { InventoryPage } from '@/pages/inventory'
import { LoginPage } from '@/pages/login'
import { OrderDetailPage, OrdersPage } from '@/pages/orders'
import { ProductFormPage, ProductsPage } from '@/pages/products'
import { PromotionsPage } from '@/pages/promotions'
import { ReviewsPage } from '@/pages/reviews'
import { SettingsPage } from '@/pages/settings'

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { owner, initialising } = useAuth()

  if (initialising) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-warm-ivory">
        <PageSpinner label="Checking your session" />
      </div>
    )
  }

  if (owner === null) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductFormPage />} />
          <Route path="products/:id/edit" element={<ProductFormPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerDetailPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="promotions" element={<PromotionsPage />} />
          <Route path="content" element={<ContentPageAdmin />} />
          <Route path="delivery-zones" element={<DeliveryZonesPage />} />
          <Route path="enquiries" element={<EnquiriesPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
