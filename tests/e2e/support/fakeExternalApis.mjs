// Local stand-in for every external API (Gemini, Open-Meteo, USGS, Overpass, Fact Check) used by E2E runs.
import http from 'node:http'
import { handleGenerateContent } from './fakeGemini.mjs'

const port = Number(process.argv[2] ?? 4010)

const json = (body, status = 200) => ({ status, body })

/** Places offset from the requested point, so distances stay realistic for any example location. */
const OVERPASS_PLACES = [
  {
    type: 'node',
    id: 101,
    offset: [0.0006, 0.0005],
    tags: { amenity: 'hospital', name: 'Test City Hospital', phone: '+91 11 4000 1000' },
  },
  {
    type: 'node',
    id: 102,
    offset: [-0.0004, -0.0005],
    tags: { amenity: 'pharmacy', name: 'Corner Pharmacy' },
  },
  {
    type: 'way',
    id: 103,
    offset: [0.006, 0.006],
    tags: { amenity: 'police', name: 'Sector 4 Police Station' },
  },
  {
    type: 'node',
    id: 104,
    offset: [0.016, 0.011],
    tags: { amenity: 'fire_station', name: 'Central Fire Station' },
  },
]

/** Locations south of 30°S simulate every Overpass mirror being down (only the main fake mirror exists). */
function isOutageArea(rawBody) {
  const query = new URLSearchParams(rawBody).get('data') ?? ''
  const [, latitude = '0'] = /around:\d+,([-\d.]+),/.exec(query) ?? []
  return Number(latitude) < -30
}

function buildOverpassResponse(rawBody) {
  const query = new URLSearchParams(rawBody).get('data') ?? ''
  const [, latitude = '28.6139', longitude = '77.209'] =
    /around:\d+,([-\d.]+),([-\d.]+)/.exec(query) ?? []
  const elements = OVERPASS_PLACES.map(({ offset, ...place }) => {
    const position = { lat: Number(latitude) + offset[0], lon: Number(longitude) + offset[1] }
    return place.type === 'way' ? { ...place, center: position } : { ...place, ...position }
  })
  return { elements }
}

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
  'POST /overpass/api/interpreter': ({ rawBody }) =>
    isOutageArea(rawBody)
      ? json({ error: 'at capacity' }, 502)
      : json(buildOverpassResponse(rawBody)),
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
