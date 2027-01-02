import { z } from 'zod';
import type { WorldNpcEntity } from '@core/characters/npcRegistry';
import type { StoredCharacterSheet } from '@core/characters/sheetIntegrity';
import type { TimelineEventPin } from '@core/world/timelineEngine';

export const SecretStatusSchema = z.enum(['hidden', 'clue', 'revealed_party', 'public_world']);
export type SecretStatus = z.infer<typeof SecretStatusSchema>;

export const SecretCategorySchema = z.enum([
  'conspiracy',
  'pc_secret',
  'npc_agenda',
  'arcane',
  'betrayal',
  'relic',
]);
export type SecretCategory = z.infer<typeof SecretCategorySchema>;

export const SecretImpactSchema = z.enum(['minor', 'arc', 'campaign']);
export type SecretImpact = z.infer<typeof SecretImpactSchema>;

export const SecretClueSchema = z.object({
  id: z.string().min(1).max(128),
  text: z.string().min(1).max(500),
  delivered: z.boolean().default(false),
  deliveredDateIso: z.string().max(20).default(''),
});
export type SecretClue = z.infer<typeof SecretClueSchema>;

export const SecretTriggerSchema = z.object({
  id: z.string().min(1).max(128),
  kind: z.enum(['skill_dc', 'narrative', 'date']),
  conditionText: z.string().min(1).max(240),
  dc: z.coerce.number().int().min(1).max(40).optional(),
  triggerDateIso: z.string().max(20).optional(),
});
export type SecretTrigger = z.infer<typeof SecretTriggerSchema>;

export const SecretSourceRefSchema = z.object({
  kind: z.enum(['npc', 'pc']),
  entityId: z.string().min(1).max(128),
  entityName: z.string().min(1).max(120),
});
export type SecretSourceRef = z.infer<typeof SecretSourceRefSchema>;

export const SecretEntrySchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().min(1).max(180),
  category: SecretCategorySchema.default('conspiracy'),
  impact: SecretImpactSchema.default('arc'),
  status: SecretStatusSchema.default('hidden'),
  truthText: z.string().max(4000).default(''),
  clues: z.array(SecretClueSchema).max(20).default([]),
  triggers: z.array(SecretTriggerSchema).max(15).default([]),
  linkedCharacterIds: z.array(z.string().max(128)).max(20).default([]),
  linkedNpcIds: z.array(z.string().max(128)).max(20).default([]),
  linkedKingdomIds: z.array(z.string().max(128)).max(20).default([]),
  linkedFactionIds: z.array(z.string().max(128)).max(20).default([]),
  revealedDateIso: z.string().max(20).default(''),
  revealedBy: z.string().max(120).default(''),
  linkedTimelineEventId: z.string().max(128).default(''),
  sourceRef: SecretSourceRefSchema.optional(),
  updatedAt: z.string(),
});
export type SecretEntry = z.infer<typeof SecretEntrySchema>;

export const SecretsStateSchema = z.object({
  items: z.array(SecretEntrySchema).max(300).default([]),
});
export type SecretsState = z.infer<typeof SecretsStateSchema>;

export interface PromotableEntitySecret {
  readonly key: string;
  readonly kind: 'npc' | 'pc';
  readonly entityId: string;
  readonly entityName: string;
  readonly subtitle: string;
  readonly secretText: string;
}

export function createStarterSecretsState(nowIso: string = new Date().toISOString()): SecretsState {
  return {
    items: [
      {
        id: 'sec-sello-esmeralda',
        title: 'El sello debilitado de la torre norte',
        category: 'arcane',
        impact: 'campaign',
        status: 'hidden',
        truthText:
          'Los destellos esmeralda sobre las ruinas del norte provienen de una fractura en el sello que contiene a una entidad antigua bajo la frontera.',
        clues: [
          {
            id: 'clue-1',
            text: 'El farol apagado de Sylva Ceniza se enciende al orientarlo hacia las ruinas del norte.',
            delivered: false,
            deliveredDateIso: '',
          },
          {
            id: 'clue-2',
            text: 'Lord Maren financia discretamente una expedición arqueológica sin sello del Consejo.',
            delivered: false,
            deliveredDateIso: '',
          },
        ],
        triggers: [
          {
            id: 'trig-1',
            kind: 'skill_dc',
            conditionText: 'Conocimiento Arcano al inspeccionar las runas de la torre',
            dc: 16,
          },
        ],
        linkedCharacterIds: [],
        linkedNpcIds: ['npc-sylva-ceniza', 'npc-lord-maren'],
        linkedKingdomIds: ['kingdom-valoria', 'kingdom-bruma'],
        linkedFactionIds: ['faction-roble-gris', 'faction-corona-valoria'],
        revealedDateIso: '',
        revealedBy: '',
        linkedTimelineEventId: '',
        updatedAt: nowIso,
      },
    ],
  };
}

