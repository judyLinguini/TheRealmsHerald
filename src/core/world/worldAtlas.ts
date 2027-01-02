import { z } from 'zod';
import { validateSafeImageUrl } from '@core/security/securityGuards';

const SafeMapImageSchema = z
  .string()
  .max(6_000_000)
  .transform((value) => {
    const trimmed = value.trim();
    if (!trimmed) return '';
    return validateSafeImageUrl(trimmed) ?? '';
  });

export const WorldKingdomSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#c28a3a'),
  ruler: z.string().max(120).default(''),
  capital: z.string().max(120).default(''),
  summary: z.string().max(1500).default(''),
  gmNotes: z.string().max(2500).default(''),
  updatedAt: z.string(),
});
export type WorldKingdom = z.infer<typeof WorldKingdomSchema>;

export const WorldFactionSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  purpose: z.string().max(240).default(''),
  kingdomIds: z.array(z.string().min(1).max(128)).min(1).max(20),
  summary: z.string().max(1500).default(''),
  gmNotes: z.string().max(2500).default(''),
  updatedAt: z.string(),
});
export type WorldFaction = z.infer<typeof WorldFactionSchema>;

export const MapPinKindSchema = z.enum([
  'capital',
  'city',
  'town',
  'temple',
  'fortress',
  'ruin',
  'port',
  'landmark',
  'camp',
  'secret',
]);
export type MapPinKind = z.infer<typeof MapPinKindSchema>;

export const MapSymbolIconKeySchema = z.enum([
  'crown',
  'landmark',
  'building',
  'home',
  'church',
  'castle',
  'shield',
  'swords',
  'compass',
  'skull',
  'anchor',
  'mountain',
  'trees',
  'flame',
  'sparkles',
  'flag',
  'tent',
  'eye_off',
  'star',
  'gem',
]);
export type MapSymbolIconKey = z.infer<typeof MapSymbolIconKeySchema>;

export const DEFAULT_PIN_SYMBOLS: Record<MapPinKind, MapSymbolIconKey> = {
  capital: 'crown',
  city: 'landmark',
  town: 'home',
  temple: 'church',
  fortress: 'castle',
  ruin: 'compass',
  port: 'anchor',
  landmark: 'flag',
  camp: 'tent',
  secret: 'eye_off',
};

export const MapPointSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});
export type MapPoint = z.infer<typeof MapPointSchema>;

export const MapPinSchema = z.object({
  id: z.string().min(1).max(128),
  label: z.string().min(1).max(120),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  kind: MapPinKindSchema.default('landmark'),
  customIcon: z.union([MapSymbolIconKeySchema, z.literal('')]).default(''),
  kingdomId: z.string().max(128).default(''),
  domainName: z.string().max(120).default(''),
  description: z.string().max(1000).default(''),
  gmNotes: z.string().max(2000).default(''),
  isPublic: z.boolean().default(true),
  linkedEventId: z.string().max(128).default(''),
  linkedMapId: z.string().max(128).default(''),
});
export type MapPin = z.infer<typeof MapPinSchema>;

export const MapScaleSchema = z.enum(['continent', 'kingdom', 'region', 'city', 'dungeon']);
export type MapScale = z.infer<typeof MapScaleSchema>;

export const MapDisplaySettingsSchema = z.object({
  pinScale: z.number().min(0.5).max(2.0).default(1.0),
  labelScale: z.number().min(0.6).max(1.8).default(1.0),
  labelOpacity: z.number().min(0.2).max(1.0).default(0.95),
  labelBgOpacity: z.number().min(0).max(1.0).default(0.84),
  territoryOpacity: z.number().min(0.05).max(0.65).default(0.22),
  showPinLabels: z.boolean().default(true),
  showTerritoryLabels: z.boolean().default(true),
});
export type MapDisplaySettings = z.infer<typeof MapDisplaySettingsSchema>;

export function createDefaultMapDisplaySettings(): MapDisplaySettings {
  return {
    pinScale: 1.0,
    labelScale: 1.0,
    labelOpacity: 0.95,
    labelBgOpacity: 0.84,
    territoryOpacity: 0.22,
    showPinLabels: true,
    showTerritoryLabels: true,
  };
}

export const MapTerritorySchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  kingdomId: z.string().max(128).default(''),
  disputed: z.boolean().default(false),
  inConflict: z.boolean().default(false),
  contendingKingdomIds: z.array(z.string().min(1).max(128)).max(10).default([]),
  linkedMapId: z.string().max(128).default(''),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#c28a3a'),
  points: z.array(MapPointSchema).min(3).max(40),
  notes: z.string().max(1000).default(''),
  isPublic: z.boolean().default(true),
});
export type MapTerritory = z.infer<typeof MapTerritorySchema>;

