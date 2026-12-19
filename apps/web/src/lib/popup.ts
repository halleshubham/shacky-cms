/** Normalise a free-text setting into one of the allowed values. */
export function pick<T extends string>(v: string | undefined, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly string[]).includes(v || '') ? (v as T) : fallback;
}
