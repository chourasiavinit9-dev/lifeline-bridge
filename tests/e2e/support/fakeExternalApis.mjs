// Local stand-in for every external API (Gemini, Open-Meteo, USGS, Overpass, Fact Check) used by E2E runs.
import http from 'node:http'
import { handleGenerateContent } from './fakeGemini.mjs'

const port = Number(process.argv[2] ?? 4010)

const json = (body, status = 200) => ({ status, body })

const routes = {
  'GET /health': () => json({ status: 'ok' }),
  'GET /openMeteoForecast/v1/forecast': () =>
    json({ daily: { precipitation_sum: [72], temperature_2m_max: [46.2] } }),
  'GET /openMeteoAirQuality/v1/air-quality': () => json({ current: { pm2_5: 160, pm10: 280 } }),
  'GET /usgs/earthquakes/feed/v1.0/summary/2.5_day.geojson': () =>
    json({
      features: [
        {
          properties: { mag: 4.6, place: '35 km N of Test City' },
          geometry: { coordinates: [77.3, 28.9, 10] },
        },
      ],
    }),
  'GET /factCheck/v1alpha1/claims:search': () =>
    json({
      claims: [
        {
          claimReview: [
            {
              publisher: { name: 'Test Fact Desk' },
              textualRating: 'False',
              url: 'https://factcheck.example/onion',
            },
          ],
        },
      ],
    }),
}

function findHandler(method, pathname) {
  if (method === 'POST' && pathname.endsWith(':generateContent')) return handleGenerateContent
  return routes[`${method} ${pathname}`]
}

const server = http.createServer((request, response) => {
  const chunks = []
  request.on('data', (chunk) => chunks.push(chunk))
  request.on('end', () => {
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`)
    const rawBody = Buffer.concat(chunks).toString('utf8')
    const handler = findHandler(request.method, url.pathname)
    const reply = handler?.({ pathname: url.pathname, rawBody, url }) ?? null
    response.writeHead(reply?.status ?? 404, { 'content-type': 'application/json' })
    response.end(JSON.stringify(reply?.body ?? { error: 'not found' }))
  })
})

server.listen(port, '127.0.0.1')