export const WorldMapStateSchema = z.object({
  title: z.string().max(120).default('Mapa del Mundo'),
  imageUrl: SafeMapImageSchema.default(''),
  pins: z.array(MapPinSchema).max(200).default([]),
  territories: z.array(MapTerritorySchema).max(80).default([]),
});
export type WorldMapState = z.infer<typeof WorldMapStateSchema>;

export const WorldMapLayerSchema = WorldMapStateSchema.extend({
  id: z.string().min(1).max(128),
  parentMapId: z.string().max(128).nullable().default(null),
  parentTerritoryId: z.string().max(128).nullable().default(null),
  scale: MapScaleSchema.default('continent'),
});
export type WorldMapLayer = z.infer<typeof WorldMapLayerSchema>;

export const WorldAtlasStateSchema = z.object({
  kingdoms: z.array(WorldKingdomSchema).max(100).default([]),
  factions: z.array(WorldFactionSchema).max(200).default([]),
  map: WorldMapStateSchema.default({
    title: 'Mapa del Mundo',
    imageUrl: '',
    pins: [],
    territories: [],
  }),
  maps: z.array(WorldMapLayerSchema).max(50).default([]),
  activeMapId: z.string().max(128).default('map-root'),
  displaySettings: MapDisplaySettingsSchema.default(() => createDefaultMapDisplaySettings()),
  symbolOverrides: z.record(z.string(), MapSymbolIconKeySchema).default({}),
});
export type WorldAtlasState = z.infer<typeof WorldAtlasStateSchema>;

export function createStarterKingdoms(nowIso: string = new Date().toISOString()): WorldKingdom[] {
  return [
    {
      id: 'kingdom-valoria',
      name: 'Reino de Valoria',
      color: '#c28a3a',
      ruler: 'Consejo de la Corona de Valoria',
      capital: 'Ciudadela Blanca',
      summary: 'Reino central de rutas comerciales, marcas fronterizas y gremios artesanales.',
      gmNotes: 'Tensiones internas entre los magistrados de la capital y los señores de la marca.',
      updatedAt: nowIso,
    },
    {
      id: 'kingdom-bruma',
      name: 'Confederación de Bruma',
      color: '#5a8f99',
      ruler: 'Cónclave de los Puertos Libres',
      capital: 'Puerto Niebla',
      summary: 'Liga costera y boscosa donde conviven círculos arcanos y puertos mercantes.',
      gmNotes: 'Mantiene disputas fronterizas difusas en el corredor del Bosque de Ceniza.',
      updatedAt: nowIso,
    },
  ];
}

export function createStarterFactions(nowIso: string = new Date().toISOString()): WorldFaction[] {
  return [
    {
      id: 'faction-guardia-vado',
      name: 'Guardia de Vado Verde',
      purpose: 'Patrullar caminos fronterizos y hacer cumplir los edictos locales.',
      kingdomIds: ['kingdom-valoria'],
      summary: 'Cuerpo militar disciplinado con base en el Bastión del Puente.',
      gmNotes: 'Tiene una fuga de información en sus relevos nocturnos.',
      updatedAt: nowIso,
    },
    {
      id: 'faction-prensa-libre',
      name: 'Prensa Libre de la Capital',
      purpose: 'Recopilar crónicas, noticias y boletines públicos en las provincias.',
      kingdomIds: ['kingdom-valoria'],
      summary: 'Red de impresores y cronistas vinculados a La Voz del Conejo.',
      gmNotes: 'Protege fuentes anónimas dentro del propio consejo.',
      updatedAt: nowIso,
    },
    {
      id: 'faction-gremio-forjadores',
      name: 'Gremio de Forjadores',
      purpose: 'Regular la metalurgia, minería de hierro y forja de armas certificadas.',
      kingdomIds: ['kingdom-valoria'],
      summary: 'Asociación de maestros herreros de las Tierras Altas del Hierro.',
      gmNotes: 'Negocia precios de acero plateado ante amenazas nocturnas.',
      updatedAt: nowIso,
    },
    {
      id: 'faction-corona-valoria',
      name: 'Corona de Valoria',
      purpose: 'Oficiales de gobierno, recaudación fiscal, aduanas y salvoconductos reales.',
      kingdomIds: ['kingdom-valoria'],
      summary: 'Aparato administrativo y judicial del reino.',
      gmNotes: 'Financia expediciones discretas hacia las ruinas del norte.',
      updatedAt: nowIso,
    },
    {
      id: 'faction-roble-gris',
      name: 'Círculo del Roble Gris',
      purpose: 'Custodiar runas antiguas, sellos arcanos y equilibrio del bosque.',
      kingdomIds: ['kingdom-bruma'],
      summary: 'Orden de archivistas y guardianes asentada en la Torre de los Ecos.',
      gmNotes: 'Vigila la degradación del sello esmeralda en la frontera norte.',
      updatedAt: nowIso,
    },
    {
      id: 'faction-moneda-rota',
      name: 'Cofradía de la Moneda Rota',
      purpose: 'Contrabando portuario, tráfico de favores, deudas y documentos falsos.',
      kingdomIds: ['kingdom-bruma', 'kingdom-valoria'],
      summary: 'Sindicato clandestino que opera entre Puerto Niebla y las rutas de Valoria.',
      gmNotes: 'Opera en ambos reinos aprovechando las zonas fronterizas en disputa.',
      updatedAt: nowIso,
    },
  ];
}

