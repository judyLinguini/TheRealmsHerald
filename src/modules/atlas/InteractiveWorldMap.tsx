import { useRef, useState } from 'react';
import {
  Castle,
  Compass,
  EyeOff,
  Flag,
  Flame,
  Landmark,
  Layers,
  MapPin as MapPinIcon,
  ShieldAlert,
  Tent,
} from 'lucide-react';
import type { ComputedDisputedZone } from '@core/world/polygonGeometry';
import {
  computePolygonCentroid,
  formatPolygonPointsAttr,
  isTerritoryMarkedConflict,
  type MapPin,
  type MapPinKind,
  type MapPoint,
  type MapTerritory,
  type WorldKingdom,
  type WorldMapLayer,
} from '@core/world/worldAtlas';

export type MapInteractionMode = 'inspect' | 'add_pin' | 'draw_territory';

interface InteractiveWorldMapProps {
  readonly map: WorldMapLayer;
  readonly kingdoms: readonly WorldKingdom[];
  readonly disputedZones: readonly ComputedDisputedZone[];
  readonly mode: MapInteractionMode;
  readonly zoom: number;
  readonly pan: { readonly x: number; readonly y: number };
  readonly showSecretPins: boolean;
  readonly selectedPinId: string | null;
  readonly selectedTerritoryId: string | null;
  readonly draftPoints: readonly MapPoint[];
  readonly onPanChange: (nextPan: { readonly x: number; readonly y: number }) => void;
  readonly onZoomStep: (delta: number) => void;
  readonly onCanvasClick: (point: MapPoint) => void;
  readonly onSelectPin: (pinId: string) => void;
  readonly onSelectTerritory: (territoryId: string) => void;
  readonly onOpenLinkedMap: (mapId: string) => void;
}

const PIN_ICONS: Record<MapPinKind, typeof MapPinIcon> = {
  city: Landmark,
  fortress: Castle,
  ruin: Compass,
  landmark: Flag,
  camp: Tent,
  secret: EyeOff,
};

function getKingdomColor(kingdomId: string, kingdoms: readonly WorldKingdom[], fallback: string): string {
  return kingdoms.find((k) => k.id === kingdomId)?.color ?? fallback;
}

