import { useRef } from 'react';
import { Castle, Compass, EyeOff, Flag, Landmark, MapPin as MapPinIcon, ShieldAlert, Tent } from 'lucide-react';
import {
  computePolygonCentroid,
  formatPolygonPointsAttr,
  type MapPin,
  type MapPinKind,
  type MapPoint,
  type MapTerritory,
  type WorldKingdom,
  type WorldMapState,
} from '@core/world/worldAtlas';

export type MapInteractionMode = 'inspect' | 'add_pin' | 'draw_territory';

interface InteractiveWorldMapProps {
  readonly map: WorldMapState;
  readonly kingdoms: readonly WorldKingdom[];
  readonly mode: MapInteractionMode;
  readonly zoom: number;
  readonly showSecretPins: boolean;
  readonly selectedPinId: string | null;
  readonly selectedTerritoryId: string | null;
  readonly draftPoints: readonly MapPoint[];
  readonly onCanvasClick: (point: MapPoint) => void;
  readonly onSelectPin: (pinId: string) => void;
  readonly onSelectTerritory: (territoryId: string) => void;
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
  mode,
  zoom,
  showSecretPins,
  selectedPinId,
  selectedTerritoryId,
  draftPoints,
  onCanvasClick,
  onSelectPin,
  onSelectTerritory,
}: InteractiveWorldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  function handlePointerClick(event: React.MouseEvent<HTMLDivElement>): void {
    if (mode === 'inspect' || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    onCanvasClick({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
  }

  const visiblePins = showSecretPins
    ? map.pins
    : map.pins.filter((pin) => pin.isPublic && pin.kind !== 'secret');

  const cursorClass = mode === 'inspect' ? 'cursor-default' : 'cursor-crosshair';

  return (
    <div className="flex justify-center p-4 lg:p-6">
      <div
        ref={containerRef}
        onClick={handlePointerClick}
        style={{ width: `${Math.round(920 * zoom)}px` }}
        className={`relative aspect-[16/10] max-w-none overflow-hidden rounded-md border border-[var(--ui-border-strong)] bg-[#1f1b16] shadow-2xl select-none ${cursorClass}`}
      >
        {/* Background Map Image or Cartographic Parchment Grid */}
        {map.imageUrl ? (
          <img
            src={map.imageUrl}
            alt={map.title}
            draggable={false}
            className="pointer-events-none h-full w-full object-cover"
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

        {/* Territories & Disputed Borders SVG Overlay */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <pattern
              id="trh-disputed-hatch"
              width="3.2"
              height="3.2"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2="3.2" stroke="#d9534f" strokeWidth="0.9" strokeOpacity="0.65" />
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
            />
          ))}

          {draftPoints.length >= 2 && (
            <polyline
              points={formatPolygonPointsAttr(draftPoints)}
              fill={draftPoints.length >= 3 ? 'rgba(194, 138, 58, 0.22)' : 'none'}
              stroke="#e0a952"
              strokeWidth="0.55"
              strokeDasharray="1.4 0.8"
            />
          )}
          {draftPoints.map((pt, idx) => (
            <circle
              key={`${pt.x}-${pt.y}-${idx}`}
              cx={pt.x}
              cy={pt.y}
              r="0.85"
              fill="#e0a952"
              stroke="#141210"
              strokeWidth="0.25"
            />
          ))}
        </svg>

        {/* Territory Labels */}
        {map.territories.map((territory) => {
          const center = computePolygonCentroid(territory.points);
          return (
            <button
              key={`lbl-${territory.id}`}
              type="button"
              onClick={(e) => {
                if (mode !== 'inspect') return;
                e.stopPropagation();
                onSelectTerritory(territory.id);
              }}
              style={{ left: `${center.x}%`, top: `${center.y}%` }}
              className={`-translate-x-1/2 -translate-y-1/2 absolute rounded px-2 py-0.5 text-[10px] font-semibold tracking-wide shadow ${
                territory.disputed
                  ? 'border border-dashed border-[#e06c65] bg-[#2a1514]/85 text-[#f6b8b5]'
                  : 'border border-[var(--ui-border-strong)] bg-[#171512]/80 text-[var(--ui-text)]'
              }`}
            >
              {territory.disputed && (
                <ShieldAlert className="mr-1 inline h-3 w-3 text-[#e06c65]" strokeWidth={1.75} />
              )}
              {territory.name}
            </button>
          );
        })}

        {/* Interactive Location Pins */}
        {visiblePins.map((pin) => (
          <MapPinMarker
            key={pin.id}
            pin={pin}
            color={getKingdomColor(pin.kingdomId, kingdoms, '#c28a3a')}
            isSelected={selectedPinId === pin.id}
            interactive={mode === 'inspect'}
            onSelect={() => onSelectPin(pin.id)}
          />
        ))}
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
}: {
  readonly territory: MapTerritory;
  readonly color: string;
  readonly isSelected: boolean;
  readonly interactive: boolean;
  readonly onSelect: () => void;
}) {
  return (
    <g className={interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}>
      <polygon
        points={formatPolygonPointsAttr(territory.points)}
        fill={territory.disputed ? 'url(#trh-disputed-hatch)' : color}
        fillOpacity={territory.disputed ? 0.85 : isSelected ? 0.34 : 0.22}
        stroke={territory.disputed ? '#e06c65' : color}
        strokeWidth={isSelected ? '0.85' : '0.45'}
        strokeDasharray={territory.disputed ? '1.8 1.2' : undefined}
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelect();
        }}
      />
    </g>
  );
}

function MapPinMarker({
  pin,
  color,
  isSelected,
  interactive,
  onSelect,
}: {
  readonly pin: MapPin;
  readonly color: string;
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
      style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
      className={`group -translate-x-1/2 -translate-y-full absolute flex flex-col items-center ${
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