export function createStarterWorldAtlas(nowIso: string = new Date().toISOString()): WorldAtlasState {
  const rootMap: WorldMapLayer = {
    id: 'map-root',
    parentMapId: null,
    parentTerritoryId: null,
    scale: 'continent',
    title: 'Continente de las Marcas (Valoria y Bruma)',
    imageUrl: '',
    pins: [
      {
        id: 'pin-vado-verde',
        label: 'Vado Verde',
        x: 34,
        y: 50,
        kind: 'city',
        customIcon: '',
        kingdomId: 'kingdom-valoria',
        domainName: 'Marca de Vado Verde',
        description: 'Cruce estratégico de caravanas y sede de la Guardia del Puente.',
        gmNotes: 'Bajo la posada vieja existe un túnel de contrabandistas.',
        isPublic: true,
        linkedEventId: '',
        linkedMapId: 'map-marca-vado',
      },
      {
        id: 'pin-puerto-niebla',
        label: 'Puerto Niebla',
        x: 74,
        y: 62,
        kind: 'port',
        customIcon: '',
        kingdomId: 'kingdom-bruma',
        domainName: 'Puerto Niebla',
        description: 'Puerto franco envuelto en neblina constante.',
        gmNotes: 'Centro de operaciones de Vesper "Doble Moneda".',
        isPublic: true,
        linkedEventId: '',
        linkedMapId: '',
      },
    ],
    territories: [
      {
        id: 'terr-dominio-valoria',
        name: 'Dominio de Valoria',
        kingdomId: 'kingdom-valoria',
        disputed: false,
        inConflict: false,
        contendingKingdomIds: [],
        linkedMapId: 'map-marca-vado',
        color: '#c28a3a',
        points: [
          { x: 12, y: 24 },
          { x: 58, y: 26 },
          { x: 56, y: 74 },
          { x: 14, y: 72 },
        ],
        notes: 'Territorio occidental bajo la Corona de Valoria. Haz clic para abrir el submapa de la Marca.',
        isPublic: true,
      },
      {
        id: 'terr-dominio-bruma',
        name: 'Dominio de Bruma',
        kingdomId: 'kingdom-bruma',
        disputed: false,
        inConflict: false,
        contendingKingdomIds: [],
        linkedMapId: '',
        color: '#5a8f99',
        points: [
          { x: 46, y: 30 },
          { x: 88, y: 28 },
          { x: 86, y: 78 },
          { x: 44, y: 70 },
        ],
        notes: 'Tierras orientales y puertos libres. Su superposición con Valoria genera disputa automática.',
        isPublic: true,
      },
      {
        id: 'terr-conflicto-ceniza',
        name: 'Frente del Bosque de Ceniza',
        kingdomId: '',
        disputed: false,
        inConflict: true,
        contendingKingdomIds: ['kingdom-valoria', 'kingdom-bruma'],
        linkedMapId: '',
        color: '#b84a39',
        points: [
          { x: 48, y: 40 },
          { x: 56, y: 42 },
          { x: 54, y: 54 },
          { x: 46, y: 52 },
        ],
        notes: 'Área en conflicto activo con escaramuzas nocturnas de patrullas y mercenarios.',
        isPublic: true,
      },
    ],
  };

  const vadoRegionMap: WorldMapLayer = {
    id: 'map-marca-vado',
    parentMapId: 'map-root',
    parentTerritoryId: 'terr-dominio-valoria',
    scale: 'region',
    title: 'Región · Marca de Vado Verde',
    imageUrl: '',
    pins: [
      {
        id: 'pin-bastion-puente',
        label: 'Bastión del Puente',
        x: 42,
        y: 48,
        kind: 'fortress',
        customIcon: '',
        kingdomId: 'kingdom-valoria',
        domainName: 'Marca de Vado Verde',
        description: 'Cuartel de la Guardia de Vado Verde y puesto aduanero.',
        gmNotes: 'Turnos de relevo vulnerables a medianoche.',
        isPublic: true,
        linkedEventId: '',
        linkedMapId: '',
      },
      {
        id: 'pin-torre-norte',
        label: 'Ruinas de la Torre del Norte',
        x: 68,
        y: 26,
        kind: 'ruin',
        customIcon: '',
        kingdomId: 'kingdom-valoria',
        domainName: 'Marca de Vado Verde',
        description: 'Antigua atalaya donde se reportan destellos esmeralda.',
        gmNotes: 'Sello arcano resquebrajado bajo el sótano.',
        isPublic: true,
        linkedEventId: '',
        linkedMapId: '',
      },
    ],
    territories: [],
  };

  return {
    kingdoms: createStarterKingdoms(nowIso),
    factions: createStarterFactions(nowIso),
    map: {
      title: rootMap.title,
      imageUrl: rootMap.imageUrl,
      pins: rootMap.pins,
      territories: rootMap.territories,
    },
    maps: [rootMap, vadoRegionMap],
    activeMapId: rootMap.id,
    displaySettings: createDefaultMapDisplaySettings(),
    symbolOverrides: {},
  };
}

