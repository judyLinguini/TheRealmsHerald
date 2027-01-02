import { z } from 'zod';

export const SocialSkillKindSchema = z.enum(['persuasion', 'intimidation', 'deception']);
export type SocialSkillKind = z.infer<typeof SocialSkillKindSchema>;

export const OpinionTargetTypeSchema = z.enum(['kingdom', 'faction', 'domain']);
export type OpinionTargetType = z.infer<typeof OpinionTargetTypeSchema>;

export const OpinionTierBracketSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(80),
  minReputation: z.coerce.number().int().min(-100).max(100),
  maxReputation: z.coerce.number().int().min(-100).max(100),
  priceModifierPct: z.coerce.number().int().min(-80).max(300).default(0),
  persuasionMod: z.coerce.number().int().min(-15).max(15).default(0),
  intimidationMod: z.coerce.number().int().min(-15).max(15).default(0),
  deceptionMod: z.coerce.number().int().min(-15).max(15).default(0),
  guardAttitude: z.string().max(160).default('Neutral'),
});
export type OpinionTierBracket = z.infer<typeof OpinionTierBracketSchema>;

export const OpinionIncidentSchema = z.object({
  id: z.string().min(1).max(128),
  dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  summary: z.string().min(1).max(400),
  reputationDelta: z.coerce.number().int().min(-100).max(100).default(0),
  notorietyDelta: z.coerce.number().int().min(-100).max(100).default(0),
  linkedTimelineEventId: z.string().max(128).default(''),
  witnessNpcName: z.string().max(120).default(''),
  createdAt: z.string(),
});
export type OpinionIncident = z.infer<typeof OpinionIncidentSchema>;

export const OpinionRecordSchema = z.object({
  id: z.string().min(1).max(128),
  targetType: OpinionTargetTypeSchema,
  targetId: z.string().min(1).max(128),
  targetName: z.string().min(1).max(120),
  reputation: z.coerce.number().int().min(-100).max(100).default(0),
  notoriety: z.coerce.number().int().min(0).max(100).default(10),
  customNotes: z.string().max(1000).default(''),
  incidents: z.array(OpinionIncidentSchema).max(200).default([]),
  updatedAt: z.string(),
});
export type OpinionRecord = z.infer<typeof OpinionRecordSchema>;

export const PublicOpinionStateSchema = z.object({
  tiers: z.array(OpinionTierBracketSchema).min(1).max(12),
  records: z.array(OpinionRecordSchema).max(200).default([]),
});
export type PublicOpinionState = z.infer<typeof PublicOpinionStateSchema>;

export interface PriceCalculationResult {
  readonly basePrice: number;
  readonly finalPrice: number;
  readonly deltaAmount: number;
  readonly appliedPct: number;
  readonly tierLabel: string;
}

export interface SocialCheckCalculationResult {
  readonly baseDc: number;
  readonly effectiveDc: number;
  readonly reputationMod: number;
  readonly notorietyMod: number;
  readonly totalMod: number;
  readonly tierLabel: string;
}

export function clampReputation(value: number): number {
  return Math.max(-100, Math.min(100, Math.round(value)));
}

