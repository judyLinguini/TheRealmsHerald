import { useRef, useState } from 'react';
import { Flame, Layers, ShieldAlert } from 'lucide-react';
import type { ComputedDisputedZone } from '@core/world/polygonGeometry';
import {
  computePolygonCentroid,
  formatPolygonPointsAttr,
  isTerritoryMarkedConflict,
  resolvePinSymbolIcon,
  type MapDisplaySettings,
  type MapPin,
  type MapPoint,
  type MapSymbolIconKey,
  type MapTerritory,
  type WorldKingdom,
  type WorldMapLayer,
} from '@core/world/worldAtlas';
import { ATLAS_SYMBOL_ICONS } from './atlasSymbolRegistry';

export type MapInteractionMode = 'inspect' | 'add_pin' | 'draw_territory';

interface InteractiveWorldMapProps {
  readonly map: WorldMapLayer;
  readonly kingdoms: readonly WorldKingdom[];
  readonly disputedZones: readonly ComputedDisputedZone[];
  readonly displaySettings: MapDisplaySettings;
  readonly symbolOverrides: Readonly<Record<string, MapSymbolIconKey>>;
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

function getKingdomColor(kingdomId: string, kingdoms: readonly WorldKingdom[], fallback: string): string {
  return kingdoms.find((k) => k.id === kingdomId)?.color ?? fallback;
}

export function InteractiveWorldMap({
  map,
  kingdoms,
  disputedZones,
  displaySettings,
  symbolOverrides,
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

  // Inverse-zoom compensation keeps symbols & labels at coherent screen size at any zoom level
  const invZoom = 1 / Math.max(0.5, zoom);
  const pinScale = Number((invZoom * displaySettings.pinScale).toFixed(4));
  const labelScale = Number((invZoom * displaySettings.labelScale).toFixed(4));
  const relativePinLabelScale = Number(
    (displaySettings.labelScale / Math.max(0.5, displaySettings.pinScale)).toFixed(3),
  );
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
              baseOpacity={displaySettings.territoryOpacity}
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

        {displaySettings.showTerritoryLabels &&
          map.territories.map((territory) => (
            <TerritoryLabelChip
              key={`lbl-${territory.id}`}
              territory={territory}
              labelScale={labelScale}
              displaySettings={displaySettings}
              interactive={mode === 'inspect'}
              onSelect={() => onSelectTerritory(territory.id)}
              onOpenLinkedMap={onOpenLinkedMap}
            />
          ))}

        {displaySettings.showTerritoryLabels &&
          disputedZones.map((zone) => (
            <div
              key={`disp-lbl-${zone.id}`}
              style={{
                left: `${zone.centroid.x}%`,
                top: `${zone.centroid.y}%`,
                transform: `translate(-50%, -50%) scale(${labelScale})`,
                opacity: displaySettings.labelOpacity,
                backgroundColor: `rgba(38, 28, 15, ${displaySettings.labelBgOpacity})`,
              }}
              className="pointer-events-none absolute whitespace-nowrap rounded border border-dashed border-[#f0a83c] px-2 py-0.5 text-[11px] font-semibold text-[#f5ca7d] shadow [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]"
            >
              <ShieldAlert className="mr-1 inline h-3 w-3 text-[#f0a83c]" strokeWidth={1.75} />
              Disputa: {zone.kingdomNames[0]} ↔ {zone.kingdomNames[1]}
            </div>
          ))}

        {visiblePins.map((pin) => (
          <MapPinMarker
            key={pin.id}
            pin={pin}
            iconKey={resolvePinSymbolIcon(pin, symbolOverrides)}
            color={getKingdomColor(pin.kingdomId, kingdoms, '#c28a3a')}
            pinScale={pinScale}
            relativeLabelScale={relativePinLabelScale}
            displaySettings={displaySettings}
            isSelected={selectedPinId === pin.id}
            interactive={mode === 'inspect'}
            onSelect={() => onSelectPin(pin.id)}
            onOpenLinkedMap={onOpenLinkedMap}
          />
        ))}
      </div>

      <div className="pointer-events-none absolute right-3 bottom-3 rounded border border-[var(--ui-border)] bg-[#141210]/85 px-2.5 py-1 font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
        {mode === 'inspect'
          ? 'Arrastra para desplazar · Rueda para zoom · Doble clic en pin o área con submapa'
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
  baseOpacity,
  isSelected,
  interactive,
  onSelect,
  onDoubleClick,
}: {
  readonly territory: MapTerritory;
  readonly color: string;
  readonly baseOpacity: number;
  readonly isSelected: boolean;
  readonly interactive: boolean;
  readonly onSelect: () => void;
  readonly onDoubleClick: () => void;
}) {
  const conflict = isTerritoryMarkedConflict(territory);
  const selectedOpacity = Math.min(0.75, baseOpacity + 0.14);
  return (
    <g className={interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}>
      <polygon
        points={formatPolygonPointsAttr(territory.points)}
        fill={conflict ? 'url(#trh-conflict-hatch)' : color}
        fillOpacity={conflict ? 0.88 : isSelected ? selectedOpacity : baseOpacity}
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

function TerritoryLabelChip({
  territory,
  labelScale,
  displaySettings,
  interactive,
  onSelect,
  onOpenLinkedMap,
}: {
  readonly territory: MapTerritory;
  readonly labelScale: number;
  readonly displaySettings: MapDisplaySettings;
  readonly interactive: boolean;
  readonly onSelect: () => void;
  readonly onOpenLinkedMap: (mapId: string) => void;
}) {
  const center = computePolygonCentroid(territory.points);
  const conflict = isTerritoryMarkedConflict(territory);
  const bg = conflict
    ? `rgba(47, 19, 18, ${displaySettings.labelBgOpacity})`
    : `rgba(23, 21, 18, ${displaySettings.labelBgOpacity})`;

  return (
    <button
      type="button"
      onClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        if (!interactive || !territory.linkedMapId) return;
        e.stopPropagation();
        onOpenLinkedMap(territory.linkedMapId);
      }}
      style={{
        left: `${center.x}%`,
        top: `${center.y}%`,
        transform: `translate(-50%, -50%) scale(${labelScale})`,
        opacity: displaySettings.labelOpacity,
        backgroundColor: bg,
      }}
      className={`absolute whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold tracking-wide shadow [text-shadow:0_1px_3px_rgba(0,0,0,0.9)] ${
        conflict
          ? 'border border-[#e0524c]/80 text-[#f8b8b4]'
          : 'border border-[var(--ui-border-strong)]/80 text-[var(--ui-text)]'
      }`}
    >
      {conflict && <Flame className="mr-1 inline h-3 w-3 text-[#e0524c]" strokeWidth={1.75} />}
      {territory.name}
      {territory.linkedMapId && (
        <Layers className="ml-1 inline h-3 w-3 text-[var(--ui-accent)]" strokeWidth={1.75} />
      )}
    </button>
  );
}

function MapPinMarker({
  pin,
  iconKey,
  color,
  pinScale,
  relativeLabelScale,
  displaySettings,
  isSelected,
  interactive,
  onSelect,
  onOpenLinkedMap,
}: {
  readonly pin: MapPin;
  readonly iconKey: MapSymbolIconKey;
  readonly color: string;
  readonly pinScale: number;
  readonly relativeLabelScale: number;
  readonly displaySettings: MapDisplaySettings;
  readonly isSelected: boolean;
  readonly interactive: boolean;
  readonly onSelect: () => void;
  readonly onOpenLinkedMap: (mapId: string) => void;
}) {
  const Icon = ATLAS_SYMBOL_ICONS[iconKey];
  return (
    <button
      type="button"
      onClick={(e) => {
        if (!interactive) return;
        e.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        if (!interactive || !pin.linkedMapId) return;
        e.stopPropagation();
        onOpenLinkedMap(pin.linkedMapId);
      }}
      style={{
        left: `${pin.x}%`,
        top: `${pin.y}%`,
        transform: `translate(-50%, -100%) scale(${pinScale})`,
        transformOrigin: 'bottom center',
      }}
      className={`group absolute flex flex-col items-center ${
        interactive ? 'cursor-pointer' : 'pointer-events-none'
      }`}
    >
      <span
        style={{ borderColor: isSelected ? '#e8b96a' : color }}
        className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 bg-[#171512]/92 shadow-lg transition-transform duration-200 ${
          isSelected ? 'scale-110 text-[#e8b96a]' : 'text-[var(--ui-text)] group-hover:scale-105'
        }`}
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        {pin.linkedMapId && (
          <span
            title="Tiene submapa vinculado (doble clic para entrar)"
            className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#141210] bg-[var(--ui-accent)] text-[#141210]"
          >
            <Layers className="h-2 w-2" strokeWidth={2.2} />
          </span>
        )}
      </span>
      {displaySettings.showPinLabels && (
        <span
          style={{
            opacity: displaySettings.labelOpacity,
            backgroundColor: `rgba(20, 18, 16, ${displaySettings.labelBgOpacity})`,
            transform: `scale(${relativeLabelScale})`,
            transformOrigin: 'top center',
          }}
          className="mt-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ui-text)] shadow [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]"
        >
          {pin.label}
        </span>
      )}
    </button>
  );
}
