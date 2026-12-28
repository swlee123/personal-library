import { expect, test } from 'vitest'
import { missingPictures, readNote } from '../src/import_markdown'

const pictures = new Map([['sea view.png', '/images/1'], ['b.jpg', '/images/2']])
const read = (text: string, name = 'My note.md') => readNote(name, text, pictures)

test('takes the title from the properties, then the first heading, then the file name', () => {
  expect(read('---\ntitle: "Set here"\ntags: [a]\n---\n# Heading\nText')).toEqual({ title: 'Set here', body: '# Heading\nText' })
  expect(read('# Heading\n\nText')).toEqual({ title: 'Heading', body: 'Text' })
  expect(read('Text')).toEqual({ title: 'My note', body: 'Text' })
})

test('points Obsidian and ordinary pictures at the uploaded files', () => {
  expect(read('![[sea view.png|300]]').body).toBe('![](/images/1)')
  expect(read('![Alt](attachments/b.jpg) ![x](https://a.test/b.jpg)').body).toBe('![Alt](/images/2) ![x](https://a.test/b.jpg)')
  expect(read('![s](sea%20view.png)').body).toBe('![s](/images/1)')
})

test('keeps the words of links between notes', () => {
  expect(read('See [[Other note]] and [[Folder/Page|this]].').body).toBe('See Other note and this.')
})

test('a rule in the text is not mistaken for properties', () => {
  expect(read('Text\n\n---\n\nMore').body).toBe('Text\n\n---\n\nMore')
})

test('names the pictures that did not come along', () => {
  expect(missingPictures(read('![[lost.png]] ![](gone.jpg) ![[sea view.png]]').body)).toEqual(['lost.png', 'gone.jpg'])
})
