import en from '../locales/en.json'
import es from '../locales/es.json'

// Only handle failed document navigations. Auth, GraphQL and private content never enter a cache.
export const dynamic = 'force-static'
export function GET() {
  const fallback = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SayBack</title><body style="background:#faf9f5;color:#222320;font:18px/1.5 system-ui;margin:12% auto;width:min(86%,480px)"><h1>SayBack</h1><p>${en.offline}</p><p lang="es">${es.offline}</p><a href="/" style="color:#634dbc">${en.reconnect} / <span lang="es">${es.reconnect}</span></a></body></html>`
  return new Response(
    `
 self.addEventListener('fetch', event => {
  if(event.request.mode !== 'navigate' || event.request.method !== 'GET' || !['/', '/explore'].includes(new URL(event.request.url).pathname)) return
  event.respondWith(fetch(event.request).catch(() => new Response(${JSON.stringify(fallback)}, {
    status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}
  })))
 })
 `,
    {
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    },
  )
}
