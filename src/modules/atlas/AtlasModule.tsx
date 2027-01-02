import { useMemo, useState } from 'react';
import {
  ChevronRight,
  Eye,
  EyeOff,
  Maximize2,
  MonitorPlay,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type { ActionLogEntry, Campaign } from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { readAndCompressImageFile } from '@core/storage/ImageAssetService';
import { computeOverlappingDisputedZones } from '@core/world/polygonGeometry';
import {
  buildPublicMapSummary,
  createChildMapForPin,
  createChildMapForTerritory,
  getActiveAtlasMap,
  getMapBreadcrumbTrail,
  getNormalizedAtlasMaps,
  isTerritoryMarkedConflict,
  resolveAtlasDisplaySettings,
  updateAtlasMapLayer,
  type MapDisplaySettings,
  type MapPin,
  type MapPoint,
  type MapScale,
  type MapSymbolIconKey,
  type MapTerritory,
  type WorldAtlasState,
  type WorldFaction,
  type WorldKingdom,
  type WorldMapLayer,
} from '@core/world/worldAtlas';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { AtlasSidebarContent } from './AtlasSidebarContent';
import { InteractiveWorldMap, type MapInteractionMode } from './InteractiveWorldMap';
import { FactionsPanel, KingdomsPanel } from './KingdomsFactionsPanels';
import { MapDisplaySettingsModal } from './MapDisplaySettingsModal';

export interface AtlasModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

const SCALE_LABELS: Record<MapScale, string> = {
  continent: 'Continente',
  kingdom: 'Reino',
  region: 'Región',
  city: 'Ciudad',
  dungeon: 'Mazmorra',
};

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4.0;

function clampZoom(next: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(next.toFixed(2))));
}

