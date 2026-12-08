'use client'
// Leaflet map of nearby help with OpenStreetMap tiles and visible attribution; loaded lazily by NearbyHelpPanel.
import 'leaflet/dist/leaflet.css'
import { circleMarker, map as createMap, tileLayer, type Map as LeafletMap } from 'leaflet'
import { useEffect, useRef } from 'react'
import { MAP_TILE_ORIGIN } from '@/lib/constants/mapTiles'
import type { NearbyPlace } from '@/lib/schemas/nearbySchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

const MAP_ZOOM = 14
const MAX_TILE_ZOOM = 19
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
const ORIGIN_MARKER = { radius: 9, color: '#14121F', fillColor: '#C6FF33', fillOpacity: 1 }
const PLACE_MARKER = { radius: 7, color: '#5B21B6', fillColor: '#7D39EB', fillOpacity: 1 }

type NearbyMapProps = Readonly<{
  origin: Coordinates
  places: NearbyPlace[]
  label: string
}>

function drawMap(
  container: HTMLDivElement,
  origin: Coordinates,
  places: NearbyPlace[],
): LeafletMap {
  const center: [number, number] = [origin.latitude, origin.longitude]
  const leafletMap = createMap(container, { scrollWheelZoom: false }).setView(center, MAP_ZOOM)
  tileLayer(`${MAP_TILE_ORIGIN}/{z}/{x}/{y}.png`, {
    maxZoom: MAX_TILE_ZOOM,
    attribution: ATTRIBUTION,
  }).addTo(leafletMap)
  circleMarker(center, ORIGIN_MARKER).addTo(leafletMap)
  for (const place of places) {
    circleMarker([place.latitude, place.longitude], PLACE_MARKER)
      .bindTooltip(place.name)
      .addTo(leafletMap)
  }
  return leafletMap
}

/** The list beside the map carries the same information, so the map itself is a labelled, optional extra. */
export default function NearbyMap({ origin, places, label }: NearbyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const { latitude, longitude } = origin
  useEffect(() => {
    if (!containerRef.current) return
    const leafletMap = drawMap(containerRef.current, { latitude, longitude }, places)
    return () => {
      leafletMap.remove()
    }
  }, [latitude, longitude, places])
  return <div ref={containerRef} className="nearby-map" role="region" aria-label={label} />
}
