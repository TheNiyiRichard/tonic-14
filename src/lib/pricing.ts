export interface Option {
  id: string
  label: string
  /** Extra cost in whole dollars on top of the base price. */
  extra: number
}

export const BASE_PRICE = 1299

export const memoryOptions = [
  { id: '16', label: '16 GB', extra: 0 },
  { id: '24', label: '24 GB', extra: 200 },
  { id: '32', label: '32 GB', extra: 400 },
] as const satisfies readonly Option[]

export const storageOptions = [
  { id: '512', label: '512 GB', extra: 0 },
  { id: '1000', label: '1 TB', extra: 200 },
  { id: '2000', label: '2 TB', extra: 600 },
] as const satisfies readonly Option[]

export interface Build {
  memory: string
  storage: string
}

export const defaultBuild: Build = { memory: memoryOptions[0].id, storage: storageOptions[0].id }

function extraFor(options: readonly Option[], id: string): number {
  const option = options.find((o) => o.id === id)
  if (!option) throw new Error(`Unknown option "${id}"`)
  return option.extra
}

export function priceFor(build: Build): number {
  return BASE_PRICE + extraFor(memoryOptions, build.memory) + extraFor(storageOptions, build.storage)
}

const dollars = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
  currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0,
})

export function formatPrice(amount: number): string {
  return dollars.format(Math.round(amount))
}
