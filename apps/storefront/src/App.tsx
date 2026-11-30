function App() {
  return (
    <div className="flex min-h-screen flex-col bg-warm-ivory text-charcoal-ink">
      <header className="border-b border-soft-border">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <span className="font-display text-xl text-botanical-olive">Swarika</span>
          <nav className="flex gap-6 text-sm text-muted-stone">
            <span>Shop</span>
            <span>About</span>
            <span>Contact</span>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 px-6 py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-harvest-amber">
          Cold-pressed in Birgunj
        </p>
        <h1 className="max-w-2xl font-display text-4xl leading-tight text-deep-forest sm:text-5xl">
          Pure cold-pressed oils, bottled in small batches.
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-stone">
          Storefront foundation. Catalogue, cart and checkout are built in later
          phases.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            className="rounded-control bg-botanical-olive px-5 py-2.5 text-sm font-medium text-white"
          >
            Browse oils
          </button>
          <button
            type="button"
            className="rounded-control border border-botanical-olive/30 px-5 py-2.5 text-sm font-medium text-botanical-olive"
          >
            Bulk orders
          </button>
        </div>
      </main>

      <footer className="border-t border-soft-border">
        <div className="mx-auto w-full max-w-6xl px-6 py-4 text-xs text-muted-stone">
          Townhall, Birgunj, Nepal
        </div>
      </footer>
    </div>
  )
}

export default App
