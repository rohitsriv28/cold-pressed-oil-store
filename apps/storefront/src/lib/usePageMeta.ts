import { useEffect } from 'react'

interface MetaOptions {
  title: string
  description?: string
  canonicalPath?: string
  image?: string
  type?: 'website' | 'product' | 'article'
  noIndex?: boolean
}

function setMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)

  if (element === null) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }

  element.setAttribute('content', content)
}

/** Sets title, description, canonical and Open Graph tags for a page. */
export function usePageMeta({
  title,
  description,
  canonicalPath,
  image,
  type = 'website',
  noIndex,
}: MetaOptions): void {
  useEffect(() => {
    document.title = title

    if (description !== undefined) {
      setMeta('name', 'description', description)
    }

    setMeta('property', 'og:title', title)
    setMeta('property', 'og:type', type)

    if (description !== undefined) {
      setMeta('property', 'og:description', description)
    }

    if (image !== undefined) {
      setMeta('property', 'og:image', image)
    }

    const canonical = canonicalPath ?? window.location.pathname
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')

    if (link === null) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }

    link.href = `${window.location.origin}${canonical}`

    const robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')

    if (noIndex === true) {
      if (robots === null) {
        const meta = document.createElement('meta')
        meta.name = 'robots'
        meta.content = 'noindex,nofollow'
        document.head.appendChild(meta)
      } else {
        robots.content = 'noindex,nofollow'
      }
    } else if (robots !== null) {
      robots.remove()
    }
  }, [title, description, canonicalPath, image, type, noIndex])
}
