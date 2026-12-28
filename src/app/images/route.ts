import { IMAGE_TYPES, LARGEST_IMAGE, saveImage } from '../../server/images'
import { isOwner } from '../../server/session'

export async function POST(request: Request) {
  if (!(await isOwner())) return new Response('Sign in first', { status: 401 })
  const file = (await request.formData()).get('file')
  if (!(file instanceof File) || !IMAGE_TYPES.includes(file.type)) return new Response('Not a picture this site can show', { status: 415 })
  if (file.size > LARGEST_IMAGE) return new Response('This picture is too large', { status: 413 })
  return Response.json({ url: `/images/${await saveImage(file)}` })
}
