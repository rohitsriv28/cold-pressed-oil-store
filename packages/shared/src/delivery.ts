/**
 * Delivery-zone matching shared by the API and storefront so both always agree
 * on the fee shown at checkout and the fee stored on the order.
 *
 * A zone without cities covers every address in its districts. A zone with
 * cities only matches those cities/municipalities and takes priority over a
 * district-wide zone for the same district.
 */

export interface DeliveryZoneLocation {
  name: string
  districts: readonly string[]
  cities?: readonly string[] | null
  feeMinor: number
}

export function normalizePlaceName(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

function normalizedPlaces(values: readonly string[] | null | undefined): string[] {
  return (values ?? []).map(normalizePlaceName).filter((value) => value.length > 0)
}

function preferredZone<T extends DeliveryZoneLocation>(zones: readonly T[]): T | null {
  return (
    [...zones].sort(
      (left, right) => left.feeMinor - right.feeMinor || left.name.localeCompare(right.name),
    )[0] ?? null
  )
}

export function resolveDeliveryZone<T extends DeliveryZoneLocation>(
  zones: readonly T[],
  district: string,
  city?: string | null,
): T | null {
  const normalizedDistrict = normalizePlaceName(district)

  if (normalizedDistrict.length === 0) {
    return null
  }

  const inDistrict = zones.filter((zone) =>
    normalizedPlaces(zone.districts).includes(normalizedDistrict),
  )

  if (inDistrict.length === 0) {
    return null
  }

  const normalizedCity = normalizePlaceName(city ?? '')

  if (normalizedCity.length > 0) {
    const cityZones = inDistrict.filter((zone) => {
      const cities = normalizedPlaces(zone.cities)
      return cities.length > 0 && cities.includes(normalizedCity)
    })

    if (cityZones.length > 0) {
      return preferredZone(cityZones)
    }
  }

  return preferredZone(inDistrict.filter((zone) => normalizedPlaces(zone.cities).length === 0))
}
