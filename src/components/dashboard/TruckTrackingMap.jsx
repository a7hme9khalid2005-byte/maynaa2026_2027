import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import api from '../../services/api'
import {
  Truck,
  Radio,
  Gauge,
  Thermometer,
  Fuel,
  Navigation,
  Search,
  RefreshCw,
  Maximize2,
  Minimize2,
  X,
  Layers,
  Compass,
  CheckCircle2,
  AlertTriangle,
  Clock
} from 'lucide-react'

const mapApiTruck = (t) => {
  const status =
    t.status === 'ON_DUTY' ? 'moving' : t.status === 'REST' ? 'resting' : 'customs'
  const statusColor =
    status === 'moving' ? '#009F65' : status === 'resting' ? '#0284C7' : '#FB8731'
  const lat = t.lastLatitude || 24.7136
  const lng = t.lastLongitude || 46.6753
  return {
    id: t.fleetCode || t.id,
    plate: t.plateNumber || 'غير متاح',
    driver: t.driver?.fullName || 'سائق معتمد',
    driverPhone: t.driver?.phone || 'غير متاح',
    model: t.vehicleModel || 'شاحنة نقل ثقيل',
    route: t.currentCity ? `الموقع الحالي: ${t.currentCity}` : 'على خط السير المباشر',
    origin: t.currentCity || 'الرياض',
    destination: 'الوجهة المجدولة',
    lat,
    lng,
    routePath: [[lat, lng]],
    cargo: t.cargoDescription || 'شحنة مجدولة',
    weight: t.cargoWeight ?? 'غير متاح',
    speed: typeof t.lastSpeed === 'number' ? t.lastSpeed : 'غير متاح',
    temp: typeof t.lastTemperature === 'number' ? t.lastTemperature : 'غير متاح',
    fuel: typeof t.fuelLevel === 'number' ? t.fuelLevel : 'غير متاح',
    status,
    statusColor,
    progress: typeof t.routeProgress === 'number' ? t.routeProgress : 'غير متاح',
    distanceRemaining: t.distanceRemaining ?? 'غير متاح',
    eta: t.eta || 'غير متاح',
    linkedShipment: t.shipments?.[0]?.trackingNumber || 'غير مرتبطة'
  }
}

// Map Tile Layer Providers (key-free open & Esri layers — no Carto API key watermark)
const MAP_TILES = {
  voyager: {
    name: 'خريطة الملاحة الحيوية',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    fallbackUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; OpenStreetMap contributors',
    subdomains: 'abc',
    maxZoom: 19
  },
  satellite: {
    name: 'القمر الصناعي الواقعي',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    fallbackUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; Esri & Maxar',
    subdomains: 'abc',
    maxZoom: 18
  },
  dark: {
    name: 'النمط الليلي الفاخر',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    fallbackUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    subdomains: 'abc',
    maxZoom: 16
  }
}

function createTileLayerWithFallback(tileConfig) {
  const layer = L.tileLayer(tileConfig.url, {
    maxZoom: tileConfig.maxZoom,
    subdomains: tileConfig.subdomains || 'abc',
    attribution: tileConfig.attribution
  })

  if (tileConfig.fallbackUrl) {
    let switchedToFallback = false
    layer.on('tileerror', () => {
      if (switchedToFallback) return
      switchedToFallback = true
      layer.setUrl(tileConfig.fallbackUrl)
    })
  }

  return layer
}

// Helper function to create HTML marker icon (module level)
function createTruckIcon(truck, isSelected) {
  return L.divIcon({
    className: 'custom-truck-div-icon',
    html: `
      <div style="position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
        ${
          isSelected
            ? `<span style="position: absolute; inset: -4px; border-radius: 9999px; background: rgba(251, 135, 49, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>`
            : ''
        }
        <div style="
          width: 38px;
          height: 38px;
          border-radius: 12px;
          background: ${isSelected ? '#FB8731' : '#011222'};
          border: 2.5px solid ${isSelected ? '#ffffff' : truck.statusColor};
          box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #ffffff;
          transition: all 0.2s ease;
        ">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path>
            <path d="M15 18H9"></path>
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path>
            <circle cx="17" cy="18.5" r="2.5"></circle>
            <circle cx="7" cy="18.5" r="2.5"></circle>
          </svg>
        </div>
        <div style="
          position: absolute;
          bottom: -16px;
          background: #011222;
          color: ${isSelected ? '#FB8731' : '#ffffff'};
          border: 1px solid ${isSelected ? '#FB8731' : 'rgba(255,255,255,0.2)'};
          border-radius: 6px;
          font-size: 10px;
          font-family: monospace;
          font-weight: bold;
          padding: 1px 6px;
          white-space: nowrap;
          box-shadow: 0 2px 6px rgba(0,0,0,0.5);
        ">
          ${truck.id}
        </div>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -22]
  })
}

