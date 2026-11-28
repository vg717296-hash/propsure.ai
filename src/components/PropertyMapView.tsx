import React, { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { MapPin, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { PropertyListing } from '../types/property';
import { formatCurrency } from '../utils/propertyMath';

interface PropertyMapViewProps {
  properties: PropertyListing[];
  mapsApiKey: string;
  quotaExceeded: boolean;
  onAnalyzeProperty: (property: PropertyListing) => void;
  onReserveProperty: (property: PropertyListing) => void;
}

function PropertyMarkerItem({
  property,
  isSelected,
  onSelect,
  onAnalyze,
  onReserve,
}: {
  property: PropertyListing;
  isSelected: boolean;
  onSelect: () => void;
  onAnalyze: () => void;
  onReserve: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const pinColors =
    property.aiScore >= 85
      ? { background: '#059669', borderColor: '#065f46', glyphColor: '#ffffff' }
      : property.aiScore >= 75
      ? { background: '#2563eb', borderColor: '#1e40af', glyphColor: '#ffffff' }
      : { background: '#d97706', borderColor: '#92400e', glyphColor: '#ffffff' };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: property.lat, lng: property.lng }}
        onClick={onSelect}
        title={`${property.title} (Score ${property.aiScore}/100)`}
      >
        <Pin
          background={pinColors.background}
          borderColor={pinColors.borderColor}
          glyphColor={pinColors.glyphColor}
          scale={isSelected ? 1.25 : 1.0}
          glyphText={String(property.aiScore)}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onSelect}>
          <div className="p-1 text-slate-900 space-y-2">
            <img
              src={property.imageUrls[0]}
              alt={property.title}
              referrerPolicy="no-referrer"
              className="w-full h-24 object-cover rounded"
            />
            <div>
              <p className="text-xs font-semibold text-slate-900 leading-snug">{property.title}</p>
              <p className="text-[11px] text-slate-600">{property.address}, {property.city}</p>
              <p className="text-xs font-bold text-emerald-700 mt-1">
                {formatCurrency(property.price, property.listingType)} · Score {property.aiScore}/100
              </p>
            </div>
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={onAnalyze}
                className="flex-1 px-2 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Analyze
              </button>
              {property.status === 'available' && (
                <button
                  type="button"
                  onClick={onReserve}
                  className="flex-1 px-2 py-1 text-[11px] font-semibold rounded bg-blue-600 text-white hover:bg-blue-700"
                >
                  Reserve
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function PropertyMapView({
  properties,
  mapsApiKey,
  quotaExceeded,
  onAnalyzeProperty,
  onReserveProperty,
}: PropertyMapViewProps) {
  const [filterType, setFilterType] = useState<'all' | 'sale' | 'rent' | 'heritage'>('all');
  const [selectedId, setSelectedId] = useState<string>(properties[0]?.id || '');

  const visibleProperties = useMemo(() => {
    return properties.filter((p) => {
      if (filterType === 'sale') return p.listingType === 'sale';
      if (filterType === 'rent') return p.listingType === 'rent';
      if (filterType === 'heritage') return p.propertyCategory === 'heritage';
      return true;
    });
  }, [properties, filterType]);

  const selectedProperty = useMemo(
    () => visibleProperties.find((p) => p.id === selectedId) || visibleProperties[0],
    [visibleProperties, selectedId]
  );

  const [cameraCenter, setCameraCenter] = useState<{ lat: number; lng: number }>({
    lat: selectedProperty?.lat || 37.0902,
    lng: selectedProperty?.lng || -95.7129,
  });
  const [cameraZoom, setCameraZoom] = useState<number>(4);

  useEffect(() => {
    if (selectedProperty) {
      setCameraCenter({ lat: selectedProperty.lat, lng: selectedProperty.lng });
    }
  }, [selectedProperty?.id]);

  const handleSelectFromList = (prop: PropertyListing) => {
    setSelectedId(prop.id);
    setCameraCenter({ lat: prop.lat, lng: prop.lng });
    setCameraZoom(12);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Interactive Estate & Score Map
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Locate properties across cities with color-coded PropSure AI score pins (85+ Emerald, 75–84 Blue, &lt;75 Amber).
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          {(
            [
              { id: 'all', label: 'All Estates' },
              { id: 'sale', label: 'For Sale' },
              { id: 'rent', label: 'For Rent' },
              { id: 'heritage', label: 'Heritage Living' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterType(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filterType === t.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Estate Selector Sidebar */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col max-h-[600px]">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {visibleProperties.length} Mapped Estates
            </span>
            <button
              type="button"
              onClick={() => setCameraZoom(4)}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Reset View
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto flex-1">
            {visibleProperties.map((prop) => {
              const active = selectedProperty?.id === prop.id;
              return (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => handleSelectFromList(prop)}
                  className={`w-full text-left p-4 flex gap-3 transition-colors ${
                    active
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <img
                    src={prop.imageUrls[0]}
                    alt={prop.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {prop.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {prop.city} · {prop.lat.toFixed(2)}, {prop.lng.toFixed(2)}
                    </p>
                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <span className="font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
                        {formatCurrency(prop.price, prop.listingType)}
                      </span>
                      <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                        Score {prop.aiScore}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Google Map Viewport (Explicit height prevents CF2 collapse) */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          {mapsApiKey && !quotaExceeded ? (
            <div className="w-full h-[500px] lg:h-[600px]" data-testid="google-map-container">
              <APIProvider apiKey={mapsApiKey} libraries={['marker']} language="en" region="US">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  center={cameraCenter}
                  zoom={cameraZoom}
                  onCameraChanged={(ev) => {
                    setCameraCenter(ev.detail.center);
                    setCameraZoom(ev.detail.zoom);
                  }}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  style={{ width: '100%', height: '100%' }}
                >
                  {visibleProperties.map((prop) => (
                    <PropertyMarkerItem
                      key={prop.id}
                      property={prop}
                      isSelected={selectedProperty?.id === prop.id}
                      onSelect={() => setSelectedId((prev) => (prev === prop.id ? '' : prop.id))}
                      onAnalyze={() => onAnalyzeProperty(prop)}
                      onReserve={() => onReserveProperty(prop)}
                    />
                  ))}
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <div className="w-full h-[500px] lg:h-[600px] flex flex-col items-center justify-center p-8 text-center bg-slate-50 dark:bg-slate-950">
              <MapPin className="w-8 h-8 text-emerald-600 mb-3" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {selectedProperty ? selectedProperty.title : 'Interactive Estate Coordinates'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 max-w-md">
                {selectedProperty
                  ? `${selectedProperty.address}, ${selectedProperty.city} (${selectedProperty.lat.toFixed(
                      4
                    )}, ${selectedProperty.lng.toFixed(4)})`
                  : 'Select an estate from the list to inspect its coordinates and score.'}
              </p>
              {selectedProperty && (
                <div className="flex items-center gap-3 mt-5">
                  <button
                    type="button"
                    onClick={() => onAnalyzeProperty(selectedProperty)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Analyze Estate</span>
                  </button>
                  {selectedProperty.status === 'available' && (
                    <button
                      type="button"
                      onClick={() => onReserveProperty(selectedProperty)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Reserve Escrow</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
