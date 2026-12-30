import { onRequestPost } from '../functions/api/assist'
type Bindings = Parameters<typeof onRequestPost>[0]['env']
export default {
  async fetch(request: Request, env: Bindings) {
    if (new URL(request.url).pathname !== '/api/assist' || request.method !== 'POST')
      return Response.json({ error: 'Route unavailable' }, { status: 404 })
    return onRequestPost({ request, env })
  },
}
