import { openImage } from '../../../server/images'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const image = await openImage((await params).id)
  if (!image) return new Response('Not found', { status: 404 })
  return new Response(image.data, {
    headers: { 'Content-Type': image.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=3600' },
  })
}
