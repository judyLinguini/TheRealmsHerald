import {
  ArrowRight,
  Check,
  Flame,
  Layers,
  MapPin as MapPinIcon,
  MousePointer2,
  Pentagon,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { ComputedDisputedZone } from '@core/world/polygonGeometry';
import {
  isTerritoryMarkedConflict,
  type MapPin,
  type MapPinKind,
  type MapPoint,
  type MapSymbolIconKey,
  type MapTerritory,
  type WorldAtlasState,
  type WorldMapLayer,
} from '@core/world/worldAtlas';
import {
  ALL_MAP_PIN_KINDS,
  ALL_MAP_SYMBOL_KEYS,
  ATLAS_SYMBOL_LABELS,
  MAP_PIN_KIND_LABELS,
} from './atlasSymbolRegistry';
import type { MapInteractionMode } from './InteractiveWorldMap';

interface AtlasSidebarContentProps {
  readonly activeTab: 'map' | 'kingdoms' | 'factions';
  readonly atlas: WorldAtlasState;
  readonly activeMap: WorldMapLayer;
  readonly allMaps: readonly WorldMapLayer[];
  readonly disputedZones: readonly ComputedDisputedZone[];
  readonly mapMode: MapInteractionMode;
  readonly draftPoints: readonly MapPoint[];
  readonly newTerritoryName: string;
  readonly newTerritoryKingdomId: string;
  readonly newTerritoryConflict: boolean;
  readonly selectedPin: MapPin | null;
  readonly selectedTerritory: MapTerritory | null;
  readonly onChangeMode: (mode: MapInteractionMode) => void;
  readonly onTerritoryNameChange: (val: string) => void;
  readonly onTerritoryKingdomChange: (val: string) => void;
  readonly onTerritoryConflictChange: (val: boolean) => void;
  readonly onFinishTerritory: () => void;
  readonly onCancelTerritory: () => void;
  readonly onUpdatePin: (patch: Partial<MapPin>) => void;
  readonly onDeletePin: () => void;
  readonly onCreateChildMapForPin: (pin: MapPin) => void;
  readonly onUpdateTerritory: (patch: Partial<MapTerritory>) => void;
  readonly onDeleteTerritory: () => void;
  readonly onCreateChildMap: (territory: MapTerritory) => void;
  readonly onNavigateMap: (mapId: string) => void;
}

export function AtlasSidebarContent(props: AtlasSidebarContentProps) {
  if (props.activeTab !== 'map') {
    return (
      <div className="space-y-3 text-xs text-[var(--ui-text-secondary)]">
        <p>
          <strong>Jerarquía opcional en Atlas:</strong> puedes administrar Reinos y Facciones aquí o
          crearlos al vuelo desde <em>Caras en la Multitud</em>, <em>La Voz del Pueblo</em> o{' '}
          <em>Crónicas del Tiempo</em>.
        </p>
        <div className="surface-recessed rounded p-3 font-mono-tech text-[11px]">
          <div>Reinos: {props.atlas.kingdoms.length}</div>
          <div>Facciones: {props.atlas.factions.length}</div>
          <div>Mapas en jerarquía: {props.allMaps.length}</div>
          <div>Pines en mapa activo: {props.activeMap.pins.length}</div>
          <div>Territorios en mapa activo: {props.activeMap.territories.length}</div>
        </div>
      </div>
    );
  }

  const availableSubmaps = props.allMaps.filter((m) => m.id !== props.activeMap.id);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5">
        <ModeButton
          active={props.mapMode === 'inspect'}
          label="Explorar"
          icon={<MousePointer2 className="h-3.5 w-3.5" />}
          onClick={() => props.onChangeMode('inspect')}
        />
        <ModeButton
          active={props.mapMode === 'add_pin'}
          label="+ Pin"
          icon={<MapPinIcon className="h-3.5 w-3.5" />}
          onClick={() => props.onChangeMode('add_pin')}
        />
        <ModeButton
          active={props.mapMode === 'draw_territory'}
          label="+ Área"
          icon={<Pentagon className="h-3.5 w-3.5" />}
          onClick={() => props.onChangeMode('draw_territory')}
        />
      </div>

      {props.disputedZones.length > 0 && (
        <div className="rounded border border-[#f0a83c]/45 bg-[#261c0f]/60 p-2.5 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-[#f5ca7d]">
            <ShieldAlert className="h-3.5 w-3.5 text-[#f0a83c]" />
            Territorios en disputa detectados ({props.disputedZones.length})
          </div>
          <ul className="mt-1.5 space-y-1 text-[10px] text-[var(--ui-text-secondary)]">
            {props.disputedZones.map((zone) => (
              <li key={zone.id}>
                • {zone.kingdomNames[0]} ↔ {zone.kingdomNames[1]}
              </li>
            ))}
          </ul>
        </div>
      )}

      {props.mapMode === 'draw_territory' && (
        <DrawTerritoryCard
          draftPointsCount={props.draftPoints.length}
          kingdoms={props.atlas.kingdoms}
          name={props.newTerritoryName}
          kingdomId={props.newTerritoryKingdomId}
          inConflict={props.newTerritoryConflict}
          onNameChange={props.onTerritoryNameChange}
          onKingdomChange={props.onTerritoryKingdomChange}
          onConflictChange={props.onTerritoryConflictChange}
          onFinish={props.onFinishTerritory}
          onCancel={props.onCancelTerritory}
        />
      )}

      {props.selectedPin && (
        <PinInspectorCard
          pin={props.selectedPin}
          kingdoms={props.atlas.kingdoms}
          availableSubmaps={availableSubmaps}
          onUpdate={props.onUpdatePin}
          onDelete={props.onDeletePin}
          onCreateChildMap={() => props.onCreateChildMapForPin(props.selectedPin!)}
          onOpenLinkedMap={props.onNavigateMap}
        />
      )}

      {props.selectedTerritory && (
        <TerritoryInspectorCard
          territory={props.selectedTerritory}
          kingdoms={props.atlas.kingdoms}
          availableSubmaps={availableSubmaps}
          onUpdate={props.onUpdateTerritory}
          onDelete={props.onDeleteTerritory}
          onCreateChildMap={() => props.onCreateChildMap(props.selectedTerritory!)}
          onOpenLinkedMap={props.onNavigateMap}
        />
      )}
    </div>
  );
}

