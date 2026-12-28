export const SITE = {
  name: 'sw’s hideout',
  sentence: 'I’m sw. Lately I’ve been writing about',
  everything: 'practically everything',
  about: 'Notes and writing on practically everything.',
}

export const showDate = (date: Date, month: 'long' | 'short' = 'long') => date.toLocaleDateString('en-GB', { day: 'numeric', month, year: 'numeric', timeZone: 'Europe/London' })
