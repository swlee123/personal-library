export const SITE = {
  name: 'sw’s hideout',
  about: 'Notes and writing on practically everything.',
}

export const showDate = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })
