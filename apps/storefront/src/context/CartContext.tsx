import type { ReactNode } from 'react'
import type { CartLine } from '@/lib/types'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'swarika.cart.v1'
const MAX_QUANTITY = 20

interface CartContextValue {
  lines: CartLine[]
  count: number
  subtotalMinor: number
  add: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void
  setQuantity: (variantId: string, quantity: number) => void
  remove: (variantId: string) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | undefined>(undefined)

function readCart(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (raw === null) {
      return []
    }

    const parsed: unknown = JSON.parse(raw)

    if (!Array.isArray(parsed)) {
      return []
    }

    return parsed.filter((entry): entry is CartLine => {
      if (typeof entry !== 'object' || entry === null) {
        return false
      }

      const line = entry as Partial<CartLine>

      return (
        typeof line.variantId === 'string' &&
        typeof line.productName === 'string' &&
        typeof line.productSlug === 'string' &&
        typeof line.variantLabel === 'string' &&
        typeof line.priceMinor === 'number' &&
        typeof line.quantity === 'number' &&
        line.quantity > 0
      )
    })
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(readCart)

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  }, [lines])

  const add = useCallback((line: Omit<CartLine, 'quantity'>, quantity = 1) => {
    setLines((current) => {
      const existing = current.find((entry) => entry.variantId === line.variantId)

      if (existing === undefined) {
        return [
          ...current,
          { ...line, quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY, line.available) },
        ]
      }

      return current.map((entry) =>
        entry.variantId === line.variantId
          ? {
              ...entry,
              available: line.available,
              priceMinor: line.priceMinor,
              quantity: Math.min(entry.quantity + quantity, MAX_QUANTITY, line.available),
            }
          : entry,
      )
    })
  }, [])

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    setLines((current) =>
      current
        .map((entry) =>
          entry.variantId === variantId
            ? {
                ...entry,
                quantity: Math.min(
                  Math.max(quantity, 0),
                  MAX_QUANTITY,
                  Math.max(entry.available, 1),
                ),
              }
            : entry,
        )
        .filter((entry) => entry.quantity > 0),
    )
  }, [])

  const remove = useCallback((variantId: string) => {
    setLines((current) => current.filter((entry) => entry.variantId !== variantId))
  }, [])

  const clear = useCallback(() => {
    setLines([])
  }, [])

  const count = useMemo(() => lines.reduce((total, line) => total + line.quantity, 0), [lines])
  const subtotalMinor = useMemo(
    () => lines.reduce((total, line) => total + line.priceMinor * line.quantity, 0),
    [lines],
  )

  const value = useMemo(
    () => ({ lines, count, subtotalMinor, add, setQuantity, remove, clear }),
    [lines, count, subtotalMinor, add, setQuantity, remove, clear],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext)

  if (context === undefined) {
    throw new Error('useCart must be used inside CartProvider')
  }

  return context
}