export function clampNotoriety(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createDefaultOpinionTiers(): OpinionTierBracket[] {
  return [
    {
      id: 'tier-wanted',
      label: 'Enemigos / Buscados',
      minReputation: -100,
      maxReputation: -60,
      priceModifierPct: 40,
      persuasionMod: -5,
      intimidationMod: 3,
      deceptionMod: -3,
      guardAttitude: 'Orden de captura activa; comercio denegado sin disfraz.',
    },
    {
      id: 'tier-untrusted',
      label: 'Mal vistos / Sospechosos',
      minReputation: -59,
      maxReputation: -20,
      priceModifierPct: 20,
      persuasionMod: -2,
      intimidationMod: 1,
      deceptionMod: -1,
      guardAttitude: 'Vigilancia constante y exigencia de salvoconductos.',
    },
    {
      id: 'tier-neutral',
      label: 'Desconocidos / Neutrales',
      minReputation: -19,
      maxReputation: 19,
      priceModifierPct: 0,
      persuasionMod: 0,
      intimidationMod: 0,
      deceptionMod: 0,
      guardAttitude: 'Trato estándar según ley local.',
    },
    {
      id: 'tier-respected',
      label: 'Respetados / Aliados',
      minReputation: 20,
      maxReputation: 59,
      priceModifierPct: -10,
      persuasionMod: 2,
      intimidationMod: 0,
      deceptionMod: 1,
      guardAttitude: 'Cooperativa; acceso prioritario a magistrados y encargos.',
    },
    {
      id: 'tier-heroes',
      label: 'Héroes del Dominio',
      minReputation: 60,
      maxReputation: 100,
      priceModifierPct: -20,
      persuasionMod: 4,
      intimidationMod: 2,
      deceptionMod: 2,
      guardAttitude: 'Honores locales, paso libre y respaldo de la guardia.',
    },
  ];
}

export function createStarterPublicOpinionState(
  nowIso: string = new Date().toISOString(),
): PublicOpinionState {
  return {
    tiers: createDefaultOpinionTiers(),
    records: [
      {
        id: 'op-kingdom-valoria',
        targetType: 'kingdom',
        targetId: 'kingdom-valoria',
        targetName: 'Reino de Valoria',
        reputation: 12,
        notoriety: 25,
        customNotes: 'El grupo comienza a ser conocido en Vado Verde por escoltar caravanas.',
        incidents: [],
        updatedAt: nowIso,
      },
      {
        id: 'op-faction-moneda-rota',
        targetType: 'faction',
        targetId: 'faction-moneda-rota',
        targetName: 'Cofradía de la Moneda Rota',
        reputation: -25,
        notoriety: 35,
        customNotes: 'Vesper vigila los pasos del grupo tras frustrar un cobro portuario.',
        incidents: [],
        updatedAt: nowIso,
      },
    ],
  };
}

export function resolveTierForReputation(
  reputation: number,
  tiers: readonly OpinionTierBracket[],
): OpinionTierBracket {
  const clamped = clampReputation(reputation);
  const matched = tiers.find(
    (tier) => clamped >= tier.minReputation && clamped <= tier.maxReputation,
  );
  if (matched) {
    return matched;
  }
  const sorted = [...tiers].sort((a, b) => a.minReputation - b.minReputation);
  const fallback = clamped < 0 ? sorted[0] : sorted[sorted.length - 1];
  return fallback ?? createDefaultOpinionTiers()[2]!;
}

export function calculateAdjustedPrice(params: {
  readonly basePrice: number;
  readonly reputation: number;
  readonly tiers: readonly OpinionTierBracket[];
  readonly extraModifierPct?: number;
}): PriceCalculationResult {
  const safeBase = Math.max(0, params.basePrice);
  const tier = resolveTierForReputation(params.reputation, params.tiers);
  const appliedPct = tier.priceModifierPct + (params.extraModifierPct ?? 0);
  const rawFinal = safeBase * (1 + appliedPct / 100);
  const finalPrice = Math.max(0, Math.round(rawFinal * 100) / 100);
  const deltaAmount = Math.round((finalPrice - safeBase) * 100) / 100;

  return {
    basePrice: safeBase,
    finalPrice,
    deltaAmount,
    appliedPct,
    tierLabel: tier.label,
  };
}

function getTierSkillMod(tier: OpinionTierBracket, skill: SocialSkillKind): number {
  if (skill === 'persuasion') return tier.persuasionMod;
  if (skill === 'intimidation') return tier.intimidationMod;
  return tier.deceptionMod;
}

function computeNotorietySocialMod(skill: SocialSkillKind, notoriety: number): number {
  const highExposure = notoriety >= 60 ? 2 : notoriety >= 30 ? 1 : 0;
  if (skill === 'intimidation') {
    return highExposure;
  }
  if (skill === 'deception') {
    return -highExposure;
  }
  return 0;
}

export function calculateSocialCheck(params: {
  readonly baseDc: number;
  readonly skill: SocialSkillKind;
  readonly reputation: number;
  readonly notoriety: number;
  readonly tiers: readonly OpinionTierBracket[];
}): SocialCheckCalculationResult {
  const safeBaseDc = Math.max(1, Math.round(params.baseDc));
  const tier = resolveTierForReputation(params.reputation, params.tiers);
  const reputationMod = getTierSkillMod(tier, params.skill);
  const notorietyMod = computeNotorietySocialMod(params.skill, clampNotoriety(params.notoriety));
  const totalMod = reputationMod + notorietyMod;
  const effectiveDc = Math.max(1, safeBaseDc - totalMod);

  return {
    baseDc: safeBaseDc,
    effectiveDc,
    reputationMod,
    notorietyMod,
    totalMod,
    tierLabel: tier.label,
  };
}

export type OpinionThresholdAlert = 'wanted_crisis' | 'heroic_acclaim' | null;

export function detectOpinionThresholdCrossing(
  previousReputation: number,
  nextReputation: number,
): OpinionThresholdAlert {
  if (previousReputation > -40 && nextReputation <= -40) {
    return 'wanted_crisis';
  }
  if (previousReputation < 50 && nextReputation >= 50) {
    return 'heroic_acclaim';
  }
  return null;
}

export function applyOpinionDeltaToRecords(params: {
  readonly records: readonly OpinionRecord[];
  readonly targetType: OpinionTargetType;
  readonly targetId: string;
  readonly targetName: string;
  readonly reputationDelta: number;
  readonly notorietyDelta: number;
  readonly incident: OpinionIncident;
}): { readonly nextRecords: OpinionRecord[]; readonly updatedRecord: OpinionRecord } {
  const nowIso = new Date().toISOString();
  const existing = params.records.find(
    (rec) => rec.targetType === params.targetType && rec.targetId === params.targetId,
  );

  if (existing) {
    const updatedRecord: OpinionRecord = {
      ...existing,
      reputation: clampReputation(existing.reputation + params.reputationDelta),
      notoriety: clampNotoriety(existing.notoriety + params.notorietyDelta),
      incidents: [params.incident, ...existing.incidents].slice(0, 200),
      updatedAt: nowIso,
    };
    return {
      nextRecords: params.records.map((r) => (r.id === existing.id ? updatedRecord : r)),
      updatedRecord,
    };
  }

  const created: OpinionRecord = {
    id: `op-${params.targetType}-${params.targetId}`,
    targetType: params.targetType,
    targetId: params.targetId,
    targetName: params.targetName,
    reputation: clampReputation(params.reputationDelta),
    notoriety: clampNotoriety(10 + params.notorietyDelta),
    customNotes: '',
    incidents: [params.incident],
    updatedAt: nowIso,
  };
  return {
    nextRecords: [created, ...params.records],
    updatedRecord: created,
  };
}
