export const SITE = {
  name: 'sw’s hideout',
  sentence: 'I’m sw. Lately I’ve been writing about',
  everything: 'anything that I’m interested in',
  about: 'Notes and writing on anything that I’m interested in.',
}

export const showDate = (date: Date, month: 'long' | 'short' = 'long') => date.toLocaleDateString('en-GB', { day: 'numeric', month, year: 'numeric', timeZone: 'Europe/London' })
