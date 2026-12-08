import { useEffect, useRef, useState, useMemo } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Plus,
  Minus,
  Truck,
  AlertTriangle,
  Radio,
  Navigation,
  Phone,
  User,
  Gauge
} from 'lucide-react'

// Highway Corridors between cities
const HIGHWAY_CORRIDORS = [
  { from: [21.5433, 39.1728], to: [24.7136, 46.6753], color: '#00E5FF' }, // Jeddah - Riyadh
  { from: [24.7136, 46.6753], to: [26.4344, 50.1033], color: '#00E5FF' }, // Riyadh - Dammam
  { from: [24.7136, 46.6753], to: [29.9539, 40.1970], color: '#00E5FF' }, // Riyadh - Al Jouf
  { from: [21.5433, 39.1728], to: [24.5247, 39.5692], color: '#00E5FF' }, // Jeddah - Medina
  { from: [26.4344, 50.1033], to: [24.1302, 51.6247], color: '#00E5FF' }, // Dammam - UAE Border
  { from: [24.7136, 46.6753], to: [24.0622, 49.0718], color: '#00E5FF' }  // Riyadh - Haradh
]

const MAP_THEMES = {
  dark: {
    label: 'ليلي',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    fallbackUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; Esri',
    maxZoom: 16
  },
  satellite: {
    label: 'قمر صناعي',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    fallbackUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; Esri World Imagery',
    maxZoom: 14
  },
  voyager: {
    label: 'وضع الطرق',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    fallbackUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; OpenStreetMap contributors',
    subdomains: 'abc',
    maxZoom: 18
  }
}