export function isTerritoryMarkedConflict(territory: MapTerritory): boolean {
  return territory.inConflict || territory.disputed;
}

export function getNormalizedAtlasMaps(atlas: WorldAtlasState): readonly WorldMapLayer[] {
  if (atlas.maps && atlas.maps.length > 0) {
    return atlas.maps;
  }
  return [
    {
      id: 'map-root',
      parentMapId: null,
      parentTerritoryId: null,
      scale: 'continent',
      title: atlas.map.title,
      imageUrl: atlas.map.imageUrl,
      pins: atlas.map.pins,
      territories: atlas.map.territories,
    },
  ];
}

export function getActiveAtlasMap(atlas: WorldAtlasState): WorldMapLayer {
  const maps = getNormalizedAtlasMaps(atlas);
  const found = maps.find((item) => item.id === atlas.activeMapId);
  if (found) {
    return found;
  }
  return (
    maps[0] ?? {
      id: 'map-root',
      parentMapId: null,
      parentTerritoryId: null,
      scale: 'continent',
      title: atlas.map.title,
      imageUrl: atlas.map.imageUrl,
      pins: atlas.map.pins,
      territories: atlas.map.territories,
    }
  );
}

export function getMapBreadcrumbTrail(
  maps: readonly WorldMapLayer[],
  activeMapId: string,
): readonly WorldMapLayer[] {
  const byId = new Map<string, WorldMapLayer>();
  for (const m of maps) {
    byId.set(m.id, m);
  }
  const trail: WorldMapLayer[] = [];
  const visited = new Set<string>();
  let cursor = byId.get(activeMapId) ?? maps[0];

  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    trail.unshift(cursor);
    cursor = cursor.parentMapId ? byId.get(cursor.parentMapId) : undefined;
  }
  return trail;
}

const NEXT_CHILD_SCALE: Record<MapScale, MapScale> = {
  continent: 'kingdom',
  kingdom: 'region',
  region: 'city',
  city: 'dungeon',
  dungeon: 'dungeon',
};

export function createChildMapForTerritory(
  parentMap: WorldMapLayer,
  territory: MapTerritory,
): WorldMapLayer {
  return {
    id: `map-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    parentMapId: parentMap.id,
    parentTerritoryId: territory.id,
    scale: NEXT_CHILD_SCALE[parentMap.scale],
    title: territory.name,
    imageUrl: '',
    pins: [],
    territories: [],
  };
}

const PIN_DEFAULT_CHILD_SCALE: Record<MapPinKind, MapScale> = {
  capital: 'city',
  city: 'city',
  town: 'city',
  port: 'city',
  temple: 'dungeon',
  fortress: 'dungeon',
  ruin: 'dungeon',
  landmark: 'region',
  camp: 'region',
  secret: 'dungeon',
};

export function createChildMapForPin(parentMap: WorldMapLayer, pin: MapPin): WorldMapLayer {
  return {
    id: `map-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    parentMapId: parentMap.id,
    parentTerritoryId: pin.id,
    scale: PIN_DEFAULT_CHILD_SCALE[pin.kind],
    title: pin.label,
    imageUrl: '',
    pins: [],
    territories: [],
  };
}