export default function AtlasModule({ campaign, locale, onSaveCampaign }: AtlasModuleProps) {
  const { notify } = useToast();
  const atlas = campaign.worldAtlas;

  const allMaps = useMemo(() => getNormalizedAtlasMaps(atlas), [atlas]);
  const activeMap = useMemo(() => getActiveAtlasMap(atlas), [atlas]);
  const displaySettings = useMemo(() => resolveAtlasDisplaySettings(atlas), [atlas]);
  const symbolOverrides = atlas.symbolOverrides ?? {};
  const breadcrumbs = useMemo(
    () => getMapBreadcrumbTrail(allMaps, activeMap.id),
    [allMaps, activeMap.id],
  );
  const disputedZones = useMemo(
    () => computeOverlappingDisputedZones(activeMap.territories, atlas.kingdoms),
    [activeMap.territories, atlas.kingdoms],
  );

  const [activeTab, setActiveTab] = useState<'map' | 'kingdoms' | 'factions'>('map');
  const [mapMode, setMapMode] = useState<MapInteractionMode>('inspect');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ readonly x: number; readonly y: number }>({ x: 0, y: 0 });
  const [showSecretPins, setShowSecretPins] = useState(true);
  const [displayModalOpen, setDisplayModalOpen] = useState(false);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(activeMap.pins[0]?.id ?? null);
  const [selectedTerritoryId, setSelectedTerritoryId] = useState<string | null>(null);

  const [draftPoints, setDraftPoints] = useState<MapPoint[]>([]);
  const [newTerritoryName, setNewTerritoryName] = useState('');
  const [newTerritoryKingdomId, setNewTerritoryKingdomId] = useState(atlas.kingdoms[0]?.id ?? '');
  const [newTerritoryConflict, setNewTerritoryConflict] = useState(false);

  const selectedPin = activeMap.pins.find((p) => p.id === selectedPinId) ?? null;
  const selectedTerritory =
    activeMap.territories.find((t) => t.id === selectedTerritoryId) ?? null;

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

  async function saveActiveLayer(nextLayer: WorldMapLayer, summary: string): Promise<void> {
    const nextAtlas = updateAtlasMapLayer(atlas, nextLayer);
    await saveAtlas(nextAtlas, summary);
  }

  function resetViewport(): void {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  async function handleSaveDisplayAndSymbols(
    nextDisplay: MapDisplaySettings,
    nextSymbols: Record<string, MapSymbolIconKey>,
  ): Promise<void> {
    await saveAtlas(
      { ...atlas, displaySettings: nextDisplay, symbolOverrides: nextSymbols },
      'Ajustes de visualización y simbología del Atlas actualizados.',
    );
    notify('Visualización y simbología del mapa guardadas.', 'success');
  }

  async function handleNavigateMap(targetMapId: string): Promise<void> {
    if (!allMaps.some((m) => m.id === targetMapId)) return;
    await saveAtlas(
      { ...atlas, maps: [...allMaps], activeMapId: targetMapId },
      'Navegación a submapa del Atlas.',
    );
    setSelectedPinId(null);
    setSelectedTerritoryId(null);
    setDraftPoints([]);
    setMapMode('inspect');
    resetViewport();
  }

  async function handleCreateChildMap(territory: MapTerritory): Promise<void> {
    const childLayer = createChildMapForTerritory(activeMap, territory);
    const updatedParent: WorldMapLayer = {
      ...activeMap,
      territories: activeMap.territories.map((t) =>
        t.id === territory.id ? { ...t, linkedMapId: childLayer.id } : t,
      ),
    };
    const withParent = updateAtlasMapLayer(atlas, updatedParent);
    const withChild = updateAtlasMapLayer(withParent, childLayer);
    await saveAtlas(
      { ...withChild, activeMapId: childLayer.id },
      `Submapa "${childLayer.title}" creado para el área.`,
    );
    setSelectedPinId(null);
    setSelectedTerritoryId(null);
    resetViewport();
    notify(`Submapa "${childLayer.title}" creado y abierto.`, 'success');
  }

  async function handleCreateChildMapForPin(pin: MapPin): Promise<void> {
    const childLayer = createChildMapForPin(activeMap, pin);
    const updatedParent: WorldMapLayer = {
      ...activeMap,
      pins: activeMap.pins.map((p) =>
        p.id === pin.id ? { ...p, linkedMapId: childLayer.id } : p,
      ),
    };
    const withParent = updateAtlasMapLayer(atlas, updatedParent);
    const withChild = updateAtlasMapLayer(withParent, childLayer);
    await saveAtlas(
      { ...withChild, activeMapId: childLayer.id },
      `Submapa "${childLayer.title}" creado para el punto.`,
    );
    setSelectedPinId(null);
    setSelectedTerritoryId(null);
    resetViewport();
    notify(`Submapa de "${childLayer.title}" creado y abierto.`, 'success');
  }

  async function handleUploadMapImage(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImageFile(file, 2400, 0.86);
      await saveActiveLayer(
        { ...activeMap, imageUrl: dataUrl },
        `Imagen cargada para el mapa "${activeMap.title}".`,
      );
      resetViewport();
      notify(
        pickLocale(locale, 'Mapa cargado y optimizado offline.', 'Map image loaded offline.'),
        'success',
      );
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
        customIcon: '',
        kingdomId: atlas.kingdoms[0]?.id ?? '',
        domainName: '',
        description: '',
        gmNotes: '',
        isPublic: true,
        linkedEventId: '',
        linkedMapId: '',
      };
      await saveActiveLayer(
        { ...activeMap, pins: [...activeMap.pins, newPin] },
        `Marcador "${newPin.label}" añadido en "${activeMap.title}".`,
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
      kingdomId: newTerritoryConflict ? '' : newTerritoryKingdomId,
      disputed: false,
      inConflict: newTerritoryConflict,
      contendingKingdomIds: [],
      linkedMapId: '',
      color: newTerritoryConflict ? '#b84a39' : kingdom?.color ?? '#c28a3a',
      points: [...draftPoints],
      notes: newTerritoryConflict ? 'Área en conflicto activo.' : '',
      isPublic: true,
    };
    await saveActiveLayer(
      { ...activeMap, territories: [...activeMap.territories, territory] },
      `Área "${territory.name}" trazada en "${activeMap.title}".`,
    );
    setDraftPoints([]);
    setNewTerritoryName('');
    setNewTerritoryConflict(false);
    setSelectedTerritoryId(territory.id);
    setSelectedPinId(null);
    setMapMode('inspect');
  }

  async function updateSelectedPin(patch: Partial<MapPin>): Promise<void> {
    if (!selectedPin) return;
    const nextPins = activeMap.pins.map((p) => (p.id === selectedPin.id ? { ...p, ...patch } : p));
    await saveActiveLayer({ ...activeMap, pins: nextPins }, `Pin "${selectedPin.label}" actualizado.`);
  }

  async function deleteSelectedPin(): Promise<void> {
    if (!selectedPin) return;
    const nextPins = activeMap.pins.filter((p) => p.id !== selectedPin.id);
    await saveActiveLayer({ ...activeMap, pins: nextPins }, `Pin "${selectedPin.label}" eliminado.`);
    setSelectedPinId(null);
  }

  async function updateSelectedTerritory(patch: Partial<MapTerritory>): Promise<void> {
    if (!selectedTerritory) return;
    const nextTerrs = activeMap.territories.map((t) =>
      t.id === selectedTerritory.id ? { ...t, ...patch } : t,
    );
    await saveActiveLayer(
      { ...activeMap, territories: nextTerrs },
      `Área "${selectedTerritory.name}" actualizada.`,
    );
  }

  async function deleteSelectedTerritory(): Promise<void> {
    if (!selectedTerritory) return;
    const nextTerrs = activeMap.territories.filter((t) => t.id !== selectedTerritory.id);
    await saveActiveLayer(
      { ...activeMap, territories: nextTerrs },
      `Área "${selectedTerritory.name}" eliminada.`,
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
    const safe = buildPublicMapSummary(activeMap);
    const locationsText = safe.publicPins
      .map((p) => `*${p.label}*${p.domainName ? ` (${p.domainName})` : ''}: ${p.description || 'Lugar señalado'}`)
      .join('\n');
    const conflictText = safe.publicTerritories
      .filter((t) => isTerritoryMarkedConflict(t))
      .map((t) => `Área en conflicto: *${t.name}* — ${t.notes}`)
      .join('\n');
    const autoDisputedText = disputedZones
      .map((z) => `Territorio en disputa: *${z.kingdomNames[0]} ↔ ${z.kingdomNames[1]}*`)
      .join('\n');

    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: safe.title,
      subtitle: `${SCALE_LABELS[activeMap.scale]} · ${safe.publicPins.length} lugares públicos`,
      rawBody: [locationsText, autoDisputedText, conflictText].filter(Boolean).join('\n\n') || 'Mapa activo.',
      imageUrl: safe.imageUrl || undefined,
      themeClass: 'texture-clean font-royal',
    });
    notify('Mapa público proyectado en Segunda Pantalla (pines secretos ocultos).', 'success');
  }

  return (
    <>
      <ToolWorkspaceLayout
        stageClassName="surface-workbench"
        sidebarHeader={
          <div className="space-y-3 px-5 py-3.5">
            <div>
              <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
                Mundo Vivo · Cartografía Opcional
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
            activeMap={activeMap}
            allMaps={allMaps}
            disputedZones={disputedZones}
            mapMode={mapMode}
            draftPoints={draftPoints}
            newTerritoryName={newTerritoryName}
            newTerritoryKingdomId={newTerritoryKingdomId}
            newTerritoryConflict={newTerritoryConflict}
            selectedPin={selectedPin}
            selectedTerritory={selectedTerritory}
            onChangeMode={(next) => {
              setMapMode(next);
              if (next !== 'draw_territory') setDraftPoints([]);
            }}
            onTerritoryNameChange={setNewTerritoryName}
            onTerritoryKingdomChange={setNewTerritoryKingdomId}
            onTerritoryConflictChange={setNewTerritoryConflict}
            onFinishTerritory={() => void handleFinishTerritory()}
            onCancelTerritory={() => {
              setDraftPoints([]);
              setMapMode('inspect');
            }}
            onUpdatePin={(patch) => void updateSelectedPin(patch)}
            onDeletePin={() => void deleteSelectedPin()}
            onCreateChildMapForPin={(pin) => void handleCreateChildMapForPin(pin)}
            onUpdateTerritory={(patch) => void updateSelectedTerritory(patch)}
            onDeleteTerritory={() => void deleteSelectedTerritory()}
            onCreateChildMap={(territory) => void handleCreateChildMap(territory)}
            onNavigateMap={(mapId) => void handleNavigateMap(mapId)}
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
            <AtlasMapToolbar
              breadcrumbs={breadcrumbs}
              activeMap={activeMap}
              zoom={zoom}
              showSecretPins={showSecretPins}
              onNavigateMap={(id) => void handleNavigateMap(id)}
              onChangeScale={(scale) =>
                void saveActiveLayer({ ...activeMap, scale }, `Escala cambiada a ${SCALE_LABELS[scale]}.`)
              }
              onToggleSecrets={() => setShowSecretPins((prev) => !prev)}
              onOpenDisplaySettings={() => setDisplayModalOpen(true)}
              onZoomChange={(next) => setZoom(clampZoom(next))}
              onResetView={resetViewport}
            />
          ) : undefined
        }
        stageContent={
          <div key={`${activeTab}-${activeMap.id}`} className="animate-panel-reveal">
            {activeTab === 'map' && (
              <InteractiveWorldMap
                map={activeMap}
                kingdoms={atlas.kingdoms}
                disputedZones={disputedZones}
                displaySettings={displaySettings}
                symbolOverrides={symbolOverrides}
                mode={mapMode}
                zoom={zoom}
                pan={pan}
                showSecretPins={showSecretPins}
                selectedPinId={selectedPinId}
                selectedTerritoryId={selectedTerritoryId}
                draftPoints={draftPoints}
                onPanChange={setPan}
                onZoomStep={(delta) => setZoom((z) => clampZoom(z + delta))}
                onCanvasClick={(pt) => void handleCanvasClick(pt)}
                onSelectPin={(id) => {
                  setSelectedPinId(id);
                  setSelectedTerritoryId(null);
                }}
                onSelectTerritory={(id) => {
                  setSelectedTerritoryId(id);
                  setSelectedPinId(null);
                }}
                onOpenLinkedMap={(mapId) => void handleNavigateMap(mapId)}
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

      <MapDisplaySettingsModal
        open={displayModalOpen}
        displaySettings={displaySettings}
        symbolOverrides={symbolOverrides}
        onClose={() => setDisplayModalOpen(false)}
        onSave={handleSaveDisplayAndSymbols}
      />
    </>
  );
}

function AtlasMapToolbar({
  breadcrumbs,
  activeMap,
  zoom,
  showSecretPins,
  onNavigateMap,
  onChangeScale,
  onToggleSecrets,
  onOpenDisplaySettings,
  onZoomChange,
  onResetView,
}: {
  readonly breadcrumbs: readonly WorldMapLayer[];
  readonly activeMap: WorldMapLayer;
  readonly zoom: number;
  readonly showSecretPins: boolean;
  readonly onNavigateMap: (mapId: string) => void;
  readonly onChangeScale: (scale: MapScale) => void;
  readonly onToggleSecrets: () => void;
  readonly onOpenDisplaySettings: () => void;
  readonly onZoomChange: (nextZoom: number) => void;
  readonly onResetView: () => void;
}) {
  return (
    <>
      <nav aria-label="Jerarquía de mapas" className="flex flex-wrap items-center gap-1 text-xs">
        {breadcrumbs.map((layer, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <span key={layer.id} className="inline-flex items-center gap-1">
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[var(--ui-text-muted)]" />}
              <button
                type="button"
                disabled={isLast}
                onClick={() => onNavigateMap(layer.id)}
                className={`rounded px-1.5 py-0.5 transition-colors duration-250 ${
                  isLast
                    ? 'font-semibold text-[var(--ui-accent)]'
                    : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)] hover:text-[var(--ui-text)]'
                }`}
              >
                {layer.title}
              </button>
            </span>
          );
        })}

        <select
          aria-label="Escala del mapa"
          value={activeMap.scale}
          onChange={(e) => onChangeScale(e.target.value as MapScale)}
          className="surface-recessed ml-2 rounded px-2 py-0.5 text-[11px] text-[var(--ui-text-secondary)]"
        >
          {(Object.keys(SCALE_LABELS) as MapScale[]).map((sc) => (
            <option key={sc} value={sc}>
              Escala: {SCALE_LABELS[sc]}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onOpenDisplaySettings}
          className="btn-slate ml-1 inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
        >
          <SlidersHorizontal className="h-3 w-3 text-[var(--ui-accent)]" />
          Estilo y Símbolos
        </button>

        <button
          type="button"
          onClick={onToggleSecrets}
          className="btn-slate inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
        >
          {showSecretPins ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          {showSecretPins ? 'Secretos visibles' : 'Solo público'}
        </button>
      </nav>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onZoomChange(zoom - 0.25)}
          className="btn-slate rounded px-2 py-0.5 text-xs"
          aria-label="Alejar mapa"
        >
          -
        </button>
        <span className="font-mono-tech w-12 text-center text-xs">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => onZoomChange(zoom + 0.25)}
          className="btn-slate rounded px-2 py-0.5 text-xs"
          aria-label="Acercar mapa"
        >
          +
        </button>
        <button
          type="button"
          onClick={onResetView}
          className="btn-slate inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
          title="Restablecer zoom y encuadre"
        >
          <Maximize2 className="h-3 w-3" />
          Ajustar
        </button>
      </div>
    </>
  );
}