export default function TruckTrackingMap({
  initialSelectedId = '',
  trucks: trucksProp = null,
  isCompact = false,
  onClose = null,
  disableFetchWhenGuest = false
}) {
  const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('meynaa_token'))
  const shouldFetchFleet = !Array.isArray(trucksProp) && hasToken && !(disableFetchWhenGuest && !hasToken)

  const [fetchedTrucks, setFetchedTrucks] = useState([])
  const [loadingTrucks, setLoadingTrucks] = useState(shouldFetchFleet)

  const fetchLatestTrucks = useCallback(async () => {
    if (!shouldFetchFleet) return []
    const res = await api.get('/fleet/trucks')
    return Array.isArray(res?.data) ? res.data.map(mapApiTruck) : []
  }, [shouldFetchFleet])

  useEffect(() => {
    if (!shouldFetchFleet) return
    let mounted = true
    api
      .get('/fleet/trucks')
      .then((res) => {
        if (mounted && Array.isArray(res?.data)) {
          setFetchedTrucks(res.data.map(mapApiTruck))
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingTrucks(false)
      })
    return () => {
      mounted = false
    }
  }, [shouldFetchFleet])

  const isLoading = shouldFetchFleet && loadingTrucks
  const trucksList = Array.isArray(trucksProp) ? trucksProp : fetchedTrucks

  const resolveTruckId = (idOrShipment) => {
    if (trucksList.length === 0) return ''
    const found = trucksList.find((t) => t.id === idOrShipment || t.linkedShipment === idOrShipment)
    return found ? found.id : trucksList[0].id
  }

  const [activeTruckId, setActiveTruckId] = useState(null)
  const [prevPropId, setPrevPropId] = useState(initialSelectedId)

  if (initialSelectedId !== prevPropId) {
    setPrevPropId(initialSelectedId)
    setActiveTruckId(resolveTruckId(initialSelectedId))
  }

  const selectedTruckId = activeTruckId ?? resolveTruckId(initialSelectedId)
  const setSelectedTruckId = setActiveTruckId

  // Search & Filter State
  const [truckSearchQuery, setTruckSearchQuery] = useState('')
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'moving' | 'resting' | 'customs'
  const [tileMode, setTileMode] = useState('voyager') // 'voyager' | 'satellite' | 'dark'
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastRefreshedTime, setLastRefreshedTime] = useState('الآن')

  // DOM Refs for Leaflet Map
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const tileLayerRef = useRef(null)
  const markersLayerRef = useRef(null)
  const markersRef = useRef({})
  const polylinesRef = useRef({})

  const selectedTruck = trucksList.find((t) => t.id === selectedTruckId) || trucksList[0] || null

  // Filter trucks matching search input (by truck ID, plate, driver, shipment, route)
  const searchResults = trucksList.filter((truck) => {
    if (!truckSearchQuery.trim()) return false
    const q = truckSearchQuery.toLowerCase().trim()
    return (
      truck.id.toLowerCase().includes(q) ||
      truck.plate.includes(q) ||
      truck.driver.includes(q) ||
      truck.linkedShipment.toLowerCase().includes(q) ||
      truck.route.includes(q) ||
      truck.origin.includes(q) ||
      truck.destination.includes(q)
    )
  })

  // Filter trucks for side list
  const filteredTrucks = trucksList.filter((truck) => {
    const matchesStatus = statusFilter === 'all' || truck.status === statusFilter
    const q = truckSearchQuery.toLowerCase().trim()
    if (!q) return matchesStatus
    const matchesSearch =
      truck.id.toLowerCase().includes(q) ||
      truck.plate.includes(q) ||
      truck.driver.includes(q) ||
      truck.linkedShipment.toLowerCase().includes(q)
    return matchesStatus && matchesSearch
  })

  // 1. Initialize Real Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [24.7136, 46.6753],
        zoom: 6,
        zoomControl: false,
        attributionControl: false
      })

      const defaultTile = MAP_TILES.voyager
      const tileLayer = createTileLayerWithFallback(defaultTile).addTo(map)

      tileLayerRef.current = tileLayer
      markersLayerRef.current = L.layerGroup().addTo(map)
      mapInstanceRef.current = map
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  // Sync markers whenever trucksList updates
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return
    const layer = markersLayerRef.current
    layer.clearLayers()
    markersRef.current = {}
    polylinesRef.current = {}

    trucksList.forEach((truck) => {
      const isSelected = truck.id === selectedTruckId
      if (Array.isArray(truck.routePath) && truck.routePath.length > 1) {
        const poly = L.polyline(truck.routePath, {
          color: isSelected ? '#FB8731' : '#64748B',
          weight: isSelected ? 4.5 : 2.5,
          opacity: isSelected ? 0.95 : 0.45,
          dashArray: isSelected ? null : '6, 6'
        }).addTo(layer)
        polylinesRef.current[truck.id] = poly
      }

      const icon = createTruckIcon(truck, isSelected)
      const marker = L.marker([truck.lat, truck.lng], { icon, title: `${truck.id} - ${truck.plate}` }).addTo(layer)

      const popupHtml = `
        <div style="direction: rtl; text-align: right; font-family: 'Almarai', sans-serif; font-size: 12px; color: #011222; min-width: 210px; padding: 4px;">
          <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-bottom: 6px;">
            <span style="font-weight: 800; color: #FB8731; font-family: monospace; font-size: 13px;">${truck.id}</span>
            <span style="background: ${truck.statusColor}; color: white; border-radius: 9999px; padding: 2px 8px; font-size: 10px; font-weight: bold;">
              ${truck.status === 'moving' ? 'متحركة' : truck.status === 'customs' ? 'جمارك' : 'استراحة'}
            </span>
          </div>
          <div style="font-weight: bold; font-size: 11px; margin-bottom: 4px;">🚚 ${truck.model}</div>
          <div style="font-size: 11px; color: #64748B; margin-bottom: 3px;">👤 السائق: <strong>${truck.driver}</strong></div>
          <div style="font-size: 11px; color: #64748B; margin-bottom: 3px;">📍 اللوحة: <strong style="font-family: monospace;">${truck.plate}</strong></div>
          <div style="font-size: 11px; color: #64748B; margin-bottom: 6px;">⚡ السرعة: <strong style="color: #009F65; font-family: monospace;">${typeof truck.speed === 'number' ? `${truck.speed} كم/س` : '-'}</strong> | ❄️ <strong dir="ltr" style="font-family: monospace; display: inline-block;">${typeof truck.temp === 'number' ? `${truck.temp}°C` : '-'}</strong></div>
          <div style="background: #FFF7ED; border: 1px solid rgba(251, 135, 49, 0.3); border-radius: 8px; padding: 6px; font-size: 10px; color: #9A3412;">
            📦 شحنة: <strong style="font-family: monospace;">${truck.linkedShipment}</strong>
          </div>
        </div>
      `
      marker.bindPopup(popupHtml)
      marker.on('click', () => {
        setActiveTruckId(truck.id)
      })

      markersRef.current[truck.id] = marker
    })
  }, [trucksList, selectedTruckId])

  // 2. Update Map Tiles when tileMode changes
  useEffect(() => {
    if (!mapInstanceRef.current || !tileLayerRef.current) return
    const currentTile = MAP_TILES[tileMode]
    mapInstanceRef.current.removeLayer(tileLayerRef.current)

    const newLayer = createTileLayerWithFallback(currentTile).addTo(mapInstanceRef.current)

    tileLayerRef.current = newLayer
  }, [tileMode])

  // 3. Pan / Fly to selected truck when selectedTruckId changes
  useEffect(() => {
    if (!mapInstanceRef.current) return
    const map = mapInstanceRef.current

    // Update marker icons and line styles
    trucksList.forEach((truck) => {
      const isSelected = truck.id === selectedTruckId
      const marker = markersRef.current[truck.id]
      const poly = polylinesRef.current[truck.id]

      if (marker) {
        marker.setIcon(createTruckIcon(truck, isSelected))
        if (isSelected) {
          marker.openPopup()
        }
      }

      if (poly) {
        poly.setStyle({
          color: isSelected ? '#FB8731' : '#64748B',
          weight: isSelected ? 4.5 : 2.5,
          opacity: isSelected ? 0.95 : 0.45,
          dashArray: isSelected ? null : '6, 6'
        })
      }
    })

    // Smooth Fly-to Animation
    if (selectedTruck) {
      map.flyTo([selectedTruck.lat, selectedTruck.lng], 11, {
        animate: true,
        duration: 1.2
      })
    }
  }, [trucksList, selectedTruckId, selectedTruck])

  // Center on all trucks
  const handleFitAllTrucks = () => {
    if (!mapInstanceRef.current || trucksList.length === 0) return
    const bounds = L.latLngBounds(trucksList.map((t) => [t.lat, t.lng]))
    mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], animate: true })
  }

  // Zoom In / Out
  const handleZoomIn = () => mapInstanceRef.current?.zoomIn()
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut()

  const handleRefresh = async () => {
    if (isRefreshing) return
    setIsRefreshing(true)
    try {
      let latestList = trucksList
      if (shouldFetchFleet) {
        const mapped = await fetchLatestTrucks()
        if (mapped.length > 0) {
          setFetchedTrucks(mapped)
          latestList = mapped
        }
      }
      setLastRefreshedTime('الآن')
      const targetTruck = latestList.find((t) => t.id === selectedTruck?.id) || selectedTruck
      if (mapInstanceRef.current && targetTruck) {
        mapInstanceRef.current.flyTo([targetTruck.lat, targetTruck.lng], 11)
      }
    } catch {
      // الاحتفاظ بآخر مواقع الشاحنات إذا تعذر التحديث
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleSelectTruckFromSearch = (truckId) => {
    setSelectedTruckId(truckId)
    setTruckSearchQuery('')
    setIsSearchFocused(false)
  }

  return (
    <div
      className={`bg-[#011222] rounded-3xl overflow-hidden border border-white/10 shadow-2xl font-almarai text-white relative transition-all duration-300 ${
        isFullscreen ? 'fixed inset-4 z-50 rounded-2xl flex flex-col' : 'w-full'
      }`}
      dir="rtl"
    >
      {/* 1. TOP HEADER & PROMINENT SEARCH BAR SPECIFICALLY FOR TRUCK NUMBER */}
      <div className="bg-[#02182E] border-b border-white/10 p-4 sm:p-5 flex flex-col lg:flex-row flex-wrap items-stretch lg:items-center justify-between gap-4 max-w-full">
        
        {/* Right: Title & Pulse Indicator */}
        <div className="flex items-center gap-3 min-w-0 max-w-full">
          <div className="w-11 h-11 rounded-2xl bg-[#FB8731]/15 border border-[#FB8731]/40 flex items-center justify-center text-[#FB8731] shrink-0 shadow-xs">
            <Truck className="w-6 h-6 stroke-[2]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                خريطة التتبع المباشر لأسطول الشاحنات
              </h3>
              <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#009F65]/20 text-[#00E591] border border-[#009F65]/40 animate-pulse">
                <Radio className="w-3 h-3 animate-ping" />
                <span>GPS حي وواقعي</span>
              </span>
            </div>
            <p className="text-xs text-white/60 font-medium mt-0.5">
              خريطة جغرافية حقيقية للطرق السريعة والموانئ بالمملكة والخليج العربي
            </p>
          </div>
        </div>

        {/* Center: Dedicated Prominent Search for Truck Number */}
        <div className="relative flex-1 max-w-xl mx-0 lg:mx-4 z-30">
          <div className="relative flex items-center">
            <input
              type="text"
              value={truckSearchQuery}
              onChange={(e) => setTruckSearchQuery(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              placeholder="🔍 ابحث برقم الشاحنة (مثال: TRK-104، أ ب د 1048، أو رقم الشحنة)..."
              className="w-full bg-[#011427] border-2 border-[#FB8731]/50 focus:border-[#FB8731] rounded-2xl py-2.5 pr-11 pl-10 text-xs sm:text-sm font-bold text-white placeholder-white/40 focus:outline-none focus:ring-4 focus:ring-[#FB8731]/20 transition-all shadow-inner text-right"
            />
            <div className="absolute right-3.5 pointer-events-none text-[#FB8731]">
              <Search className="w-4 h-4" />
            </div>
            {truckSearchQuery && (
              <button
                type="button"
                onClick={() => setTruckSearchQuery('')}
                className="absolute left-3 text-white/50 hover:text-white transition-colors cursor-pointer"
                title="مسح البحث"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Autocomplete / Instant Dropdown for Searched Trucks */}
          {isSearchFocused && truckSearchQuery.trim() && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-[#02182E] border border-white/20 rounded-2xl shadow-2xl overflow-hidden z-50 text-right animate-fade-in divide-y divide-white/10">
              <div className="px-4 py-2 bg-[#011427] text-[11px] font-bold text-white/60 flex items-center justify-between">
                <span>نتائج البحث عن الشاحنة ({searchResults.length})</span>
                <span>انقر للانتقال لموقعها مباشرة</span>
              </div>

              {searchResults.length > 0 ? (
                <div className="max-h-64 overflow-y-auto">
                  {searchResults.map((truck) => (
                    <div
                      key={truck.id}
                      onClick={() => handleSelectTruckFromSearch(truck.id)}
                      className="p-3 hover:bg-[#FB8731]/15 cursor-pointer transition-colors flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center font-mono font-bold text-white shrink-0 text-xs shadow-xs"
                          style={{ backgroundColor: truck.id === selectedTruckId ? '#FB8731' : '#011427', border: `1.5px solid ${truck.statusColor}` }}
                        >
                          {truck.id.replace('TRK-', '')}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#FB8731] text-xs">{truck.id}</span>
                            <span className="text-[11px] text-white/70 font-mono">({truck.plate})</span>
                            <span
                              className="px-2 py-0.5 rounded-full text-[9px] font-bold text-white"
                              style={{ backgroundColor: truck.statusColor }}
                            >
                              {truck.status === 'moving' ? 'متحركة' : truck.status === 'customs' ? 'جمارك' : 'استراحة'}
                            </span>
                          </div>
                          <div className="text-[11px] text-white/80 mt-0.5 font-medium">{truck.route}</div>
                          <div className="text-[10px] text-white/40 mt-0.5">👤 {truck.driver} • 📦 شحنة: {truck.linkedShipment}</div>
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        <span className="text-[11px] font-mono font-bold text-[#00E591] block">
                          {truck.speed > 0 ? `${truck.speed} كم/س` : 'متوقفة'}
                        </span>
                        <span className="text-[10px] text-white/50">{truck.distanceRemaining} متبقية</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-white/50 font-bold">
                  لم يتم العثور على شاحنة تطابق &quot;{truckSearchQuery}&quot;
                </div>
              )}
            </div>
          )}

          {/* Quick-Access Pills for All Trucks */}
          <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1 scrollbar-none text-[11px]">
            <span className="text-[10px] text-white/40 font-bold shrink-0">وصول سريع:</span>
            {trucksList.map((truck) => (
              <button
                key={truck.id}
                type="button"
                onClick={() => setSelectedTruckId(truck.id)}
                className={`px-2.5 py-0.5 rounded-lg font-mono font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  truck.id === selectedTruckId
                    ? 'bg-[#FB8731] text-white shadow-xs'
                    : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: truck.statusColor }}
                />
                <span>{truck.id}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Left: Tile Layers, Refresh & Window Controls */}
        <div className="flex flex-wrap items-center gap-2 self-end lg:self-auto max-w-full justify-end">
          {/* Map Tile Layer Selector */}
          <div className="bg-white/5 p-1 rounded-xl border border-white/10 flex flex-wrap items-center gap-1 max-w-full text-xs">
            <button
              type="button"
              onClick={() => setTileMode('voyager')}
              className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer flex items-center gap-1 ${
                tileMode === 'voyager' ? 'bg-[#FB8731] text-white shadow-xs' : 'text-white/60 hover:text-white'
              }`}
              title="خريطة شوارع وملاحة حيوية واضحة"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>ملاحة</span>
            </button>
            <button
              type="button"
              onClick={() => setTileMode('satellite')}
              className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer flex items-center gap-1 ${
                tileMode === 'satellite' ? 'bg-[#FB8731] text-white shadow-xs' : 'text-white/60 hover:text-white'
              }`}
              title="صور أقمار صناعية حقيقية"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>أقمار صناعية</span>
            </button>
            <button
              type="button"
              onClick={() => setTileMode('dark')}
              className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer flex items-center gap-1 ${
                tileMode === 'dark' ? 'bg-[#FB8731] text-white shadow-xs' : 'text-white/60 hover:text-white'
              }`}
              title="النمط الليلي الفاخر"
            >
              <span>ليلي</span>
            </button>
          </div>

          {/* Refresh */}
          <button
            type="button"
            onClick={handleRefresh}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            title="تحديث البيانات وإعادة التمركز"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#FB8731]' : ''}`} />
            <span className="hidden sm:inline">{lastRefreshedTime}</span>
          </button>

          {/* Fit All Trucks */}
          <button
            type="button"
            onClick={handleFitAllTrucks}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white transition-all cursor-pointer text-xs font-bold"
            title="عرض جميع الشاحنات في المملكة"
          >
            <Compass className="w-4 h-4" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white transition-all cursor-pointer"
            title={isFullscreen ? 'تصغير' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Close Button */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-xl bg-[#FB8731] hover:bg-[#e07525] text-white transition-all cursor-pointer shadow-md"
              title="إغلاق الخريطة"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          )}
        </div>
      </div>

      {/* 2. MAIN GRID: REAL MAP CONTAINER + LIVE TELEMETRY DASHBOARD */}
      <div className={`grid grid-cols-1 lg:grid-cols-12 ${isFullscreen ? 'flex-1 overflow-hidden' : ''}`}>
        
        {/* Left/Main Area: Real Leaflet Map View */}
        <div className={`lg:col-span-8 relative bg-[#011427] ${isCompact ? 'min-h-[400px]' : 'min-h-[480px] sm:min-h-[560px]'} flex items-stretch overflow-hidden border-b lg:border-b-0 lg:border-l border-white/10`}>
          
          {/* Leaflet DOM Container */}
          <div
            ref={mapContainerRef}
            className="w-full h-full min-h-[400px] z-10"
            style={{ background: '#02182E' }}
          />

          {/* Floating Map Controls on Top-Right of Map Canvas */}
          <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
            <div className="bg-[#02182E]/90 backdrop-blur-md border border-white/15 rounded-2xl p-1 shadow-xl flex flex-col">
              <button
                type="button"
                onClick={handleZoomIn}
                className="w-9 h-9 flex items-center justify-center text-white hover:bg-white/10 rounded-xl font-bold text-lg cursor-pointer transition-colors"
                title="تكبير الخريطة"
              >
                +
              </button>
              <div className="w-6 h-[1px] bg-white/10 mx-auto" />
              <button
                type="button"
                onClick={handleZoomOut}
                className="w-9 h-9 flex items-center justify-center text-white hover:bg-white/10 rounded-xl font-bold text-lg cursor-pointer transition-colors"
                title="تصغير الخريطة"
              >
                −
              </button>
            </div>

            <button
              type="button"
              onClick={handleFitAllTrucks}
              className="p-2.5 rounded-2xl bg-[#02182E]/90 backdrop-blur-md border border-white/15 text-white hover:text-[#FB8731] shadow-xl transition-colors cursor-pointer text-center"
              title="إعادة التمركز على أسطول المملكة والخليج"
            >
              <Compass className="w-4 h-4 mx-auto" />
            </button>
          </div>

          {/* Map Legend Overlay on Bottom-Right */}
          <div className="absolute bottom-4 right-4 bg-[#02182E]/95 backdrop-blur-md border border-white/15 rounded-2xl p-3 text-[11px] space-y-1.5 shadow-2xl z-20 hidden sm:block">
            <div className="font-bold text-white/90 pb-1 border-b border-white/10 flex items-center justify-between gap-4">
              <span>دليل خريطة الأسطول</span>
              <span className="text-[10px] text-[#FB8731] font-mono">{trucksList.length} شاحنات مسجلة</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#009F65]" />
              <span className="text-white/80">شاحنة متحركة (GPS نشط)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731]" />
              <span className="text-white/80">نقطة تفتيش جمركية (منفذ البطحاء)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
              <span className="text-white/80">استراحة نظامية للسائق</span>
            </div>
          </div>
        </div>

        {/* Right/Side Area: Telemetry Sensor Center & Fleet Selector */}
        <div className="lg:col-span-4 bg-[#02182E] p-5 flex flex-col justify-between space-y-5 overflow-y-auto">
          
          {/* Active Truck Detailed Telemetry Card */}
          {selectedTruck ? (
          <div className="space-y-4">
            
            {/* Header: Truck ID, Model & Plate */}
            <div className="bg-[#011427] border border-white/10 rounded-2xl p-4 relative overflow-hidden shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#FB8731] font-mono bg-[#FB8731]/15 px-2.5 py-0.5 rounded-md border border-[#FB8731]/40">
                      {selectedTruck.id}
                    </span>
                    <span className="text-xs text-white/60 font-mono font-bold">
                      {selectedTruck.plate}
                    </span>
                  </div>
                  <h4 className="text-base font-black text-white mt-1.5">
                    {selectedTruck.model}
                  </h4>
                </div>
                
                {/* Status Badge */}
                <span
                  className="px-3 py-1 rounded-full text-[10px] font-bold text-white shrink-0 shadow-xs flex items-center gap-1"
                  style={{ backgroundColor: selectedTruck.statusColor }}
                >
                  {selectedTruck.status === 'moving' ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>متحركة</span>
                    </>
                  ) : selectedTruck.status === 'customs' ? (
                    <>
                      <AlertTriangle className="w-3 h-3" />
                      <span>جمارك</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3 h-3" />
                      <span>استراحة</span>
                    </>
                  )}
                </span>
              </div>

              {/* Driver info */}
              <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-white/70">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#FB8731]/20 border border-[#FB8731]/40 flex items-center justify-center font-bold text-[#FB8731] text-[11px]">
                    {selectedTruck.driver.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-white">{selectedTruck.driver}</div>
                    <div className="text-[10px] text-white/40 font-mono" dir="ltr">{selectedTruck.driverPhone}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-white/40">شحنة مرتبطة:</div>
                  <div className="font-bold text-[#0284C7] font-mono">{selectedTruck.linkedShipment}</div>
                </div>
              </div>
            </div>

            {/* Route & Progress Bar */}
            <div className="bg-[#011427] border border-white/10 rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-white/60">خط سير الشاحنة المباشر</span>
                <span className="text-[#00E591] font-mono">
                  {typeof selectedTruck.progress === 'number' ? `${selectedTruck.progress}% منجز` : 'غير متاح'}
                </span>
              </div>

              <div className="flex items-start gap-2.5 text-xs">
                <Navigation className="w-4 h-4 text-[#FB8731] shrink-0 mt-0.5" />
                <span className="font-bold leading-relaxed text-white">
                  {selectedTruck.route}
                </span>
              </div>

              {/* Progress Line */}
              <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#FB8731] to-[#00E591] h-full rounded-full transition-all duration-500"
                  style={{ width: `${typeof selectedTruck.progress === 'number' ? selectedTruck.progress : 0}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-white/60">
                <span>المسافة المتبقية: <strong className="text-white font-mono">{selectedTruck.distanceRemaining}</strong></span>
                <span>الوصول المتوقع: <strong className="text-white font-mono">{selectedTruck.eta}</strong></span>
              </div>
            </div>

            {/* Live Telemetry Sensors: Speed, Temp, Fuel */}
            <div className="grid grid-cols-3 gap-2.5">
              {/* Gauge 1: Speed */}
              <div className="bg-[#011427] border border-white/10 rounded-xl p-3 text-center shadow-xs">
                <Gauge className="w-5 h-5 text-[#00E591] mx-auto mb-1 stroke-[2]" />
                <span className="text-[10px] text-white/50 block">السرعة الحالية</span>
                <span className="text-sm sm:text-base font-black text-white font-mono">
                  {typeof selectedTruck.speed === 'number' ? (
                    <>
                      {selectedTruck.speed} <span className="text-[10px] text-white/60">كم/س</span>
                    </>
                  ) : (
                    'غير متاح'
                  )}
                </span>
              </div>

              {/* Gauge 2: Temperature */}
              <div className="bg-[#011427] border border-white/10 rounded-xl p-3 text-center shadow-xs">
                <Thermometer className="w-5 h-5 text-[#0284C7] mx-auto mb-1 stroke-[2]" />
                <span className="text-[10px] text-white/50 block">حرارة المقطورة</span>
                <span className="text-sm sm:text-base font-black text-white font-mono" dir="ltr">
                  {typeof selectedTruck.temp === 'number' ? `${selectedTruck.temp}°C` : 'غير متاح'}
                </span>
              </div>

              {/* Gauge 3: Fuel */}
              <div className="bg-[#011427] border border-white/10 rounded-xl p-3 text-center shadow-xs">
                <Fuel className="w-5 h-5 text-[#FB8731] mx-auto mb-1 stroke-[2]" />
                <span className="text-[10px] text-white/50 block">مستوى الوقود</span>
                <span className="text-sm sm:text-base font-black text-white font-mono">
                  {typeof selectedTruck.fuel === 'number' ? `${selectedTruck.fuel}%` : 'غير متاح'}
                </span>
              </div>
            </div>

            {/* Cargo description */}
            <div className="bg-[#011427] border border-white/10 rounded-xl p-3 flex items-center justify-between text-xs">
              <span className="text-white/50">نوع الحمولة والوزن:</span>
              <span className="font-bold text-white text-right max-w-[210px] truncate">
                {selectedTruck.cargo} ({selectedTruck.weight || 'غير متاح'})
              </span>
            </div>
          </div>
          ) : !hasToken && !Array.isArray(trucksProp) ? (
            <div className="bg-[#011427] border border-white/10 rounded-2xl p-5 text-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#FB8731]/15 border border-[#FB8731]/30 text-[#FB8731] flex items-center justify-center mx-auto">
                <Truck className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white">معاينة خريطة التتبع المباشر</h4>
                <p className="text-xs text-white/65 leading-relaxed">
                  سجّل الدخول بحسابك لعرض وتتبع شاحناتك المباشرة وقراءات السرعة والحرارة لحظة بلحظة.
                </p>
              </div>
              <Link
                to="/login"
                onClick={() => onClose?.()}
                className="inline-flex items-center justify-center gap-1.5 bg-[#FB8731] hover:bg-[#e07525] text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
              >
                <span>تسجيل الدخول للتتبع الحي</span>
              </Link>
            </div>
          ) : (
            <div className="bg-[#011427] border border-white/10 rounded-2xl p-6 text-center text-xs text-white/60">
              {isLoading ? 'جاري تحميل بيانات الأسطول...' : 'لا توجد شاحنات نشطة مرتبطة حالياً'}
            </div>
          )}

          {/* Fleet Quick Selector Drawer */}
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-white/80">قائمة الشاحنات المتاحة ({filteredTrucks.length})</span>
              {/* Quick Status Filter Buttons */}
              <div className="flex items-center gap-1">
                {[
                  { id: 'all', label: 'الكل' },
                  { id: 'moving', label: 'متحركة' },
                  { id: 'customs', label: 'جمارك' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                      statusFilter === f.id
                        ? 'bg-[#FB8731] text-white shadow-xs'
                        : 'text-white/50 hover:text-white bg-white/5'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mini Scrollable List with Direct FlyTo */}
            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-thumb]:rounded-full">
              {filteredTrucks.map((truck) => (
                <div
                  key={truck.id}
                  onClick={() => setSelectedTruckId(truck.id)}
                  className={`p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all cursor-pointer ${
                    truck.id === selectedTruckId
                      ? 'bg-[#FB8731]/20 border-[#FB8731] text-white shadow-xs'
                      : 'bg-white/5 hover:bg-white/10 border-white/5 text-white/70'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: truck.statusColor }}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-white">{truck.id}</span>
                        <span className="text-[10px] text-white/50">({truck.plate})</span>
                      </div>
                      <div className="text-[10px] text-white/60 truncate max-w-[150px]">{truck.origin} ➔ {truck.destination}</div>
                    </div>
                  </div>

                  <div className="text-left shrink-0">
                    <span className="text-[11px] font-mono font-bold text-white/80 block">
                      {typeof truck.speed === 'number'
                        ? truck.speed > 0
                          ? `${truck.speed} كم/س`
                          : 'متوقفة'
                        : '-'}
                    </span>
                    <span className="text-[9px] text-[#00E591] font-bold font-mono">
                      {typeof truck.progress === 'number' ? `${truck.progress}%` : '-'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
