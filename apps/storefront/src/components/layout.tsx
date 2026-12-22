import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { FiMenu, FiShoppingBag, FiUser, FiX } from 'react-icons/fi'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useSettings } from '@/context/SettingsContext'

const NAV = [
  { to: '/shop', label: 'Shop' },
  { to: '/about', label: 'Our story' },
  { to: '/bulk-orders', label: 'Bulk orders' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
]

function navClass({ isActive }: { isActive: boolean }): string {
  return `text-sm transition ${
    isActive
      ? 'text-botanical-olive font-medium'
      : 'text-charcoal-ink/80 hover:text-botanical-olive'
  }`
}

export function Header() {
  const { settings, announcement } = useSettings()
  const { user } = useAuth()
  const { count } = useCart()
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-deep-forest focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {announcement !== null ? (
        <div className="bg-deep-forest px-4 py-2 text-center text-xs text-warm-ivory">
          <span>{announcement.message}</span>
          {announcement.linkUrl !== null && announcement.linkLabel !== null ? (
            <a href={announcement.linkUrl} className="ml-2 underline underline-offset-2">
              {announcement.linkLabel}
            </a>
          ) : null}
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-soft-border bg-warm-ivory/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex flex-col leading-none">
            <span className="font-display text-2xl text-botanical-olive">
              {settings?.storeName ?? 'Swarika'}
            </span>
            <span className="mt-1 text-[10px] uppercase tracking-[0.22em] text-muted-stone">
              Cold-pressed oils
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <Link
              to={user === null ? '/login' : '/account'}
              className="rounded-control p-2.5 text-charcoal-ink transition hover:bg-botanical-olive/5 hover:text-botanical-olive"
              aria-label={user === null ? 'Sign in' : 'Your account'}
            >
              <FiUser aria-hidden className="h-5 w-5" />
            </Link>
            <Link
              to="/cart"
              className="relative rounded-control p-2.5 text-charcoal-ink transition hover:bg-botanical-olive/5 hover:text-botanical-olive"
              aria-label={`Cart, ${count} items`}
            >
              <FiShoppingBag aria-hidden className="h-5 w-5" />
              {count > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-semibold text-white">
                  {count > 99 ? '99+' : count}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              className="rounded-control p-2.5 text-charcoal-ink md:hidden"
              onClick={() => {
                setOpen((value) => !value)
              }}
              aria-expanded={open}
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              {open ? (
                <FiX aria-hidden className="h-5 w-5" />
              ) : (
                <FiMenu aria-hidden className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {open ? (
          <nav
            className="border-t border-soft-border bg-warm-ivory px-4 py-3 md:hidden"
            aria-label="Mobile navigation"
          >
            <ul className="flex flex-col gap-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className="block rounded-control px-3 py-2.5 text-sm text-charcoal-ink hover:bg-botanical-olive/5"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink
                  to={user === null ? '/login' : '/account'}
                  className="block rounded-control px-3 py-2.5 text-sm text-charcoal-ink hover:bg-botanical-olive/5"
                >
                  {user === null ? 'Sign in' : 'My account'}
                </NavLink>
              </li>
            </ul>
          </nav>
        ) : null}
      </header>
    </>
  )
}

export function Footer() {
  const { settings } = useSettings()
  const year = new Date().getFullYear()

  return (
    <footer className="mt-16 border-t border-soft-border bg-deep-forest text-warm-ivory/85">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-2xl text-warm-ivory">
            {settings?.storeName ?? 'Swarika'}
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-warm-ivory/70">
            {settings?.tagline ?? 'Pure cold-pressed oils, bottled in small batches in Nepal.'}
          </p>
          <div className="mt-4 flex gap-3 text-xs">
            {Object.entries(settings?.socials ?? {}).map(([network, url]) =>
              typeof url === 'string' && url.length > 0 ? (
                <a
                  key={network}
                  href={url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="capitalize underline underline-offset-2 hover:text-white"
                >
                  {network}
                </a>
              ) : null,
            )}
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-soft-sage">Shop</h2>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            <li>
              <Link to="/shop" className="hover:text-white">
                All oils
              </Link>
            </li>
            <li>
              <Link to="/bulk-orders" className="hover:text-white">
                Bulk orders
              </Link>
            </li>
            <li>
              <Link to="/track" className="hover:text-white">
                Track an order
              </Link>
            </li>
            <li>
              <Link to="/faq" className="hover:text-white">
                Questions
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-soft-sage">
            Information
          </h2>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            <li>
              <Link to="/about" className="hover:text-white">
                Our story
              </Link>
            </li>
            <li>
              <Link to="/pages/shipping-policy" className="hover:text-white">
                Shipping
              </Link>
            </li>
            <li>
              <Link to="/pages/return-policy" className="hover:text-white">
                Returns
              </Link>
            </li>
            <li>
              <Link to="/pages/privacy-policy" className="hover:text-white">
                Privacy
              </Link>
            </li>
            <li>
              <Link to="/pages/terms" className="hover:text-white">
                Terms
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-soft-sage">
            Contact
          </h2>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {settings !== null ? (
              <>
                <li>{settings.addressLine}</li>
                <li>
                  <a href={`tel:${settings.phone}`} className="hover:text-white">
                    {settings.phone}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${settings.email}`} className="hover:text-white">
                    {settings.email}
                  </a>
                </li>
                <li className="text-warm-ivory/60">{settings.supportHours}</li>
              </>
            ) : (
              <li className="text-warm-ivory/60">Contact details load from the store.</li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-warm-ivory/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-warm-ivory/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {year} {settings?.storeName ?? 'Swarika'}. All rights reserved.
          </p>
          <p>Cash on delivery across Nepal. Prices in NPR.</p>
        </div>
      </div>
    </footer>
  )
}
