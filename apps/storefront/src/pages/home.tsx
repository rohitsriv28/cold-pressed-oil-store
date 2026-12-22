import type { Announcement, Category, Product, Testimonial } from '@/lib/types'
import { Link } from 'react-router'
import { FiArrowRight, FiDroplet, FiHeart, FiPackage, FiShield, FiSun } from 'react-icons/fi'
import { ProductCard } from '@/components/product'
import { Alert, buttonStyles, PageSpinner, SectionHeading } from '@/components/ui'
import { useSettings } from '@/context/SettingsContext'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

const PROCESS = [
  {
    icon: FiSun,
    title: 'Harvest',
    body: 'Seeds and nuts are selected from known growers and cleaned the day they arrive.',
  },
  {
    icon: FiDroplet,
    title: 'Cold press',
    body: 'A slow mechanical press keeps the oil below the temperature where aroma and nutrients degrade.',
  },
  {
    icon: FiPackage,
    title: 'Bottle & seal',
    body: 'Oil rests, settles and is bottled in small batches with the press date on every label.',
  },
]

const PROMISES = [
  {
    icon: FiDroplet,
    title: 'Single ingredient',
    body: 'No blends, no refining, no deodorising. What is on the label is what is in the bottle.',
  },
  {
    icon: FiShield,
    title: 'Tested batches',
    body: 'Every batch is checked for moisture, aroma and clarity before it is released for sale.',
  },
  {
    icon: FiHeart,
    title: 'Small-batch care',
    body: 'Pressed in quantities we can taste and stand behind, not tanker loads.',
  },
]