export default function RealFleetMap({
  trucks = [],
  selectedTruckId,
  onSelectTruck,
  statusFilter: externalStatusFilter,
  onStatusFilterChange
}) {
  const fleetMarkers = useMemo(() => (Array.isArray(trucks) ? trucks : []), [trucks])
  const rootRef = useRef(null)
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersLayerRef = useRef(null)
  const [currentTheme, setCurrentTheme] = useState('dark')
  const [internalStatusFilter, setInternalStatusFilter] = useState('all')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isExpandedFallback, setIsExpandedFallback] = useState(false)
  const [internalSelectedId, setInternalSelectedId] = useState(null)
  const [showHighways, setShowHighways] = useState(true)

  const movingCount = fleetMarkers.filter((t) => t.status === 'متحركة').length
  const customsCount = fleetMarkers.filter((t) => t.status === 'بانتظار التفتيش الجمركي').length
  const restCount = fleetMarkers.filter((t) => t.status === 'استراحة نظامية').length
  const breakdownCount = fleetMarkers.filter((t) => t.status === 'معطلة').length

  const effectiveTruckId = selectedTruckId !== undefined ? selectedTruckId : internalSelectedId
  const activeTruck = fleetMarkers.find(
    (t) => t.id === effectiveTruckId || t.truckId === effectiveTruckId
  )

  const statusFilter = externalStatusFilter !== undefined ? externalStatusFilter : internalStatusFilter
  const handleStatusFilterChange = (filterVal) => {
    if (onStatusFilterChange) {
      onStatusFilterChange(filterVal)
    }
    setInternalStatusFilter(filterVal)
  }

  // Listen to native fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      const fs = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      )
      setIsFullscreen(fs)
      if (!fs) setIsExpandedFallback(false)
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 150)
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 350)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
    document.addEventListener('mozfullscreenchange', handleFullscreenChange)
    document.addEventListener('MSFullscreenChange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange)
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange)
    }
  }, [])

  // Handle ESC key for fallback mode
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isExpandedFallback) {
        setIsExpandedFallback(false)
        setTimeout(() => mapInstanceRef.current?.invalidateSize(), 150)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isExpandedFallback])

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove()
      mapInstanceRef.current = null
    }

    const activeTheme = MAP_THEMES[currentTheme] || MAP_THEMES.dark
    const map = L.map(mapContainerRef.current, {
      center: [25.0, 45.2],
      zoom: 5.5,
      minZoom: 4,
      maxZoom: activeTheme.maxZoom || 14,
      zoomControl: false,
      attributionControl: false
    })

    // Tile layer with fallback when provider fails (prevents blank blue tiles on satellite zoom)
    const tileLayerOptions = {
      maxZoom: activeTheme.maxZoom || 14,
      maxNativeZoom: activeTheme.maxZoom || 14
    }
    if (activeTheme.subdomains) {
      tileLayerOptions.subdomains = activeTheme.subdomains
    }
    const tileLayer = L.tileLayer(activeTheme.url, tileLayerOptions).addTo(map)
    let fallbackActivated = false
    tileLayer.on('tileerror', () => {
      if (!fallbackActivated && activeTheme.fallbackUrl) {
        fallbackActivated = true
        tileLayer.setUrl(activeTheme.fallbackUrl)
      }
    })

    // Highway Corridor Polylines
    if (showHighways) {
      HIGHWAY_CORRIDORS.forEach((corridor) => {
        L.polyline([corridor.from, corridor.to], {
          color: corridor.color,
          weight: 2,
          opacity: 0.65,
          dashArray: '5, 6'
        }).addTo(map)
      })
    }

    // Layer group for dynamic markers
    const markersLayer = L.layerGroup().addTo(map)
    markersLayerRef.current = markersLayer

    mapInstanceRef.current = map

    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 200)

    return () => {
      clearTimeout(timer)
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [currentTheme, showHighways])

  // Update Markers when fleet, filter, or selectedTruckId changes
  useEffect(() => {
    if (!markersLayerRef.current || !mapInstanceRef.current) return

    markersLayerRef.current.clearLayers()

    const filtered = fleetMarkers.filter((truck) => {
      if (statusFilter === 'all') return true
      return truck.status === statusFilter
    })

    filtered.forEach((truck) => {
      const isSelected = selectedTruckId === truck.id
      const isBreakdown = truck.status === 'معطلة'
      const isMoving = truck.status === 'متحركة'
      const coords = truck.coords || [truck.lat || 24.7136, truck.lng || 46.6753]

      const markerHtml = `
        <div class="relative cursor-pointer select-none group" style="transform: translate(-50%, -50%);">
          <!-- Ping pulse for moving or breakdown trucks -->
          ${
            isBreakdown
              ? `<span class="w-10 h-10 rounded-full absolute -top-1 -left-1 animate-ping opacity-60 bg-red-500"></span>`
              : isMoving
              ? `<span class="w-8 h-8 rounded-full absolute top-0 left-0 animate-ping opacity-40 bg-emerald-500"></span>`
              : ''
          }

          <!-- Truck Circle Node -->
          <div class="w-8 h-8 rounded-full flex items-center justify-center border-2 shadow-xl transition-transform duration-200 group-hover:scale-125 ${
            isSelected ? 'scale-125 ring-4 ring-white ring-offset-2 ring-offset-[#011222]' : ''
          }" style="background-color: ${truck.statusColor}; border-color: #FFFFFF;">
            <svg class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path>
              <path d="M15 18H9"></path>
              <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14v10Z"></path>
              <circle cx="17" cy="18.5" r="2.5"></circle>
              <circle cx="7" cy="18.5" r="2.5"></circle>
            </svg>
          </div>

          <!-- Alert Badge if any -->
          ${
            truck.hasAlert
              ? `<div class="absolute -top-2 -right-1 w-4 h-4 bg-amber-400 border border-white rounded-full flex items-center justify-center text-[9px] font-black text-red-900 shadow-sm animate-bounce">!</div>`
              : ''
          }

          <!-- Floating Truck Code Tag -->
          <div class="absolute top-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#011222]/95 text-white font-mono font-black text-[9px] px-2 py-0.5 rounded-md border border-white/20 shadow-md group-hover:scale-110 transition-transform">
            ${truck.truckId}
          </div>
        </div>
      `

      const icon = L.divIcon({
        className: 'custom-fleet-truck-marker',
        html: markerHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      })

      const marker = L.marker(coords, { icon })
      marker.on('click', () => {
        setInternalSelectedId(truck.id)
        if (onSelectTruck) {
          onSelectTruck(truck)
        }
      })

      marker.addTo(markersLayerRef.current)
    })

    if (!selectedTruckId && filtered.length > 0) {
      const bounds = L.latLngBounds(
        filtered.map((truck) => truck.coords || [truck.lat || 24.7136, truck.lng || 46.6753])
      )
      mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 7, animate: false })
    }
  }, [fleetMarkers, statusFilter, selectedTruckId, onSelectTruck])

  // Fly to target truck whenever selectedTruckId changes (e.g. from "عرض على الخريطة" click in table)
  useEffect(() => {
    if (!selectedTruckId || !mapInstanceRef.current) return

    const target = fleetMarkers.find(
      (t) => t.id === selectedTruckId || t.truckId === selectedTruckId
    )
    if (target) {
      const coords = target.coords || [target.lat || 24.7136, target.lng || 46.6753]
      mapInstanceRef.current.flyTo(coords, 9, {
        duration: 1.2,
        easeLinearity: 0.25
      })
    }
  }, [fleetMarkers, selectedTruckId])

  // Robust Fullscreen Handler
  const handleToggleFullscreen = async () => {
    const elem = rootRef.current
    if (!elem) return

    const isCurrentlyFullscreen = !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    )

    if (!isCurrentlyFullscreen && !isExpandedFallback) {
      try {
        if (elem.requestFullscreen) {
          await elem.requestFullscreen()
        } else if (elem.webkitRequestFullscreen) {
          await elem.webkitRequestFullscreen()
        } else if (elem.mozRequestFullScreen) {
          await elem.mozRequestFullScreen()
        } else if (elem.msRequestFullscreen) {
          await elem.msRequestFullscreen()
        } else {
          setIsExpandedFallback(true)
        }
        const enteredNative = !!(
          document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.mozFullScreenElement ||
          document.msFullscreenElement
        )
        if (!enteredNative) {
          setIsExpandedFallback(true)
        }
      } catch (err) {
        console.warn('Native requestFullscreen denied, falling back to window expansion:', err)
        setIsExpandedFallback(true)
      }
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 150)
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 350)
    } else {
      if (isCurrentlyFullscreen) {
        try {
          if (document.exitFullscreen) {
            await document.exitFullscreen()
          } else if (document.webkitExitFullscreen) {
            await document.webkitExitFullscreen()
          } else if (document.mozCancelFullScreen) {
            await document.mozCancelFullScreen()
          } else if (document.msExitFullscreen) {
            await document.msExitFullscreen()
          }
        } catch (err) {
          console.warn('Error exiting fullscreen:', err)
        }
      }
      setIsExpandedFallback(false)
      setIsFullscreen(false)
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 150)
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 350)
    }
  }

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn()
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut()
  const handleReset = () => {
    if (mapInstanceRef.current && fleetMarkers.length > 0) {
      const bounds = L.latLngBounds(
        fleetMarkers.map((truck) => truck.coords || [truck.lat || 24.7136, truck.lng || 46.6753])
      )
      mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 7, animate: true })
    } else {
      mapInstanceRef.current?.setView([25.0, 45.2], 5.5)
    }
  }

  const isAnyFullscreen = isFullscreen || isExpandedFallback

  useEffect(() => {
    const t1 = setTimeout(() => mapInstanceRef.current?.invalidateSize(), 120)
    const t2 = setTimeout(() => mapInstanceRef.current?.invalidateSize(), 350)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [isAnyFullscreen])

  return (
    <div
      ref={rootRef}
      id="meynaa-real-fleet-map-container"
      className={`overflow-hidden select-none font-almarai transition-all duration-200 ${
        isAnyFullscreen
          ? 'fixed inset-0 z-[99999] w-screen h-screen bg-[#081829] rounded-none border-none shadow-none'
          : 'relative w-full h-[380px] sm:h-[420px] rounded-2xl border border-gray-100 shadow-sm'
      }`}
    >
      {/* Map Leaflet Container */}
      <div ref={mapContainerRef} className="w-full h-full z-0 bg-[#0A2540]" />

      {/* Top Controls Bar */}
      <div className="absolute top-3 inset-x-3 z-10 flex flex-wrap items-center justify-between gap-2 max-w-full pointer-events-none" dir="rtl">
        {/* Live Tracking Header Badge */}
        <div className="bg-[#011222]/90 backdrop-blur-md text-white px-3 py-1.5 rounded-xl border border-white/10 shadow-lg flex items-center gap-2 pointer-events-auto">
          <Radio className="w-3.5 h-3.5 text-[#009F65] animate-pulse" />
          <span className="text-[11px] font-bold">التتبع المباشر لأسطول الشاحنات GPS</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
        </div>

        {/* Theme, Highway & Fullscreen Controls */}
        <div className="flex items-center gap-1.5 bg-[#011222]/90 backdrop-blur-md p-1 rounded-xl border border-white/10 shadow-lg pointer-events-auto">
          {Object.entries(MAP_THEMES).map(([key, theme]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCurrentTheme(key)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                currentTheme === key
                  ? 'bg-[#FB8731] text-white shadow-xs'
                  : 'text-gray-300 hover:text-white hover:bg-white/10'
              }`}
            >
              {theme.label}
            </button>
          ))}

          <div className="w-[1px] h-3.5 bg-white/20 mx-0.5"></div>

          {/* Toggle Highway Corridors */}
          <button
            type="button"
            onClick={() => setShowHighways(!showHighways)}
            className={`p-1 rounded-lg text-xs transition-colors cursor-pointer ${
              showHighways ? 'text-[#00E5FF]' : 'text-gray-400 hover:text-white'
            }`}
            aria-label="إظهار مسارات الطرق"
            title={showHighways ? 'إخفاء مسارات الطرق السريعة' : 'إظهار مسارات الطرق'}
          >
            <Navigation className="w-3.5 h-3.5" />
          </button>

          {/* Reset View */}
          <button
            type="button"
            onClick={handleReset}
            className="p-1 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 text-xs transition-colors cursor-pointer"
            title="إعادة ضبط زاوية الخريطة"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="p-1 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 text-xs transition-colors cursor-pointer"
            title={isAnyFullscreen ? 'تصغير الشاشة (ESC)' : 'تكبير ملء الشاشة'}
          >
            {isAnyFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-[#FB8731]" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Floating Map Filter Card (Top Right inside map) matching user's design */}
      <div className="absolute top-14 right-3 z-10 bg-[#011222]/90 backdrop-blur-md border border-white/20 rounded-2xl p-3 text-right text-xs shadow-xl min-w-[155px] pointer-events-auto" dir="rtl">
        <div className="font-black text-white pb-1.5 border-b border-white/10 mb-2 flex items-center justify-between">
          <span>فلترة الشاحنات</span>
          <span className="text-[10px] text-gray-400 font-mono">({fleetMarkers.length})</span>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => handleStatusFilterChange('all')}
            className={`w-full flex items-center justify-between p-1 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'all' ? 'bg-white/20 text-white font-bold' : 'text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="text-[11px]">جميع الشاحنات ({fleetMarkers.length})</span>
            <span className="w-2 h-2 rounded-full bg-white/70" />
          </button>

          <button
            type="button"
            onClick={() => handleStatusFilterChange(statusFilter === 'متحركة' ? 'all' : 'متحركة')}
            className={`w-full flex items-center justify-between p-1 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'متحركة' ? 'bg-white/20 text-white font-bold' : 'text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="text-[11px]">متحركة ({movingCount})</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#009F65]" />
          </button>

          <button
            type="button"
            onClick={() => handleStatusFilterChange(statusFilter === 'بانتظار التفتيش الجمركي' ? 'all' : 'بانتظار التفتيش الجمركي')}
            className={`w-full flex items-center justify-between p-1 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'بانتظار التفتيش الجمركي' ? 'bg-white/20 text-white font-bold' : 'text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="text-[11px]">تفتيش جمركي ({customsCount})</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#FB8731]" />
          </button>

          <button
            type="button"
            onClick={() => handleStatusFilterChange(statusFilter === 'استراحة نظامية' ? 'all' : 'استراحة نظامية')}
            className={`w-full flex items-center justify-between p-1 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'استراحة نظامية' ? 'bg-white/20 text-white font-bold' : 'text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="text-[11px]">استراحة نظامية ({restCount})</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
          </button>

          <button
            type="button"
            onClick={() => handleStatusFilterChange(statusFilter === 'معطلة' ? 'all' : 'معطلة')}
            className={`w-full flex items-center justify-between p-1 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'معطلة' ? 'bg-white/20 text-white font-bold' : 'text-white/70 hover:bg-white/10'
            }`}
          >
            <span className="text-[11px]">معطلة ({breakdownCount})</span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
          </button>
        </div>
      </div>

      {/* Floating Zoom Controls (+ / -) */}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1 pointer-events-auto">
        <button
          type="button"
          onClick={handleZoomIn}
          className="w-7 h-7 rounded-lg bg-[#011222]/90 hover:bg-[#011222] text-white flex items-center justify-center border border-white/10 shadow-md text-xs cursor-pointer active:scale-95 transition-transform"
          title="تكبير الخريطة"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          className="w-7 h-7 rounded-lg bg-[#011222]/90 hover:bg-[#011222] text-white flex items-center justify-center border border-white/10 shadow-md text-xs cursor-pointer active:scale-95 transition-transform"
          title="تصغير الخريطة"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Selected Truck Floating Info Card */}
      {activeTruck && (
        <div
          className="absolute bottom-3 left-3 right-12 z-20 bg-[#011222]/95 backdrop-blur-md rounded-xl p-3 border border-white/15 text-white text-right shadow-2xl animate-fade-in flex items-center justify-between gap-3 pointer-events-auto"
          dir="rtl"
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
              style={{ backgroundColor: activeTruck.statusColor }}
            >
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-black font-mono">{activeTruck.truckId}</h4>
                {(activeTruck.plateNumber && activeTruck.plateNumber !== '-' && activeTruck.plateNumber !== 'غير متاح'
                  ? activeTruck.plateNumber
                  : activeTruck.vehicleModel) && (
                  <span className="text-[10px] text-gray-300 font-mono">
                    (
                    {activeTruck.plateNumber && activeTruck.plateNumber !== '-' && activeTruck.plateNumber !== 'غير متاح'
                      ? activeTruck.plateNumber
                      : activeTruck.vehicleModel}
                    )
                  </span>
                )}
                <span
                  className="px-2 py-0.5 rounded-full text-[9px] font-bold"
                  style={{
                    backgroundColor: `${activeTruck.statusColor}25`,
                    color: activeTruck.statusColor
                  }}
                >
                  {activeTruck.status}
                </span>
                {activeTruck.hasAlert && (
                  <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-red-500/20 text-red-400 border border-red-500/30 flex items-center gap-1">
                    <AlertTriangle className="w-2.5 h-2.5" />
                    <span>{activeTruck.alertText}</span>
                  </span>
                )}
              </div>
              <div className="text-[10px] text-gray-400 mt-0.5 flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3 text-[#FB8731]" />
                  <span className="text-white font-medium">{activeTruck.driver}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3 h-3 text-sky-400" />
                  <span className="font-mono text-gray-300" dir="ltr">{activeTruck.driverPhone || 'غير متاح'}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Gauge className="w-3 h-3 text-emerald-400" />
                  <span className="font-mono text-white">
                    {activeTruck.speedValue != null ? `${activeTruck.speedValue} كم/س` : activeTruck.speed}
                  </span>
                </span>
                <span>المسار: <strong className="text-white">{activeTruck.route}</strong></span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setInternalSelectedId(null)
              if (onSelectTruck) onSelectTruck(null)
            }}
            className="text-[10px] bg-white/10 hover:bg-white/20 text-white px-2.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer shrink-0"
          >
            إغلاق
          </button>
        </div>
      )}
    </div>
  )
}
