import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import {
  FiBarChart2,
  FiBookOpen,
  FiClipboard,
  FiGrid,
  FiLogOut,
  FiMail,
  FiMenu,
  FiMessageSquare,
  FiPackage,
  FiPercent,
  FiSettings,
  FiShoppingCart,
  FiStar,
  FiTag,
  FiTruck,
  FiUsers,
  FiX,
} from 'react-icons/fi'
import { useAuth } from '@/context/AuthContext'
import { formatBusinessDate } from '@/lib/format'

const NAV = [
  { to: '/', label: 'Dashboard', icon: FiGrid, end: true },
  { to: '/orders', label: 'Orders', icon: FiShoppingCart },
  { to: '/products', label: 'Products', icon: FiPackage },
  { to: '/categories', label: 'Categories', icon: FiTag },
  { to: '/inventory', label: 'Inventory', icon: FiClipboard },
  { to: '/customers', label: 'Customers', icon: FiUsers },
  { to: '/reviews', label: 'Reviews', icon: FiStar },
  { to: '/promotions', label: 'Promotions', icon: FiPercent },
  { to: '/content', label: 'Content', icon: FiBookOpen },
  { to: '/delivery-zones', label: 'Delivery zones', icon: FiTruck },
  { to: '/enquiries', label: 'Enquiries', icon: FiMessageSquare },
  { to: '/analytics', label: 'Analytics', icon: FiBarChart2 },
  { to: '/settings', label: 'Settings', icon: FiSettings },
]

function navClass({ isActive }: { isActive: boolean }): string {
  return `flex items-center gap-2.5 rounded-control px-3 py-2 text-sm transition ${
    isActive
      ? 'bg-white/10 font-medium text-white'
      : 'text-warm-ivory/70 hover:bg-white/5 hover:text-white'
  }`
}

export function AdminLayout() {
  const { owner, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-4 pt-5">
        <p className="font-display text-xl text-white">Swarika</p>
        <p className="mt-0.5 text-[10px] uppercase tracking-[0.24em] text-soft-sage">
          Store administration
        </p>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-2 pb-4">
        <ul className="space-y-0.5">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end} className={navClass}>
                <item.icon aria-hidden className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-white/10 px-4 py-4">
        <p className="truncate text-sm text-white">{owner?.fullName ?? 'Store owner'}</p>
        <p className="truncate text-xs text-warm-ivory/60">{owner?.phone}</p>
        <div className="mt-3 flex flex-col gap-1">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-control px-1 py-1 text-xs text-warm-ivory/70 hover:text-white"
          >
            <FiMail aria-hidden className="h-3.5 w-3.5" /> View storefront
          </a>
          <button
            type="button"
            onClick={() => {
              void logout().then(() => {
                window.location.assign('/login')
              })
            }}
            className="inline-flex items-center gap-2 rounded-control px-1 py-1 text-left text-xs text-warm-ivory/70 hover:text-white"
          >
            <FiLogOut aria-hidden className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-warm-ivory text-charcoal-ink">
      <aside className="hidden w-60 shrink-0 bg-deep-forest lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-charcoal-ink/50"
            role="presentation"
            onClick={() => {
              setOpen(false)
            }}
          />
          <aside className="relative h-full w-64 bg-deep-forest">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
              }}
              className="absolute right-3 top-4 rounded p-1.5 text-warm-ivory/70 hover:text-white"
              aria-label="Close menu"
            >
              <FiX aria-hidden className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-soft-border bg-warm-ivory/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-control p-2 text-charcoal-ink hover:bg-botanical-olive/5 lg:hidden"
              onClick={() => {
                setOpen(true)
              }}
              aria-label="Open menu"
            >
              <FiMenu aria-hidden className="h-5 w-5" />
            </button>
            <p className="text-xs text-muted-stone">{formatBusinessDate(new Date())}</p>
          </div>
          <p className="text-xs text-muted-stone">All times Asia/Kathmandu · NPR</p>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
