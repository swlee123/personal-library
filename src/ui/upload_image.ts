const LONGEST_SIDE = 2000
const SMALL_ENOUGH = 400 * 1024

/** Photos are made smaller before they leave the device. Animations and small pictures stay as they are. */
async function shrink(file: File) {
  if (file.type === 'image/gif' || file.size < SMALL_ENOUGH) return file
  const picture = await createImageBitmap(file)
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.86))
  return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData()
  form.set('file', await shrink(file))
  const reply = await fetch('/images', { method: 'POST', body: form })
  if (!reply.ok) throw new Error(await reply.text())
  return (await reply.json()).url
}
