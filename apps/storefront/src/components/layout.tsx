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
  return `text-sm transition-colors duration-150 ease-out-soft ${
    isActive
      ? 'font-medium text-botanical-olive'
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
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-deep-forest focus:px-4 focus:py-2 focus:text-sm focus:text-warm-ivory"
      >
        Skip to content
      </a>

      {announcement !== null ? (
        <div className="bg-deep-forest px-4 py-2 text-center text-xs leading-relaxed text-warm-ivory/90">
          <span>{announcement.message}</span>
          {announcement.linkUrl !== null && announcement.linkLabel !== null ? (
            <a
              href={announcement.linkUrl}
              className="ml-2 underline underline-offset-2 transition-colors duration-150 ease-out-soft hover:text-white"
            >
              {announcement.linkLabel}
            </a>
          ) : null}
        </div>
      ) : null}

      <header className="sticky top-0 z-40 border-b border-soft-border bg-warm-ivory">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <Link to="/" className="flex flex-col leading-none">
            <span className="font-display text-2xl leading-none text-deep-forest">
              {settings?.storeName ?? 'Swarika'}
            </span>
            <span className="mt-1 text-xs leading-none text-muted-stone">Cold-pressed oils</span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <Link
              to={user === null ? '/login' : '/account'}
              className="icon-control"
              aria-label={user === null ? 'Sign in' : 'Your account'}
            >
              <FiUser aria-hidden className="h-[18px] w-[18px]" />
            </Link>
            <Link to="/cart" className="icon-control relative" aria-label={`Cart, ${count} items`}>
              <FiShoppingBag aria-hidden className="h-[18px] w-[18px]" />
              {count > 0 ? (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-botanical-olive px-1 text-xs font-medium leading-none tabular-nums text-warm-ivory">
                  {count > 99 ? '99+' : count}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              className="icon-control md:hidden"
              onClick={() => {
                setOpen((value) => !value)
              }}
              aria-expanded={open}
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              {open ? (
                <FiX aria-hidden className="h-[18px] w-[18px]" />
              ) : (
                <FiMenu aria-hidden className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>
        </div>

        {open ? (
          <nav
            className="animate-menu border-t border-soft-border bg-warm-ivory px-4 py-3 md:hidden"
            aria-label="Mobile navigation"
          >
            <ul className="flex flex-col gap-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `block rounded-control px-3 py-2 text-sm transition-colors duration-150 ease-out-soft ${
                        isActive
                          ? 'bg-botanical-olive/10 font-medium text-botanical-olive'
                          : 'text-charcoal-ink hover:bg-botanical-olive/5'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink
                  to={user === null ? '/login' : '/account'}
                  className="block rounded-control px-3 py-2 text-sm text-charcoal-ink transition-colors duration-150 ease-out-soft hover:bg-botanical-olive/5"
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

const FOOTER_LINK =
  'text-warm-ivory/75 transition-colors duration-150 ease-out-soft hover:text-warm-ivory'

export function Footer() {
  const { settings } = useSettings()
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-deep-forest bg-deep-forest text-warm-ivory">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-14 md:grid-cols-2 lg:grid-cols-[1.25fr_0.75fr_0.85fr_1.15fr]">
        <div>
          <p className="font-display text-2xl leading-none text-warm-ivory">
            {settings?.storeName ?? 'Swarika'}
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-warm-ivory/75">
            {settings?.tagline ?? 'Pure cold-pressed oils, bottled in small batches in Nepal.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            {Object.entries(settings?.socials ?? {}).map(([network, url]) =>
              typeof url === 'string' && url.length > 0 ? (
                <a
                  key={network}
                  href={url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="capitalize underline decoration-warm-ivory/30 underline-offset-4 transition-colors duration-150 ease-out-soft hover:text-warm-ivory hover:decoration-warm-ivory"
                >
                  {network}
                </a>
              ) : null,
            )}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-medium text-warm-ivory">Shop</h2>
          <ul className="mt-4 flex flex-col gap-3 text-sm">
            <li>
              <Link to="/shop" className={FOOTER_LINK}>
                All oils
              </Link>
            </li>
            <li>
              <Link to="/bulk-orders" className={FOOTER_LINK}>
                Bulk orders
              </Link>
            </li>
            <li>
              <Link to="/track" className={FOOTER_LINK}>
                Track an order
              </Link>
            </li>
            <li>
              <Link to="/faq" className={FOOTER_LINK}>
                Questions
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-medium text-warm-ivory">Information</h2>
          <ul className="mt-4 flex flex-col gap-3 text-sm">
            <li>
              <Link to="/about" className={FOOTER_LINK}>
                Our story
              </Link>
            </li>
            <li>
              <Link to="/pages/shipping-policy" className={FOOTER_LINK}>
                Shipping
              </Link>
            </li>
            <li>
              <Link to="/pages/return-policy" className={FOOTER_LINK}>
                Returns
              </Link>
            </li>
            <li>
              <Link to="/pages/privacy-policy" className={FOOTER_LINK}>
                Privacy
              </Link>
            </li>
            <li>
              <Link to="/pages/terms" className={FOOTER_LINK}>
                Terms
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-medium text-warm-ivory">Contact</h2>
          <ul className="mt-4 flex flex-col gap-3 text-sm">
            {settings !== null ? (
              <>
                <li className="text-warm-ivory/80">{settings.addressLine}</li>
                <li>
                  <a href={`tel:${settings.phone}`} className={FOOTER_LINK}>
                    {settings.phone}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${settings.email}`} className={FOOTER_LINK}>
                    {settings.email}
                  </a>
                </li>
                <li className="text-warm-ivory/60">{settings.supportHours}</li>
              </>
            ) : (
              <li className="text-warm-ivory/70">Birgunj, Madhesh, Nepal</li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-warm-ivory/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-warm-ivory/65 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {year} {settings?.storeName ?? 'Swarika'}. All rights reserved.
          </p>
          <p>Cash on delivery across Nepal. Prices in NPR.</p>
        </div>
      </div>
    </footer>
  )
}
