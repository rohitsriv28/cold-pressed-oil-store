import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CartProvider, useCart } from './CartContext'

const STORAGE_KEY = 'swarika.cart.v1'

function wrapper({ children }: { children: ReactNode }) {
  return <CartProvider>{children}</CartProvider>
}

interface CartLineInput {
  variantId: string
  productName: string
  productSlug: string
  variantLabel: string
  priceMinor: number
  imageUrl: string | null
  available: number
}

function oil(overrides: Partial<CartLineInput> = {}): CartLineInput {
  return {
    variantId: 'variant-groundnut-500',
    productName: 'Groundnut Oil',
    productSlug: 'groundnut-oil',
    variantLabel: '500 ml',
    priceMinor: 45_000,
    imageUrl: '/images/placeholder.jpg',
    available: 3,
    ...overrides,
  }
}

describe('cart state', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('adds lines, merges duplicates and totals the subtotal', () => {
    const { result } = renderHook(() => useCart(), { wrapper })

    act(() => {
      result.current.add(oil())
    })
    act(() => {
      result.current.add(oil())
    })

    expect(result.current.lines).toHaveLength(1)
    expect(result.current.count).toBe(2)
    expect(result.current.subtotalMinor).toBe(90_000)
  })

  it('never exceeds the available stock or the per-line cap', () => {
    const { result } = renderHook(() => useCart(), { wrapper })

    act(() => {
      result.current.add(oil({ available: 2 }), 10)
    })
    expect(result.current.lines[0]?.quantity).toBe(2)

    act(() => {
      result.current.setQuantity('variant-groundnut-500', 99)
    })
    expect(result.current.lines[0]?.quantity).toBe(2)
  })

  it('removes a line when its quantity reaches zero', () => {
    const { result } = renderHook(() => useCart(), { wrapper })

    act(() => {
      result.current.add(oil())
    })
    act(() => {
      result.current.setQuantity('variant-groundnut-500', 0)
    })

    expect(result.current.lines).toHaveLength(0)
    expect(result.current.count).toBe(0)
  })

  it('hydrates valid lines from localStorage and ignores corrupted entries', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        {
          variantId: 'variant-mustard-500',
          productName: 'Mustard Oil',
          productSlug: 'mustard-oil',
          variantLabel: '500 ml',
          priceMinor: 38_000,
          imageUrl: '/images/placeholder.jpg',
          quantity: 2,
          available: 5,
        },
        { variantId: 'broken' },
        'not-an-object',
      ]),
    )

    const { result } = renderHook(() => useCart(), { wrapper })

    expect(result.current.lines).toHaveLength(1)
    expect(result.current.count).toBe(2)
    expect(result.current.subtotalMinor).toBe(76_000)
  })

  it('persists changes so a reload keeps the basket', () => {
    const first = renderHook(() => useCart(), { wrapper })

    act(() => {
      first.result.current.add(oil())
    })

    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown[]
    expect(stored).toHaveLength(1)

    first.unmount()

    const second = renderHook(() => useCart(), { wrapper })
    expect(second.result.current.count).toBe(1)
  })
})
