import type { Announcement, Category, Product, Testimonial } from '@/lib/types'
import { Link } from 'react-router'
import { FiArrowRight } from 'react-icons/fi'
import { ProductCard } from '@/components/product'
import { Alert, buttonStyles, PageSpinner, SectionHeading, SignatureMark } from '@/components/ui'
import { useSettings } from '@/context/SettingsContext'
import { useApi } from '@/lib/useApi'
import { usePageMeta } from '@/lib/usePageMeta'

const PROCESS = [
  {
    title: 'Harvest',
    body: 'Seeds and nuts are selected from known growers and cleaned the day they arrive.',
  },
  {
    title: 'Cold press',
    body: 'A slow mechanical press keeps the oil below the temperature where aroma and nutrients degrade.',
  },
  {
    title: 'Bottle & seal',
    body: 'Oil rests, settles and is bottled in small batches with the press date on every label.',
  },
]

const PROMISES = [
  {
    title: 'Single ingredient',
    body: 'No blends, no refining, no deodorising. What is on the label is what is in the bottle.',
  },
  {
    title: 'Tested batches',
    body: 'Every batch is checked for moisture, aroma and clarity before it is released for sale.',
  },
  {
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
      <section className="relative overflow-hidden border-b border-soft-border">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-0">
          <div className="animate-rise lg:py-20">
            <SignatureMark />
            <h1 className="mt-5 font-display text-4xl leading-[1.06] text-deep-forest sm:text-5xl lg:text-6xl">
              Oil the way it was made before machines got impatient.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-stone sm:text-lg">
              Groundnut, mustard, coconut and sesame oils, pressed cold and bottled in small batches
              in Birgunj. Honest labels and cash on delivery across Nepal.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/shop" className={buttonStyles('primary', 'min-h-12 px-6')}>
                Shop the oils <FiArrowRight aria-hidden className="h-4 w-4" />
              </Link>
              <Link to="/about" className={buttonStyles('secondary', 'min-h-12 px-6')}>
                How we press
              </Link>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-soft-border pt-6 text-sm sm:gap-6">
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

          <div className="hero-bleed -mx-4 overflow-hidden bg-paper-deep/50 sm:-mx-6 lg:mx-0 lg:self-stretch">
            <img
              src="/images/hero-cold-pressed-oils.jpg"
              alt="Glass decanters of cold-pressed oil glowing in the light"
              width={1200}
              height={1200}
              fetchPriority="high"
              className="h-full w-full object-cover lg:min-h-[600px]"
            />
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

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            title="Oils for every Nepali kitchen"
            description="Choose a size, keep it on the counter and finish it while it is fresh."
          />
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-botanical-olive transition-colors duration-150 ease-out-soft hover:text-deep-forest sm:self-auto"
          >
            View all <FiArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </div>

        {featured.loading ? (
          <PageSpinner label="Loading oils" />
        ) : featured.error !== null ? (
          <div className="mt-8">
            <Alert tone="error">The collection could not be loaded. Please refresh the page.</Alert>
          </div>
        ) : (
          <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {(featured.data ?? []).slice(0, 6).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="border-y border-soft-border bg-paper/60">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <SectionHeading
            title="Shop by use"
            description="Everyday cooking oils, single-ingredient staples and gift sets."
          />
          <div className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {(categories.data ?? []).map((category) => (
              <Link
                key={category.id}
                to={`/shop?category=${category.slug}`}
                className="group block border-t border-soft-border pt-5"
              >
                <p className="font-display text-xl leading-snug text-deep-forest transition-colors duration-150 ease-out-soft group-hover:text-botanical-olive">
                  {category.name}
                </p>
                {category.description !== null ? (
                  <p className="mt-2 text-sm leading-relaxed text-muted-stone">
                    {category.description}
                  </p>
                ) : null}
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-botanical-olive">
                  Browse <FiArrowRight aria-hidden className="h-4 w-4" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <SectionHeading
              title="Heat is cheap. Flavour is not."
              description="Refining uses high heat and solvents to produce a neutral oil that lasts on a shelf. Cold pressing keeps the character of the seed in the bottle, which is why our oil smells like the harvest it came from."
            />
            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              {PROMISES.map((promise) => (
                <div key={promise.title} className="border-t border-soft-border pt-4">
                  <h3 className="text-sm font-medium text-charcoal-ink">{promise.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-stone">{promise.body}</p>
                </div>
              ))}
            </div>
          </div>

          <ol className="space-y-5">
            {PROCESS.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[2rem_1fr] gap-4 border-t border-soft-border pt-5"
              >
                <span
                  aria-hidden
                  className="font-display text-xl leading-none tabular-nums text-botanical-olive/70"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-display text-xl leading-snug text-deep-forest">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-stone">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {(testimonials.data ?? []).length > 0 ? (
        <section className="border-y border-soft-border bg-paper/60">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <SectionHeading title="What customers say" />
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {(testimonials.data ?? []).slice(0, 3).map((testimonial) => (
                <blockquote key={testimonial.id} className="border-t border-soft-border pt-5">
                  <p className="text-sm leading-relaxed text-charcoal-ink sm:text-base">
                    “{testimonial.quote}”
                  </p>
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

      <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="rounded-panel bg-deep-forest px-6 py-10 text-warm-ivory sm:px-10 sm:py-12">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl leading-tight text-warm-ivory sm:text-4xl">
                Bulk orders, quoted personally.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-warm-ivory/75 sm:text-base">
                Tell us the oils, sizes and monthly quantity you need. We will confirm availability,
                packing and delivery in a single conversation.
              </p>
            </div>
            <Link to="/bulk-orders" className={buttonStyles('highlight', 'shrink-0')}>
              Request a quote <FiArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