function ModeButton({
  active,
  label,
  icon,
  onClick,
}: {
  readonly active: boolean;
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded border p-2 text-[11px] transition-colors duration-250 ${
        active
          ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)]'
          : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)]'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function DrawTerritoryCard(props: {
  readonly draftPointsCount: number;
  readonly kingdoms: WorldAtlasState['kingdoms'];
  readonly name: string;
  readonly kingdomId: string;
  readonly inConflict: boolean;
  readonly onNameChange: (val: string) => void;
  readonly onKingdomChange: (val: string) => void;
  readonly onConflictChange: (val: boolean) => void;
  readonly onFinish: () => void;
  readonly onCancel: () => void;
}) {
  return (
    <div className="surface-recessed space-y-2.5 rounded border border-[var(--ui-accent)]/50 p-3 text-xs">
      <div className="font-semibold text-[var(--ui-accent)]">
        Trazando polígono ({props.draftPointsCount} vértices)
      </div>
      <p className="text-[11px] text-[var(--ui-text-muted)]">
        Haz clic en el mapa para marcar vértices (mínimo 3). Superponer dominios de reinos distintos
        creará automáticamente un Territorio en Disputa.
      </p>
      <input
        type="text"
        value={props.name}
        onChange={(e) => props.onNameChange(e.target.value)}
        placeholder="Nombre del dominio o zona..."
        className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
      />
      <select
        value={props.kingdomId}
        onChange={(e) => props.onKingdomChange(e.target.value)}
        className="surface-recessed w-full rounded px-2 py-1.5 text-xs text-[var(--ui-text)]"
      >
        <option value="">Sin reino asignado</option>
        {props.kingdoms.map((k) => (
          <option key={k.id} value={k.id}>
            {k.name}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2 text-xs text-[var(--ui-text)]">
        <input
          type="checkbox"
          checked={props.inConflict}
          onChange={(e) => props.onConflictChange(e.target.checked)}
        />
        <Flame className="h-3.5 w-3.5 text-[#e0524c]" />
        Marcar como Área en conflicto
      </label>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={props.onFinish}
          className="btn-brass inline-flex flex-1 items-center justify-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold"
        >
          <Check className="h-3.5 w-3.5" />
          Cerrar área
        </button>
        <button type="button" onClick={props.onCancel} className="btn-slate rounded px-2.5 py-1.5 text-xs">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function SubmapLinkBox({
  linkedMapId,
  createLabel,
  availableSubmaps,
  onCreateChildMap,
  onOpenLinkedMap,
  onChangeLinkedMap,
}: {
  readonly linkedMapId: string;
  readonly createLabel: string;
  readonly availableSubmaps: readonly WorldMapLayer[];
  readonly onCreateChildMap: () => void;
  readonly onOpenLinkedMap: (mapId: string) => void;
  readonly onChangeLinkedMap: (mapId: string) => void;
}) {
  return (
    <div className="space-y-1.5 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2">
      <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
        <Layers className="h-3 w-3" />
        Navegación de Submapa
      </span>
      {linkedMapId ? (
        <button
          type="button"
          onClick={() => onOpenLinkedMap(linkedMapId)}
          className="btn-brass flex w-full items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold"
        >
          Entrar al submapa
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={onCreateChildMap}
          className="btn-slate flex w-full items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs"
        >
          <Layers className="h-3.5 w-3.5" />
          {createLabel}
        </button>
      )}

      {availableSubmaps.length > 0 && (
        <select
          aria-label="Vincular mapa existente"
          value={linkedMapId}
          onChange={(e) => onChangeLinkedMap(e.target.value)}
          className="surface-recessed w-full rounded px-2 py-1 text-[11px] text-[var(--ui-text-secondary)]"
        >
          <option value="">Sin submapa vinculado</option>
          {availableSubmaps.map((m) => (
            <option key={m.id} value={m.id}>
              Vincular: {m.title}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function PinInspectorCard({
  pin,
  kingdoms,
  availableSubmaps,
  onUpdate,
  onDelete,
  onCreateChildMap,
  onOpenLinkedMap,
}: {
  readonly pin: MapPin;
  readonly kingdoms: WorldAtlasState['kingdoms'];
  readonly availableSubmaps: readonly WorldMapLayer[];
  readonly onUpdate: (patch: Partial<MapPin>) => void;
  readonly onDelete: () => void;
  readonly onCreateChildMap: () => void;
  readonly onOpenLinkedMap: (mapId: string) => void;
}) {
  return (
    <div className="surface-recessed space-y-2.5 rounded p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
          Pin seleccionado
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
          aria-label="Eliminar pin"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <input
        type="text"
        value={pin.label}
        onChange={(e) => onUpdate({ label: e.target.value })}
        className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
      />
      <div className="grid grid-cols-2 gap-1.5">
        <select
          aria-label="Tipo de punto"
          value={pin.kind}
          onChange={(e) => onUpdate({ kind: e.target.value as MapPinKind })}
          className="surface-recessed rounded px-2 py-1 text-xs text-[var(--ui-text)]"
        >
          {ALL_MAP_PIN_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {MAP_PIN_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
        <select
          aria-label="Reino del punto"
          value={pin.kingdomId}
          onChange={(e) => onUpdate({ kingdomId: e.target.value })}
          className="surface-recessed rounded px-2 py-1 text-xs text-[var(--ui-text)]"
        >
          <option value="">Sin reino</option>
          {kingdoms.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name}
            </option>
          ))}
        </select>
      </div>

      <select
        aria-label="Símbolo individual del pin"
        value={pin.customIcon}
        onChange={(e) =>
          onUpdate({ customIcon: e.target.value as MapSymbolIconKey | '' })
        }
        className="surface-recessed w-full rounded px-2 py-1 text-[11px] text-[var(--ui-text-secondary)]"
      >
        <option value="">Símbolo: usar el configurado para {MAP_PIN_KIND_LABELS[pin.kind]}</option>
        {ALL_MAP_SYMBOL_KEYS.map((key) => (
          <option key={key} value={key}>
            Símbolo propio: {ATLAS_SYMBOL_LABELS[key]}
          </option>
        ))}
      </select>

      <SubmapLinkBox
        linkedMapId={pin.linkedMapId}
        createLabel="+ Crear submapa para este punto"
        availableSubmaps={availableSubmaps}
        onCreateChildMap={onCreateChildMap}
        onOpenLinkedMap={onOpenLinkedMap}
        onChangeLinkedMap={(linkedMapId) => onUpdate({ linkedMapId })}
      />

      <input
        type="text"
        value={pin.domainName}
        onChange={(e) => onUpdate({ domainName: e.target.value })}
        placeholder="Dominio / Región"
        className="surface-recessed w-full rounded px-2.5 py-1 text-xs text-[var(--ui-text)]"
      />
      <textarea
        rows={2}
        value={pin.description}
        onChange={(e) => onUpdate({ description: e.target.value })}
        placeholder="Descripción pública..."
        className="surface-recessed w-full rounded px-2.5 py-1 text-xs text-[var(--ui-text)]"
      />
      <label className="flex items-center gap-2 text-[11px] text-[var(--ui-text-secondary)]">
        <input
          type="checkbox"
          checked={pin.isPublic}
          onChange={(e) => onUpdate({ isPublic: e.target.checked })}
        />
        Visible en Segunda Pantalla
      </label>
    </div>
  );
}

function TerritoryInspectorCard({
  territory,
  kingdoms,
  availableSubmaps,
  onUpdate,
  onDelete,
  onCreateChildMap,
  onOpenLinkedMap,
}: {
  readonly territory: MapTerritory;
  readonly kingdoms: WorldAtlasState['kingdoms'];
  readonly availableSubmaps: readonly WorldMapLayer[];
  readonly onUpdate: (patch: Partial<MapTerritory>) => void;
  readonly onDelete: () => void;
  readonly onCreateChildMap: () => void;
  readonly onOpenLinkedMap: (mapId: string) => void;
}) {
  const isConflict = isTerritoryMarkedConflict(territory);

  return (
    <div className="surface-recessed space-y-2.5 rounded p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
          Área seleccionada
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
          aria-label="Eliminar área"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <input
        type="text"
        value={territory.name}
        onChange={(e) => onUpdate({ name: e.target.value })}
        className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
      />
      <select
        value={territory.kingdomId}
        onChange={(e) => onUpdate({ kingdomId: e.target.value })}
        className="surface-recessed w-full rounded px-2 py-1 text-xs text-[var(--ui-text)]"
      >
        <option value="">Sin reino (zona neutral)</option>
        {kingdoms.map((k) => (
          <option key={k.id} value={k.id}>
            Reino: {k.name}
          </option>
        ))}
      </select>

      <label className="flex items-center gap-2 text-[11px] text-[var(--ui-text)]">
        <input
          type="checkbox"
          checked={isConflict}
          onChange={(e) => onUpdate({ inConflict: e.target.checked, disputed: false })}
        />
        <Flame className="h-3.5 w-3.5 text-[#e0524c]" />
        Área en conflicto activo
      </label>

      <SubmapLinkBox
        linkedMapId={territory.linkedMapId}
        createLabel="+ Crear submapa para esta área"
        availableSubmaps={availableSubmaps}
        onCreateChildMap={onCreateChildMap}
        onOpenLinkedMap={onOpenLinkedMap}
        onChangeLinkedMap={(linkedMapId) => onUpdate({ linkedMapId })}
      />

      <textarea
        rows={2}
        value={territory.notes}
        onChange={(e) => onUpdate({ notes: e.target.value })}
        placeholder="Notas territoriales..."
        className="surface-recessed w-full rounded px-2.5 py-1 text-xs text-[var(--ui-text)]"
      />
    </div>
  );
}