export function isSecretRevealedStatus(status: SecretStatus): boolean {
  return status === 'revealed_party' || status === 'public_world';
}

export function extractPromotableEntitySecrets(
  npcs: readonly WorldNpcEntity[],
  sheets: readonly StoredCharacterSheet[],
  existingSecrets: readonly SecretEntry[],
): readonly PromotableEntitySecret[] {
  const promotedKeys = new Set(
    existingSecrets
      .filter((sec) => sec.sourceRef)
      .map((sec) => `${sec.sourceRef?.kind}:${sec.sourceRef?.entityId}`),
  );
  const results: PromotableEntitySecret[] = [];

  for (const npc of npcs) {
    const text = npc.gmSecrets.trim();
    const key = `npc:${npc.id}`;
    if (!text || promotedKeys.has(key)) continue;
    results.push({
      key,
      kind: 'npc',
      entityId: npc.id,
      entityName: npc.name,
      subtitle: [npc.role, npc.faction].filter(Boolean).join(' · ') || 'PNJ de campaña',
      secretText: text,
    });
  }

  for (const sheet of sheets) {
    const text = sheet.data.dmNotes.trim();
    const key = `pc:${sheet.data.id}`;
    if (!text || promotedKeys.has(key)) continue;
    results.push({
      key,
      kind: 'pc',
      entityId: sheet.data.id,
      entityName: sheet.data.name,
      subtitle: sheet.data.classRole || 'Personaje Jugador',
      secretText: text,
    });
  }

  return results;
}

export function promoteEntitySecretToVault(
  source: PromotableEntitySecret,
  nowIso: string = new Date().toISOString(),
): SecretEntry {
  return SecretEntrySchema.parse({
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: `Secreto de ${source.entityName}`,
    category: source.kind === 'pc' ? 'pc_secret' : 'npc_agenda',
    impact: 'arc',
    status: 'hidden',
    truthText: source.secretText,
    clues: [],
    triggers: [],
    linkedCharacterIds: source.kind === 'pc' ? [source.entityId] : [],
    linkedNpcIds: source.kind === 'npc' ? [source.entityId] : [],
    linkedKingdomIds: [],
    linkedFactionIds: [],
    revealedDateIso: '',
    revealedBy: '',
    linkedTimelineEventId: '',
    sourceRef: {
      kind: source.kind,
      entityId: source.entityId,
      entityName: source.entityName,
    },
    updatedAt: nowIso,
  });
}

export function buildTimelinePinForRevealedSecret(params: {
  readonly secret: SecretEntry;
  readonly currentDateIso: string;
  readonly eraId: string;
  readonly nowIso?: string;
}): TimelineEventPin {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const isPublic = params.secret.status === 'public_world';
  return {
    id: `evt-secret-${params.secret.id}`,
    title: `Secreto revelado: ${params.secret.title}`,
    dateIso: params.secret.revealedDateIso || params.currentDateIso,
    eraId: params.eraId,
    scope: isPublic ? 'world' : 'player',
    category: 'secret_reveal',
    isCountdown: false,
    isResolved: true,
    isPublic,
    kingdomIds: [...params.secret.linkedKingdomIds],
    factionIds: [...params.secret.linkedFactionIds],
    rememberedBy: params.secret.revealedBy ? [params.secret.revealedBy] : [],
    mapPinId: '',
    publicSummary: isPublic
      ? params.secret.truthText
      : `El grupo descubrió un secreto clave vinculado a "${params.secret.title}".`,
    dmNotes: params.secret.truthText,
    opinionImpact: null,
    sourceModule: 'secrets',
    createdAt: nowIso,
  };
}

export function buildSafeClueProjectionText(
  clue: SecretClue,
): { readonly title: string; readonly body: string } {
  return {
    title: 'Indicio descubierto',
    body: clue.text,
  };
}
