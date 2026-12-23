import { useEffect } from 'react'
import { BrowserRouter, Link, Outlet, Route, Routes, useLocation } from 'react-router'
import { FiTool } from 'react-icons/fi'
import { Footer, Header } from '@/components/layout'
import { useSettings } from '@/context/SettingsContext'
import { AccountOrderPage, AccountPage } from '@/pages/account'
import { LoginPage, RegisterPage } from '@/pages/auth'
import { CartPage } from '@/pages/cart'
import { CheckoutPage } from '@/pages/checkout'
import {
  BulkOrdersPage,
  ContactPage,
  ContentPageView,
  FaqPage,
  NotFoundPage,
} from '@/pages/content'
import { HomePage } from '@/pages/home'
import { OrderConfirmationPage } from '@/pages/order-confirmation'
import { ProductPage } from '@/pages/product'
import { ShopPage } from '@/pages/shop'
import { TrackOrderPage } from '@/pages/track'

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])

  return null
}

function MaintenanceScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-warm-ivory px-6 text-center">
      <FiTool aria-hidden className="h-8 w-8 text-muted-stone" />
      <h1 className="mt-4 font-display text-3xl leading-tight text-deep-forest">
        We are restocking the shelves
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-stone">
        The store is briefly closed while we update the catalogue. Please check back shortly, or
        call us if you need an order urgently.
      </p>
    </div>
  )
}

function StoreLayout() {
  const { settings } = useSettings()

  if (settings?.maintenanceMode === true) {
    return <MaintenanceScreen />
  }

  return (
    <div className="flex min-h-screen flex-col bg-warm-ivory text-charcoal-ink">
      <Header />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

function AboutPage() {
  return <ContentPageView slug="about" />
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<StoreLayout />}>
          <Route index element={<HomePage />} />
          <Route path="shop" element={<ShopPage />} />
          <Route path="products/:slug" element={<ProductPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="order-confirmation" element={<OrderConfirmationPage />} />
          <Route path="track" element={<TrackOrderPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="account" element={<AccountPage />} />
          <Route path="account/orders/:orderNumber" element={<AccountOrderPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="pages/:slug" element={<ContentPageView />} />
          <Route path="faq" element={<FaqPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="bulk-orders" element={<BulkOrdersPage />} />
          <Route
            path="*"
            element={
              <div>
                <NotFoundPage />
                <p className="pb-12 text-center text-xs text-muted-stone">
                  Or{' '}
                  <Link
                    to="/shop"
                    className="font-medium text-botanical-olive underline underline-offset-2"
                  >
                    browse the collection
                  </Link>
                  .
                </p>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
