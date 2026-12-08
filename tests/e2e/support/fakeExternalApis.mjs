// Local stand-in for every external API (Gemini, Open-Meteo, USGS, Overpass, Fact Check) used by E2E runs.
import http from 'node:http'

const port = Number(process.argv[2] ?? 4010)

const routes = {
  'GET /health': () => ({ status: 200, body: { status: 'ok' } }),
}

const server = http.createServer((request, response) => {
  const chunks = []
  request.on('data', (chunk) => chunks.push(chunk))
  request.on('end', () => {
    const pathname = new URL(request.url ?? '/', `http://127.0.0.1:${port}`).pathname
    const handler = routes[`${request.method} ${pathname}`]
    const reply = handler ? handler(Buffer.concat(chunks).toString('utf8'), request) : null
    const status = reply?.status ?? 404
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(JSON.stringify(reply?.body ?? { error: 'not found' }))
  })
})

server.listen(port, '127.0.0.1')
