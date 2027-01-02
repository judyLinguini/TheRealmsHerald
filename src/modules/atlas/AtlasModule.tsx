import { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  MapPin as MapPinIcon,
  MonitorPlay,
  MousePointer2,
  Pentagon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ActionLogEntry, Campaign } from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { readAndCompressImageFile } from '@core/storage/ImageAssetService';
import {
  buildPublicMapSummary,
  type MapPin,
  type MapPinKind,
  type MapPoint,
  type MapTerritory,
  type WorldAtlasState,
  type WorldFaction,
  type WorldKingdom,
} from '@core/world/worldAtlas';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { InteractiveWorldMap, type MapInteractionMode } from './InteractiveWorldMap';
import { FactionsPanel, KingdomsPanel } from './KingdomsFactionsPanels';

export interface AtlasModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

export default function AtlasModule({ campaign, locale, onSaveCampaign }: AtlasModuleProps) {
  const { notify } = useToast();
  const atlas = campaign.worldAtlas;

  const [activeTab, setActiveTab] = useState<'map' | 'kingdoms' | 'factions'>('map');
  const [mapMode, setMapMode] = useState<MapInteractionMode>('inspect');
  const [zoom, setZoom] = useState(1);
  const [showSecretPins, setShowSecretPins] = useState(true);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(atlas.map.pins[0]?.id ?? null);
  const [selectedTerritoryId, setSelectedTerritoryId] = useState<string | null>(null);

  const [draftPoints, setDraftPoints] = useState<MapPoint[]>([]);
  const [newTerritoryName, setNewTerritoryName] = useState('');
  const [newTerritoryKingdomId, setNewTerritoryKingdomId] = useState(atlas.kingdoms[0]?.id ?? '');
  const [newTerritoryDisputed, setNewTerritoryDisputed] = useState(false);

  const selectedPin = atlas.map.pins.find((p) => p.id === selectedPinId) ?? null;
  const selectedTerritory =
    atlas.map.territories.find((t) => t.id === selectedTerritoryId) ?? null;

  async function saveAtlas(nextAtlas: WorldAtlasState, summary: string): Promise<void> {
    const logEntry: ActionLogEntry = {
      id: `log-${Date.now()}`,
      sourceModule: 'atlas',
      action: 'world.atlas.updated',
      summary,
      impact: 'local',
      timestamp: new Date().toISOString(),
    };
    await onSaveCampaign(
      {
        ...campaign,
        worldAtlas: nextAtlas,
        actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'atlas',
    );
    eventBus.emit('world.atlas.updated', {
      campaignId: campaign.id,
      kingdomsCount: nextAtlas.kingdoms.length,
      factionsCount: nextAtlas.factions.length,
      pinsCount: nextAtlas.map.pins.length,
      territoriesCount: nextAtlas.map.territories.length,
    });
  }

  async function handleUploadMapImage(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImageFile(file, 1920, 0.86);
      await saveAtlas(
        { ...atlas, map: { ...atlas.map, imageUrl: dataUrl } },
        'Imagen de mapa del mundo cargada en IndexedDB.',
      );
      notify(pickLocale(locale, 'Mapa cargado y optimizado offline.', 'Map image loaded offline.'), 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo cargar la imagen del mapa.', 'error');
    }
  }

  async function handleCanvasClick(point: MapPoint): Promise<void> {
    if (mapMode === 'add_pin') {
      const newPin: MapPin = {
        id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: 'Nuevo Lugar',
        x: point.x,
        y: point.y,
        kind: 'landmark',
        kingdomId: atlas.kingdoms[0]?.id ?? '',
        domainName: '',
        description: '',
        gmNotes: '',
        isPublic: true,
        linkedEventId: '',
      };
      await saveAtlas(
        { ...atlas, map: { ...atlas.map, pins: [...atlas.map.pins, newPin] } },
        `Marcador "${newPin.label}" añadido al mapa.`,
      );
      setSelectedPinId(newPin.id);
      setSelectedTerritoryId(null);
      setMapMode('inspect');
      return;
    }

    if (mapMode === 'draw_territory') {
      setDraftPoints((prev) => [...prev, point]);
    }
  }

  async function handleFinishTerritory(): Promise<void> {
    if (draftPoints.length < 3 || !newTerritoryName.trim()) {
      notify('Marca al menos 3 vértices en el mapa y escribe un nombre.', 'error');
      return;
    }
    const kingdom = atlas.kingdoms.find((k) => k.id === newTerritoryKingdomId);
    const territory: MapTerritory = {
      id: `terr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: newTerritoryName.trim(),
      kingdomId: newTerritoryKingdomId,
      disputed: newTerritoryDisputed,
      contendingKingdomIds: newTerritoryDisputed
        ? atlas.kingdoms.slice(0, 2).map((k) => k.id)
        : [],
      color: newTerritoryDisputed ? '#b84a39' : kingdom?.color ?? '#c28a3a',
      points: [...draftPoints],
      notes: newTerritoryDisputed ? 'Frontera difusa o territorio en disputa.' : '',
      isPublic: true,
    };
    await saveAtlas(
      { ...atlas, map: { ...atlas.map, territories: [...atlas.map.territories, territory] } },
      `Territorio "${territory.name}" trazado en el mapa.`,
    );
    setDraftPoints([]);
    setNewTerritoryName('');
    setSelectedTerritoryId(territory.id);
    setSelectedPinId(null);
    setMapMode('inspect');
  }

  async function updateSelectedPin(patch: Partial<MapPin>): Promise<void> {
    if (!selectedPin) return;
    const nextPins = atlas.map.pins.map((p) => (p.id === selectedPin.id ? { ...p, ...patch } : p));
    await saveAtlas({ ...atlas, map: { ...atlas.map, pins: nextPins } }, `Pin "${selectedPin.label}" actualizado.`);
  }

  async function deleteSelectedPin(): Promise<void> {
    if (!selectedPin) return;
    const nextPins = atlas.map.pins.filter((p) => p.id !== selectedPin.id);
    await saveAtlas({ ...atlas, map: { ...atlas.map, pins: nextPins } }, `Pin "${selectedPin.label}" eliminado.`);
    setSelectedPinId(null);
  }

  async function updateSelectedTerritory(patch: Partial<MapTerritory>): Promise<void> {
    if (!selectedTerritory) return;
    const nextTerrs = atlas.map.territories.map((t) =>
      t.id === selectedTerritory.id ? { ...t, ...patch } : t,
    );
    await saveAtlas(
      { ...atlas, map: { ...atlas.map, territories: nextTerrs } },
      `Territorio "${selectedTerritory.name}" actualizado.`,
    );
  }

  async function deleteSelectedTerritory(): Promise<void> {
    if (!selectedTerritory) return;
    const nextTerrs = atlas.map.territories.filter((t) => t.id !== selectedTerritory.id);
    await saveAtlas(
      { ...atlas, map: { ...atlas.map, territories: nextTerrs } },
      `Territorio "${selectedTerritory.name}" eliminado.`,
    );
    setSelectedTerritoryId(null);
  }

  async function handleSaveKingdom(kingdom: WorldKingdom): Promise<void> {
    await saveAtlas(
      { ...atlas, kingdoms: [...atlas.kingdoms, kingdom] },
      `Reino "${kingdom.name}" registrado en el Atlas.`,
    );
    notify(`Reino "${kingdom.name}" registrado.`, 'success');
  }

  async function handleDeleteKingdom(kingdomId: string): Promise<void> {
    await saveAtlas(
      { ...atlas, kingdoms: atlas.kingdoms.filter((k) => k.id !== kingdomId) },
      'Reino eliminado del Atlas.',
    );
  }

  async function handleSaveFaction(faction: WorldFaction): Promise<void> {
    await saveAtlas(
      { ...atlas, factions: [...atlas.factions, faction] },
      `Facción "${faction.name}" registrada en el Atlas.`,
    );
    notify(`Facción "${faction.name}" registrada.`, 'success');
  }

  async function handleDeleteFaction(factionId: string): Promise<void> {
    await saveAtlas(
      { ...atlas, factions: atlas.factions.filter((f) => f.id !== factionId) },
      'Facción eliminada del Atlas.',
    );
  }

  function handleProjectPublicMap(): void {
    const safe = buildPublicMapSummary(atlas.map);
    const locationsText = safe.publicPins
      .map((p) => `*${p.label}*${p.domainName ? ` (${p.domainName})` : ''}: ${p.description || 'Lugar señalado'}`)
      .join('\n');
    const disputedText = safe.publicTerritories
      .filter((t) => t.disputed)
      .map((t) => `Frontera en disputa: *${t.name}* — ${t.notes}`)
      .join('\n');

    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: safe.title,
      subtitle: `${safe.publicPins.length} lugares públicos · ${safe.publicTerritories.length} territorios`,
      rawBody: [locationsText, disputedText].filter(Boolean).join('\n\n') || 'Mapa regional activo.',
      imageUrl: safe.imageUrl || undefined,
      themeClass: 'texture-clean font-royal',
    });
    notify('Mapa público proyectado en Segunda Pantalla (pines secretos ocultos).', 'success');
  }

  return (
    <ToolWorkspaceLayout
      stageClassName="surface-workbench"
      sidebarHeader={
        <div className="space-y-3 px-5 py-3.5">
          <div>
            <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
              Mundo Vivo · Jerarquía y Cartografía
            </span>
            <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
              {pickLocale(locale, 'Atlas y Mapa del Mundo', 'World Atlas & Map')}
            </h1>
          </div>

          <SegmentedTabs
            ariaLabel="Secciones del Atlas"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: 'map', label: 'Mapa' },
              { value: 'kingdoms', label: `Reinos (${atlas.kingdoms.length})` },
              { value: 'factions', label: `Facciones (${atlas.factions.length})` },
            ]}
          />
        </div>
      }
      sidebarBody={
        <AtlasSidebarContent
          activeTab={activeTab}
          atlas={atlas}
          mapMode={mapMode}
          draftPoints={draftPoints}
          newTerritoryName={newTerritoryName}
          newTerritoryKingdomId={newTerritoryKingdomId}
          newTerritoryDisputed={newTerritoryDisputed}
          selectedPin={selectedPin}
          selectedTerritory={selectedTerritory}
          onChangeMode={(next) => {
            setMapMode(next);
            if (next !== 'draw_territory') setDraftPoints([]);
          }}
          onTerritoryNameChange={setNewTerritoryName}
          onTerritoryKingdomChange={setNewTerritoryKingdomId}
          onTerritoryDisputedChange={setNewTerritoryDisputed}
          onFinishTerritory={() => void handleFinishTerritory()}
          onCancelTerritory={() => {
            setDraftPoints([]);
            setMapMode('inspect');
          }}
          onUpdatePin={(patch) => void updateSelectedPin(patch)}
          onDeletePin={() => void deleteSelectedPin()}
          onUpdateTerritory={(patch) => void updateSelectedTerritory(patch)}
          onDeleteTerritory={() => void deleteSelectedTerritory()}
        />
      }
      sidebarFooter={
        <div className="grid grid-cols-2 gap-2 p-3.5">
          <label className="btn-slate flex cursor-pointer items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium">
            <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
            Subir Mapa
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                void handleUploadMapImage(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={handleProjectPublicMap}
            className="btn-brass inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold"
          >
            <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
            Proyectar
          </button>
        </div>
      }
      stageToolbar={
        activeTab === 'map' ? (
          <>
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-xs text-[var(--ui-text-secondary)]">
                {atlas.map.title}
              </span>
              <button
                type="button"
                onClick={() => setShowSecretPins((prev) => !prev)}
                className="btn-slate inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
              >
                {showSecretPins ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                {showSecretPins ? 'Secretos visibles' : 'Solo público'}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                className="btn-slate rounded px-2 py-0.5 text-xs"
              >
                -
              </button>
              <span className="font-mono-tech w-11 text-center text-xs">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                className="btn-slate rounded px-2 py-0.5 text-xs"
              >
                +
              </button>
            </div>
          </>
        ) : undefined
      }
      stageContent={
        <div key={activeTab} className="animate-panel-reveal">
          {activeTab === 'map' && (
            <InteractiveWorldMap
              map={atlas.map}
              kingdoms={atlas.kingdoms}
              mode={mapMode}
              zoom={zoom}
              showSecretPins={showSecretPins}
              selectedPinId={selectedPinId}
              selectedTerritoryId={selectedTerritoryId}
              draftPoints={draftPoints}
              onCanvasClick={(pt) => void handleCanvasClick(pt)}
              onSelectPin={(id) => {
                setSelectedPinId(id);
                setSelectedTerritoryId(null);
              }}
              onSelectTerritory={(id) => {
                setSelectedTerritoryId(id);
                setSelectedPinId(null);
              }}
            />
          )}
          {activeTab === 'kingdoms' && (
            <KingdomsPanel
              kingdoms={atlas.kingdoms}
              factions={atlas.factions}
              locale={locale}
              onSaveKingdom={handleSaveKingdom}
              onDeleteKingdom={handleDeleteKingdom}
            />
          )}
          {activeTab === 'factions' && (
            <FactionsPanel
              kingdoms={atlas.kingdoms}
              factions={atlas.factions}
              locale={locale}
              onSaveFaction={handleSaveFaction}
              onDeleteFaction={handleDeleteFaction}
            />
          )}
        </div>
      }
    />
  );
}

function AtlasSidebarContent(props: {
  readonly activeTab: 'map' | 'kingdoms' | 'factions';
  readonly atlas: WorldAtlasState;
  readonly mapMode: MapInteractionMode;
  readonly draftPoints: readonly MapPoint[];
  readonly newTerritoryName: string;
  readonly newTerritoryKingdomId: string;
  readonly newTerritoryDisputed: boolean;
  readonly selectedPin: MapPin | null;
  readonly selectedTerritory: MapTerritory | null;
  readonly onChangeMode: (mode: MapInteractionMode) => void;
  readonly onTerritoryNameChange: (val: string) => void;
  readonly onTerritoryKingdomChange: (val: string) => void;
  readonly onTerritoryDisputedChange: (val: boolean) => void;
  readonly onFinishTerritory: () => void;
  readonly onCancelTerritory: () => void;
  readonly onUpdatePin: (patch: Partial<MapPin>) => void;
  readonly onDeletePin: () => void;
  readonly onUpdateTerritory: (patch: Partial<MapTerritory>) => void;
  readonly onDeleteTerritory: () => void;
}) {
  if (props.activeTab !== 'map') {
    return (
      <div className="space-y-3 text-xs text-[var(--ui-text-secondary)]">
        <p>
          <strong>Jerarquía activa:</strong> los Reinos se registran aquí, cada Facción pertenece al
          menos a 1 Reino, y cada PNJ en <em>Caras en la Multitud</em> se vincula al menos a 1
          Facción.
        </p>
        <div className="surface-recessed rounded p-3 font-mono-tech text-[11px]">
          <div>Reinos: {props.atlas.kingdoms.length}</div>
          <div>Facciones: {props.atlas.factions.length}</div>
          <div>Pines en mapa: {props.atlas.map.pins.length}</div>
          <div>Territorios: {props.atlas.map.territories.length}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => props.onChangeMode('inspect')}
          className={`flex flex-col items-center gap-1 rounded border p-2 text-[11px] ${
            props.mapMode === 'inspect'
              ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)]'
              : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)]'
          }`}
        >
          <MousePointer2 className="h-3.5 w-3.5" />
          Explorar
        </button>
        <button
          type="button"
          onClick={() => props.onChangeMode('add_pin')}
          className={`flex flex-col items-center gap-1 rounded border p-2 text-[11px] ${
            props.mapMode === 'add_pin'
              ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)]'
              : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)]'
          }`}
        >
          <MapPinIcon className="h-3.5 w-3.5" />
          + Pin
        </button>
        <button
          type="button"
          onClick={() => props.onChangeMode('draw_territory')}
          className={`flex flex-col items-center gap-1 rounded border p-2 text-[11px] ${
            props.mapMode === 'draw_territory'
              ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)]'
              : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)]'
          }`}
        >
          <Pentagon className="h-3.5 w-3.5" />
          + Área
        </button>
      </div>

      {props.mapMode === 'draw_territory' && (
        <div className="surface-recessed space-y-2.5 rounded border border-[var(--ui-accent)]/50 p-3 text-xs">
          <div className="font-semibold text-[var(--ui-accent)]">
            Trazando polígono ({props.draftPoints.length} vértices)
          </div>
          <p className="text-[11px] text-[var(--ui-text-muted)]">
            Haz clic en el mapa para agregar vértices (mínimo 3).
          </p>
          <input
            type="text"
            value={props.newTerritoryName}
            onChange={(e) => props.onTerritoryNameChange(e.target.value)}
            placeholder="Nombre del dominio o frontera..."
            className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
          />
          <select
            value={props.newTerritoryKingdomId}
            onChange={(e) => props.onTerritoryKingdomChange(e.target.value)}
            className="surface-recessed w-full rounded px-2 py-1.5 text-xs text-[var(--ui-text)]"
          >
            {props.atlas.kingdoms.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs text-[var(--ui-text)]">
            <input
              type="checkbox"
              checked={props.newTerritoryDisputed}
              onChange={(e) => props.onTerritoryDisputedChange(e.target.checked)}
            />
            Territorio en disputa (frontera difusa)
          </label>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={props.onFinishTerritory}
              className="btn-brass inline-flex flex-1 items-center justify-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold"
            >
              <Check className="h-3.5 w-3.5" />
              Cerrar área
            </button>
            <button
              type="button"
              onClick={props.onCancelTerritory}
              className="btn-slate rounded px-2.5 py-1.5 text-xs"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {props.selectedPin && (
        <div className="surface-recessed space-y-2.5 rounded p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
              Pin seleccionado
            </span>
            <button
              type="button"
              onClick={props.onDeletePin}
              className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={props.selectedPin.label}
            onChange={(e) => props.onUpdatePin({ label: e.target.value })}
            className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={props.selectedPin.kind}
              onChange={(e) => props.onUpdatePin({ kind: e.target.value as MapPinKind })}
              className="surface-recessed rounded px-2 py-1 text-xs text-[var(--ui-text)]"
            >
              <option value="city">Ciudad</option>
              <option value="fortress">Fortaleza</option>
              <option value="ruin">Ruina</option>
              <option value="landmark">Hito</option>
              <option value="camp">Campamento</option>
              <option value="secret">Secreto DM</option>
            </select>
            <select
              value={props.selectedPin.kingdomId}
              onChange={(e) => props.onUpdatePin({ kingdomId: e.target.value })}
              className="surface-recessed rounded px-2 py-1 text-xs text-[var(--ui-text)]"
            >
              <option value="">Sin reino</option>
              {props.atlas.kingdoms.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={props.selectedPin.domainName}
            onChange={(e) => props.onUpdatePin({ domainName: e.target.value })}
            placeholder="Dominio / Región"
            className="surface-recessed w-full rounded px-2.5 py-1 text-xs text-[var(--ui-text)]"
          />
          <textarea
            rows={2}
            value={props.selectedPin.description}
            onChange={(e) => props.onUpdatePin({ description: e.target.value })}
            placeholder="Descripción pública..."
            className="surface-recessed w-full rounded px-2.5 py-1 text-xs text-[var(--ui-text)]"
          />
          <label className="flex items-center gap-2 text-[11px] text-[var(--ui-text-secondary)]">
            <input
              type="checkbox"
              checked={props.selectedPin.isPublic}
              onChange={(e) => props.onUpdatePin({ isPublic: e.target.checked })}
            />
            Visible en Segunda Pantalla
          </label>
        </div>
      )}

      {props.selectedTerritory && (
        <div className="surface-recessed space-y-2.5 rounded p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
              Territorio seleccionado
            </span>
            <button
              type="button"
              onClick={props.onDeleteTerritory}
              className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={props.selectedTerritory.name}
            onChange={(e) => props.onUpdateTerritory({ name: e.target.value })}
            className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
          />
          <label className="flex items-center gap-2 text-[11px] text-[var(--ui-text)]">
            <input
              type="checkbox"
              checked={props.selectedTerritory.disputed}
              onChange={(e) => props.onUpdateTerritory({ disputed: e.target.checked })}
            />
            Territorio en disputa / frontera difusa
          </label>
          <textarea
            rows={2}
            value={props.selectedTerritory.notes}
            onChange={(e) => props.onUpdateTerritory({ notes: e.target.value })}
            placeholder="Notas territoriales..."
            className="surface-recessed w-full rounded px-2.5 py-1 text-xs text-[var(--ui-text)]"
          />
        </div>
      )}
    </div>
  );
}