export function resolveAtlasDisplaySettings(atlas: WorldAtlasState): MapDisplaySettings {
  return atlas.displaySettings ?? createDefaultMapDisplaySettings();
}

export function resolvePinSymbolIcon(
  pin: Pick<MapPin, 'kind' | 'customIcon'>,
  overrides?: Readonly<Record<string, MapSymbolIconKey>>,
): MapSymbolIconKey {
  if (pin.customIcon) {
    return pin.customIcon;
  }
  const fromOverride = overrides?.[pin.kind];
  if (fromOverride) {
    return fromOverride;
  }
  return DEFAULT_PIN_SYMBOLS[pin.kind];
}

export function updateAtlasMapLayer(
  atlas: WorldAtlasState,
  updatedLayer: WorldMapLayer,
): WorldAtlasState {
  const normalized = getNormalizedAtlasMaps(atlas);
  const exists = normalized.some((item) => item.id === updatedLayer.id);
  const nextMaps = exists
    ? normalized.map((item) => (item.id === updatedLayer.id ? updatedLayer : item))
    : [...normalized, updatedLayer];
  const rootLayer = nextMaps.find((item) => item.parentMapId === null) ?? nextMaps[0] ?? updatedLayer;

  return {
    ...atlas,
    maps: nextMaps,
    map: {
      title: rootLayer.title,
      imageUrl: rootLayer.imageUrl,
      pins: rootLayer.pins,
      territories: rootLayer.territories,
    },
  };
}

export function getAllAtlasPins(atlas: WorldAtlasState): readonly MapPin[] {
  const maps = getNormalizedAtlasMaps(atlas);
  const seen = new Set<string>();
  const allPins: MapPin[] = [];
  for (const layer of maps) {
    for (const pin of layer.pins) {
      if (seen.has(pin.id)) continue;
      seen.add(pin.id);
      allPins.push(pin);
    }
  }
  return allPins;
}

export function resolveKingdomsForFaction(
  faction: WorldFaction,
  kingdoms: readonly WorldKingdom[],
): readonly WorldKingdom[] {
  const idSet = new Set(faction.kingdomIds);
  return kingdoms.filter((k) => idSet.has(k.id));
}

export function resolveKingdomNamesForFactionIds(
  factionIds: readonly string[],
  factions: readonly WorldFaction[],
  kingdoms: readonly WorldKingdom[],
): readonly string[] {
  const factionSet = new Set(factionIds);
  const kingdomIds = new Set<string>();
  for (const faction of factions) {
    if (!factionSet.has(faction.id)) continue;
    for (const kId of faction.kingdomIds) {
      kingdomIds.add(kId);
    }
  }
  return kingdoms.filter((k) => kingdomIds.has(k.id)).map((k) => k.name);
}

export function validateFactionKingdomAssignment(
  kingdomIds: readonly string[],
  kingdoms: readonly WorldKingdom[],
): boolean {
  if (kingdomIds.length === 0) {
    return false;
  }
  const validIds = new Set(kingdoms.map((k) => k.id));
  return kingdomIds.every((id) => validIds.has(id));
}

export function buildPublicMapSummary(map: WorldMapState): {
  readonly title: string;
  readonly imageUrl: string;
  readonly publicPins: readonly Omit<MapPin, 'gmNotes'>[];
  readonly publicTerritories: readonly MapTerritory[];
} {
  return {
    title: map.title,
    imageUrl: map.imageUrl,
    publicPins: map.pins
      .filter((pin) => pin.isPublic && pin.kind !== 'secret')
      .map((pin) => ({
        id: pin.id,
        label: pin.label,
        x: pin.x,
        y: pin.y,
        kind: pin.kind,
        customIcon: pin.customIcon,
        kingdomId: pin.kingdomId,
        domainName: pin.domainName,
        description: pin.description,
        isPublic: pin.isPublic,
        linkedEventId: pin.linkedEventId,
        linkedMapId: pin.linkedMapId,
      })),
    publicTerritories: map.territories.filter((terr) => terr.isPublic),
  };
}

export function formatPolygonPointsAttr(points: readonly MapPoint[]): string {
  return points.map((pt) => `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(' ');
}

export function computePolygonCentroid(points: readonly MapPoint[]): MapPoint {
  if (points.length === 0) {
    return { x: 50, y: 50 };
  }
  let sumX = 0;
  let sumY = 0;
  for (const pt of points) {
    sumX += pt.x;
    sumY += pt.y;
  }
  return {
    x: sumX / points.length,
    y: sumY / points.length,
  };
}
