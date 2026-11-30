const sections = [
  'Dashboard',
  'Products',
  'Inventory',
  'Orders',
  'Customers',
  'Content',
  'Promotions',
  'Reviews',
  'Analytics',
]

const cards = ['Orders today', 'Low stock', 'Pending reviews']

function App() {
  return (
    <div className="flex min-h-screen bg-warm-ivory text-charcoal-ink">
      <aside className="hidden w-56 shrink-0 bg-deep-forest p-5 text-white sm:block">
        <p className="font-display text-lg">Swarika</p>
        <p className="mt-1 text-xs uppercase tracking-widest text-soft-sage">Admin</p>
        <nav className="mt-6 flex flex-col gap-1 text-sm">
          {sections.map((section) => (
            <span key={section} className="rounded-control px-3 py-2 text-white/80">
              {section}
            </span>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-8">
        <h1 className="font-display text-3xl text-deep-forest">Dashboard</h1>
        <p className="mt-2 text-sm text-muted-stone">
          Admin foundation. Operational screens arrive in later phases.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {cards.map((label) => (
            <div key={label} className="rounded-card border border-soft-border bg-white p-5">
              <p className="text-xs uppercase tracking-wide text-muted-stone">{label}</p>
              <p className="mt-2 font-display text-2xl text-botanical-olive">&mdash;</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

export default App