export function HomePage() {
  const { settings } = useSettings()
  const featured = useApi<Product[]>('/products/featured')
  const categories = useApi<Category[]>('/categories')
  const testimonials = useApi<Testimonial[]>('/content/testimonials')
  const homepageAnnouncement = useApi<Announcement[]>('/content/announcements?placement=HOMEPAGE')

  usePageMeta({
    title: `${settings?.storeName ?? 'Swarika'} | Cold-pressed oils from Nepal`,
    description:
      settings?.tagline ??
      'Single-ingredient cold-pressed oils, pressed without heat and bottled in small batches in Nepal.',
    canonicalPath: '/',
  })

  return (
    <div>
      <section className="relative overflow-hidden border-b border-soft-border bg-warm-ivory">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-harvest-amber">
              {settings?.tagline ?? 'Pressed slowly, bottled in small batches'}
            </p>
            <h1 className="mt-4 font-display text-4xl leading-[1.1] text-deep-forest sm:text-5xl lg:text-6xl">
              Oil the way it was made before machines got impatient.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-stone">
              Groundnut, mustard, coconut and sesame oils pressed without heat or chemicals, then
              bottled in Birgunj. Clear aroma, honest labels and cash on delivery across Nepal.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/shop" className={buttonStyles('primary')}>
                Shop the oils <FiArrowRight aria-hidden />
              </Link>
              <Link to="/about" className={buttonStyles('secondary')}>
                How we press
              </Link>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-soft-border pt-6 text-sm">
              <div>
                <dt className="text-xs text-muted-stone">Pressed in</dt>
                <dd className="mt-1 font-medium text-charcoal-ink">Birgunj, Nepal</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-stone">Delivery</dt>
                <dd className="mt-1 font-medium text-charcoal-ink">Across Nepal</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-stone">Payment</dt>
                <dd className="mt-1 font-medium text-charcoal-ink">Cash on delivery</dd>
              </div>
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="aspect-[4/5] overflow-hidden rounded-[2rem] border border-soft-border bg-white shadow-xl">
              <img
                src="/images/hero-cold-pressed-oils.jpg"
                alt="Glass decanters of cold-pressed oil glowing in the light"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-5 -left-4 hidden rounded-card border border-soft-border bg-white px-4 py-3 shadow-lg sm:block">
              <p className="text-[11px] uppercase tracking-wide text-muted-stone">This week</p>
              <p className="font-display text-lg text-botanical-olive">Fresh press</p>
            </div>
          </div>
        </div>
      </section>

      {homepageAnnouncement.data?.[0] !== undefined ? (
        <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
          <Alert tone={homepageAnnouncement.data[0].type === 'WARNING' ? 'warning' : 'info'}>
            {homepageAnnouncement.data[0].message}
          </Alert>
        </div>
      ) : null}

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            eyebrow="The collection"
            title="Oils for every Nepali kitchen"
            description="Choose a size, keep it on the counter and finish it while it is fresh."
          />
          <Link to="/shop" className={buttonStyles('ghost', 'self-start sm:self-auto')}>
            View all <FiArrowRight aria-hidden />
          </Link>
        </div>

        {featured.loading ? (
          <PageSpinner label="Loading oils" />
        ) : featured.error !== null ? (
          <Alert tone="error">The collection could not be loaded. Please refresh the page.</Alert>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(featured.data ?? []).slice(0, 6).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="border-y border-soft-border bg-white/50">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <SectionHeading eyebrow="Shop by use" title="Find your everyday bottle" align="center" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(categories.data ?? []).map((category) => (
              <Link
                key={category.id}
                to={`/shop?category=${category.slug}`}
                className="group rounded-card border border-soft-border bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <p className="font-display text-xl text-deep-forest group-hover:text-botanical-olive">
                  {category.name}
                </p>
                <p className="mt-2 line-clamp-3 text-sm text-muted-stone">
                  {category.description ?? 'Explore the range.'}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-botanical-olive">
                  Browse <FiArrowRight aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Why cold-pressed"
              title="Heat is cheap. Flavour is not."
              description="Refining uses high heat and solvents to produce a neutral oil that lasts on a shelf. Cold pressing keeps the character of the seed in the bottle, which is why our oil smells like the harvest it came from."
            />
            <div className="mt-8 grid gap-5 sm:grid-cols-3">
              {PROMISES.map((promise) => (
                <div key={promise.title}>
                  <promise.icon aria-hidden className="h-5 w-5 text-harvest-amber" />
                  <h3 className="mt-2 text-sm font-semibold text-charcoal-ink">{promise.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-stone">{promise.body}</p>
                </div>
              ))}
            </div>
          </div>

          <ol className="relative space-y-5 border-l border-soft-border pl-6">
            {PROCESS.map((step, index) => (
              <li key={step.title} className="relative">
                <span className="absolute -left-[2.15rem] flex h-6 w-6 items-center justify-center rounded-full bg-botanical-olive text-[11px] font-semibold text-white">
                  {index + 1}
                </span>
                <step.icon aria-hidden className="h-4 w-4 text-harvest-amber" />
                <h3 className="mt-1 font-display text-lg text-deep-forest">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-stone">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {(testimonials.data ?? []).length > 0 ? (
        <section className="border-y border-soft-border bg-botanical-olive/5">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
            <SectionHeading
              eyebrow="From our customers"
              title="What goes back to the kitchen"
              align="center"
            />
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {(testimonials.data ?? []).slice(0, 3).map((testimonial) => (
                <blockquote
                  key={testimonial.id}
                  className="rounded-card border border-soft-border bg-white p-5"
                >
                  <p className="text-sm leading-relaxed text-charcoal-ink">“{testimonial.quote}”</p>
                  <footer className="mt-4 text-xs text-muted-stone">
                    {testimonial.name}
                    {testimonial.location !== null ? `, ${testimonial.location}` : ''}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="rounded-panel bg-deep-forest px-6 py-10 text-warm-ivory sm:px-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-harvest-amber">
                Buying for a shop, café or kitchen?
              </p>
              <h2 className="mt-3 font-display text-3xl text-warm-ivory">
                Bulk orders, quoted personally.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-warm-ivory/75">
                Tell us the oils, sizes and monthly quantity you need. We will confirm availability,
                packing and delivery in a single conversation.
              </p>
            </div>
            <Link
              to="/bulk-orders"
              className={buttonStyles(
                'primary',
                'bg-harvest-amber text-deep-forest hover:bg-harvest-amber/90',
              )}
            >
              Request a quote <FiArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
