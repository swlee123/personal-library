import { expect, test } from 'vitest'
import { countSubjects } from '../src/subjects'

test('counts subjects in the order given and leaves out writings without one', () => {
  expect(countSubjects([{ subject: 'food' }, { subject: '' }, { subject: 'games' }, { subject: 'food' }])).toEqual([
    { name: 'food', count: 2 },
    { name: 'games', count: 1 },
  ])
})