export function InteractiveWorldMap({
  map,
  kingdoms,
  disputedZones,
  mode,
  zoom,
  pan,
  showSecretPins,
  selectedPinId,
  selectedTerritoryId,
  draftPoints,
  onPanChange,
  onZoomStep,
  onCanvasClick,
  onSelectPin,
  onSelectTerritory,
  onOpenLinkedMap,
}: InteractiveWorldMapProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{
    readonly startX: number;
    readonly startY: number;
    readonly panX: number;
    readonly panY: number;
  } | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    if (mode !== 'inspect') return;
    const target = event.target as HTMLElement;
    if (target.closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOriginRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsPanning(true);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    const origin = dragOriginRef.current;
    if (!origin) return;
    onPanChange({
      x: Math.round(origin.panX + (event.clientX - origin.startX)),
      y: Math.round(origin.panY + (event.clientY - origin.startY)),
    });
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>): void {
    if (!dragOriginRef.current) return;
    dragOriginRef.current = null;
    setIsPanning(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>): void {
    event.preventDefault();
    onZoomStep(event.deltaY < 0 ? 0.2 : -0.2);
  }

  function handleBoardClick(event: React.MouseEvent<HTMLDivElement>): void {
    if (mode === 'inspect' || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    onCanvasClick({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
  }

  const visiblePins = showSecretPins
    ? map.pins
    : map.pins.filter((pin) => pin.isPublic && pin.kind !== 'secret');

  const markerScale = Number((1 / Math.max(0.75, Math.sqrt(zoom))).toFixed(3));
  const viewportCursor =
    mode !== 'inspect' ? 'cursor-crosshair' : isPanning ? 'cursor-grabbing' : 'cursor-grab';

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      className={`relative flex h-[calc(100vh-11rem)] min-h-[520px] w-full items-center justify-center overflow-hidden bg-[#141210] select-none ${viewportCursor}`}
    >
      <div
        ref={boardRef}
        onClick={handleBoardClick}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className="relative aspect-[16/10] w-[92%] max-w-[1100px] overflow-hidden rounded-md border border-[var(--ui-border-strong)] bg-[#1f1b16] shadow-2xl"
      >
        {/* Background Map Image or Cartographic Grid */}
        {map.imageUrl ? (
          <img
            src={map.imageUrl}
            alt={map.title}
            draggable={false}
            className="pointer-events-none h-full w-full object-contain"
          />
        ) : (
          <div
            className="pointer-events-none h-full w-full"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 45%, rgba(194, 138, 58, 0.14), rgba(18, 16, 13, 0.92)), linear-gradient(rgba(194, 138, 58, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(194, 138, 58, 0.08) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 40px 40px, 40px 40px',
            }}
          />
        )}

        {/* Territories, Conflict Areas & Auto-Detected Disputed Overlaps SVG */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <pattern
              id="trh-auto-dispute-hatch"
              width="2.6"
              height="2.6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2="2.6" stroke="#f0a83c" strokeWidth="0.95" strokeOpacity="0.82" />
            </pattern>
            <pattern
              id="trh-conflict-hatch"
              width="3.0"
              height="3.0"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-45)"
            >
              <line x1="0" y1="0" x2="0" y2="3.0" stroke="#e0524c" strokeWidth="1.05" strokeOpacity="0.78" />
            </pattern>
          </defs>

          {map.territories.map((territory) => (
            <TerritoryPolygonSvg
              key={territory.id}
              territory={territory}
              color={getKingdomColor(territory.kingdomId, kingdoms, territory.color)}
              isSelected={selectedTerritoryId === territory.id}
              interactive={mode === 'inspect'}
              onSelect={() => onSelectTerritory(territory.id)}
              onDoubleClick={() => {
                if (territory.linkedMapId) {
                  onOpenLinkedMap(territory.linkedMapId);
                }
              }}
            />
          ))}

          {/* Automatically computed Kingdom overlap disputed territories */}
          {disputedZones.map((zone) => (
            <g key={zone.id} className="pointer-events-none">
              {zone.polygons.map((poly, idx) => (
                <polygon
                  key={`${zone.id}-${idx}`}
                  points={formatPolygonPointsAttr(poly)}
                  fill="url(#trh-auto-dispute-hatch)"
                  fillOpacity="0.92"
                  stroke="#f0a83c"
                  strokeWidth="0.55"
                  strokeDasharray="1.4 0.9"
                />
              ))}
            </g>
          ))}

          {draftPoints.length >= 2 && (
            <polyline
              points={formatPolygonPointsAttr(draftPoints)}
              fill={draftPoints.length >= 3 ? 'rgba(194, 138, 58, 0.22)' : 'none'}
              stroke="#e0a952"
              strokeWidth="0.5"
              strokeDasharray="1.4 0.8"
            />
          )}
          {draftPoints.map((pt, idx) => (
            <circle
              key={`${pt.x}-${pt.y}-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r="0.75"
              fill="#e0a952"
              stroke="#141210"
              strokeWidth="0.22"
            />
          ))}
        </svg>

        {/* Territory & Conflict Labels */}
        {map.territories.map((territory) => {
          const center = computePolygonCentroid(territory.points);
          const conflict = isTerritoryMarkedConflict(territory);
          return (
            <button
              key={`lbl-${territory.id}`}
              type="button"
              onClick={(e) => {
                if (mode !== 'inspect') return;
                e.stopPropagation();
                onSelectTerritory(territory.id);
              }}
              onDoubleClick={(e) => {
                if (mode !== 'inspect' || !territory.linkedMapId) return;
                e.stopPropagation();
                onOpenLinkedMap(territory.linkedMapId);
              }}
              style={{
                left: `${center.x}%`,
                top: `${center.y}%`,
                transform: `translate(-50%, -50%) scale(${markerScale})`,
              }}
              className={`absolute whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-semibold tracking-wide shadow ${
                conflict
                  ? 'border border-[#e0524c] bg-[#2f1312]/90 text-[#f8b8b4]'
                  : 'border border-[var(--ui-border-strong)] bg-[#171512]/85 text-[var(--ui-text)]'
              }`}
            >
              {conflict && <Flame className="mr-1 inline h-3 w-3 text-[#e0524c]" strokeWidth={1.75} />}
              {territory.name}
              {territory.linkedMapId && (
                <Layers
                  className="ml-1 inline h-3 w-3 text-[var(--ui-accent)]"
                  strokeWidth={1.75}
                />
              )}
            </button>
          );
        })}

        {/* Auto-Computed Disputed Territory Overlap Badges */}
        {disputedZones.map((zone) => (
          <div
            key={`disp-lbl-${zone.id}`}
            style={{
              left: `${zone.centroid.x}%`,
              top: `${zone.centroid.y}%`,
              transform: `translate(-50%, -50%) scale(${markerScale})`,
            }}
            className="pointer-events-none absolute whitespace-nowrap rounded border border-dashed border-[#f0a83c] bg-[#261c0f]/92 px-2 py-0.5 text-[10px] font-semibold text-[#f5ca7d] shadow"
          >
            <ShieldAlert className="mr-1 inline h-3 w-3 text-[#f0a83c]" strokeWidth={1.75} />
            Disputa: {zone.kingdomNames[0]} ↔ {zone.kingdomNames[1]}
          </div>
        ))}

        {/* Interactive Location Pins */}
        {visiblePins.map((pin) => (
          <MapPinMarker
            key={pin.id}
            pin={pin}
            color={getKingdomColor(pin.kingdomId, kingdoms, '#c28a3a')}
            markerScale={markerScale}
            isSelected={selectedPinId === pin.id}
            interactive={mode === 'inspect'}
            onSelect={() => onSelectPin(pin.id)}
          />
        ))}
      </div>

      {/* Subtle cartographic pan/zoom hint */}
      <div className="pointer-events-none absolute right-3 bottom-3 rounded border border-[var(--ui-border)] bg-[#141210]/85 px-2.5 py-1 font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
        {mode === 'inspect'
          ? 'Arrastra para desplazar · Rueda para zoom · Doble clic en área con submapa'
          : mode === 'add_pin'
            ? 'Haz clic sobre el mapa para colocar el pin'
            : 'Haz clic en el mapa para trazar los vértices del área'}
      </div>
    </div>
  );
}

function TerritoryPolygonSvg({
  territory,
  color,
  isSelected,
  interactive,
  onSelect,
  onDoubleClick,
}: {
  readonly territory: MapTerritory;
  readonly color: string;
  readonly isSelected: boolean;
  readonly interactive: boolean;
  readonly onSelect: () => void;
  readonly onDoubleClick: () => void;
}) {
  const conflict = isTerritoryMarkedConflict(territory);
  return (
    <g className={interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}>
      <polygon
        points={formatPolygonPointsAttr(territory.points)}
        fill={conflict ? 'url(#trh-conflict-hatch)' : color}
        fillOpacity={conflict ? 0.88 : isSelected ? 0.34 : 0.22}
        stroke={conflict ? '#e0524c' : color}
        strokeWidth={isSelected ? '0.85' : '0.45'}
        strokeDasharray={conflict ? '1.6 1.0' : undefined}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
        onDoubleClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onDoubleClick();
        }}
      />
    </g>
  );
}

function MapPinMarker({
  pin,
  color,
  markerScale,
  isSelected,
  interactive,
  onSelect,
}: {
  readonly pin: MapPin;
  readonly color: string;
  readonly markerScale: number;
  readonly isSelected: boolean;
  readonly interactive: boolean;
  readonly onSelect: () => void;
}) {
  const Icon = PIN_ICONS[pin.kind];
  return (
    <button
      type="button"
      onClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onSelect();
      }}
      style={{
        left: `${pin.x}%`,
        top: `${pin.y}%`,
        transform: `translate(-50%, -100%) scale(${markerScale})`,
        transformOrigin: 'bottom center',
      }}
      className={`group absolute flex flex-col items-center ${
        interactive ? 'cursor-pointer' : 'pointer-events-none'
      }`}
    >
      <span
        style={{ borderColor: isSelected ? '#e8b96a' : color }}
        className={`flex h-7 w-7 items-center justify-center rounded-full border-2 bg-[#171512]/90 shadow-lg transition-transform duration-250 ${
          isSelected ? 'scale-110 text-[#e8b96a]' : 'text-[var(--ui-text)] group-hover:scale-105'
        }`}
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
      </span>
      <span className="mt-1 whitespace-nowrap rounded bg-[#141210]/90 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ui-text)] shadow">
        {pin.label}
      </span>
    </button>
  );
}
