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
  'city',
  'fortress',
  'ruin',
  'landmark',
  'camp',
  'secret',
]);
export type MapPinKind = z.infer<typeof MapPinKindSchema>;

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
  kingdomId: z.string().max(128).default(''),
  domainName: z.string().max(120).default(''),
  description: z.string().max(1000).default(''),
  gmNotes: z.string().max(2000).default(''),
  isPublic: z.boolean().default(true),
  linkedEventId: z.string().max(128).default(''),
});
export type MapPin = z.infer<typeof MapPinSchema>;

export const MapTerritorySchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  kingdomId: z.string().max(128).default(''),
  disputed: z.boolean().default(false),
  contendingKingdomIds: z.array(z.string().min(1).max(128)).max(10).default([]),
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

export const WorldAtlasStateSchema = z.object({
  kingdoms: z.array(WorldKingdomSchema).max(100).default([]),
  factions: z.array(WorldFactionSchema).max(200).default([]),
  map: WorldMapStateSchema.default({
    title: 'Mapa del Mundo',
    imageUrl: '',
    pins: [],
    territories: [],
  }),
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
  return {
    kingdoms: createStarterKingdoms(nowIso),
    factions: createStarterFactions(nowIso),
    map: {
      title: 'Mapa de las Marcas de Valoria y Bruma',
      imageUrl: '',
      pins: [
        {
          id: 'pin-vado-verde',
          label: 'Vado Verde',
          x: 38,
          y: 52,
          kind: 'city',
          kingdomId: 'kingdom-valoria',
          domainName: 'Marca de Vado Verde',
          description: 'Cruce estratégico de caravanas y sede de la Guardia del Puente.',
          gmNotes: 'Bajo la posada vieja existe un túnel de contrabandistas.',
          isPublic: true,
          linkedEventId: '',
        },
        {
          id: 'pin-puerto-niebla',
          label: 'Puerto Niebla',
          x: 72,
          y: 66,
          kind: 'city',
          kingdomId: 'kingdom-bruma',
          domainName: 'Puerto Niebla',
          description: 'Puerto franco envuelto en neblina constante.',
          gmNotes: 'Centro de operaciones de Vesper "Doble Moneda".',
          isPublic: true,
          linkedEventId: '',
        },
      ],
      territories: [
        {
          id: 'terr-corredor-ceniza',
          name: 'Corredor del Bosque de Ceniza',
          kingdomId: 'kingdom-valoria',
          disputed: true,
          contendingKingdomIds: ['kingdom-valoria', 'kingdom-bruma'],
          color: '#b84a39',
          points: [
            { x: 46, y: 34 },
            { x: 62, y: 38 },
            { x: 58, y: 58 },
            { x: 44, y: 54 },
          ],
          notes: 'Frontera difusa reclamada por patrullas de Valoria y el Cónclave de Bruma.',
          isPublic: true,
        },
      ],
    },
  };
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
        kingdomId: pin.kingdomId,
        domainName: pin.domainName,
        description: pin.description,
        isPublic: pin.isPublic,
        linkedEventId: pin.linkedEventId,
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
