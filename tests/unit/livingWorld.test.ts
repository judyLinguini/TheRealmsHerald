import { describe, expect, it } from 'vitest';
import { createStarterCampaignNpcs } from '@core/characters/npcRegistry';
import {
  createBlankCharacterForTemplate,
  saveCharacterWithRotatedCode,
} from '@core/characters/sheetIntegrity';
import { BUILT_IN_SHEET_TEMPLATES } from '@core/characters/sheetTemplates';
import {
  applyOpinionDeltaToRecords,
  calculateAdjustedPrice,
  calculateSocialCheck,
  createDefaultOpinionTiers,
  detectOpinionThresholdCrossing,
} from '@core/world/publicOpinionEngine';
import {
  buildSafeClueProjectionText,
  buildTimelinePinForRevealedSecret,
  extractPromotableEntitySecrets,
  promoteEntitySecretToVault,
} from '@core/world/secretsEngine';
import {
  createDefaultCustomCalendar,
  createStarterTimelineState,
  findHolidaysOnDate,
  findTriggeredCountdowns,
  formatCustomCalendarDate,
  getTotalDaysInCalendarYear,
  resolveEraForYear,
  resolveSeasonForDate,
} from '@core/world/timelineEngine';
import {
  WorldFactionSchema,
  buildPublicMapSummary,
  computePolygonCentroid,
  createStarterWorldAtlas,
  resolveKingdomNamesForFactionIds,
  validateFactionKingdomAssignment,
} from '@core/world/worldAtlas';

describe('World Atlas Hierarchy & Interactive Map Security', () => {
  it('enforces faction -> >=1 kingdom hierarchy and resolves kingdoms from NPC factionIds', () => {
    const atlas = createStarterWorldAtlas('2027-01-02T00:00:00.000Z');
    expect(atlas.kingdoms.length).toBeGreaterThanOrEqual(2);
    expect(atlas.factions.length).toBeGreaterThanOrEqual(6);

    // Reject faction without any kingdom
    expect(() =>
      WorldFactionSchema.parse({
        id: 'fac-orphan',
        name: 'Grupo sin reino',
        kingdomIds: [],
        updatedAt: '2027-01-02T00:00:00.000Z',
      }),
    ).toThrow();

    expect(validateFactionKingdomAssignment(['kingdom-valoria'], atlas.kingdoms)).toBe(true);
    expect(validateFactionKingdomAssignment([], atlas.kingdoms)).toBe(false);

    const kingdomsForSmugglers = resolveKingdomNamesForFactionIds(
      ['faction-moneda-rota'],
      atlas.factions,
      atlas.kingdoms,
    );
    expect(kingdomsForSmugglers).toContain('Reino de Valoria');
    expect(kingdomsForSmugglers).toContain('Confederación de Bruma');
  });

  it('strips private gmNotes and secret pins when projecting the World Map (CWE-200)', () => {
    const atlas = createStarterWorldAtlas('2027-01-02T00:00:00.000Z');
    atlas.map.pins.push({
      id: 'pin-secret-lair',
      label: 'Guarida Secreta',
      x: 15,
      y: 25,
      kind: 'secret',
      kingdomId: 'kingdom-valoria',
      domainName: '',
      description: 'Solo DM',
      gmNotes: 'Emboscada preparada',
      isPublic: false,
      linkedEventId: '',
    });

    const pub = buildPublicMapSummary(atlas.map);
    expect(pub.publicPins.some((p) => p.id === 'pin-secret-lair')).toBe(false);
    expect('gmNotes' in (pub.publicPins[0] ?? {})).toBe(false);

    const centroid = computePolygonCentroid([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ]);
    expect(centroid).toEqual({ x: 5, y: 5 });
  });
});

describe('Custom Calendar, Seasons, Irregular Eras & Countdown Triggers', () => {
  it('computes uniform and variable year lengths, irregular eras, wrap-around seasons, and holidays', () => {
    const cal = createDefaultCustomCalendar();
    expect(getTotalDaysInCalendarYear(cal)).toBe(360);

    const variableCal = {
      ...cal,
      uniformMonthDays: false,
      months: [
        { name: 'Alba', days: 31 },
        { name: 'Bruma', days: 28 },
        { name: 'Ceniza', days: 35 },
      ],
    };
    expect(getTotalDaysInCalendarYear(variableCal)).toBe(94);

    // Irregular eras
    expect(resolveEraForYear(250, cal.eras)?.shortCode).toBe('EA');
    expect(resolveEraForYear(800, cal.eras)?.shortCode).toBe('EC');
    expect(resolveEraForYear(1492, cal.eras)?.shortCode).toBe('DR');

    // Seasons including wrap-around winter in January (monthIndex 0)
    expect(resolveSeasonForDate(0, 8, cal.seasons)?.name).toBe('Invierno');
    expect(resolveSeasonForDate(3, 10, cal.seasons)?.name).toBe('Primavera');
    expect(resolveSeasonForDate(6, 15, cal.seasons)?.name).toBe('Verano');

    // Fixed holidays
    const summerFest = findHolidaysOnDate(6, 15, cal.holidays);
    expect(summerFest).toHaveLength(1);
    expect(summerFest[0]?.name).toBe('Feria del Sol Alto');

    const formatted = formatCustomCalendarDate('1492-07-15', cal);
    expect(formatted.formatted).toContain('1492 DR');
    expect(formatted.season?.name).toBe('Verano');
    expect(formatted.holidays).toHaveLength(1);
  });

  it('triggers scheduled unresolved countdowns when advancing across their target date', () => {
    const timeline = createStarterTimelineState('2027-01-02T00:00:00.000Z');
    const noneYet = findTriggeredCountdowns(timeline.events, '1492-01-08', '1492-01-12');
    expect(noneYet).toHaveLength(0);

    const crossed = findTriggeredCountdowns(timeline.events, '1492-01-08', '1492-01-15');
    expect(crossed).toHaveLength(1);
    expect(crossed[0]?.id).toBe('evt-plazo-caravana');
  });
});

describe('Public Opinion 2-Axis Calculator & Customizable Margins', () => {
  it('calculates adjusted prices and social DCs accurately from custom tiers and notoriety', () => {
    const tiers = createDefaultOpinionTiers();

    const heroicPrice = calculateAdjustedPrice({
      basePrice: 200,
      reputation: 75,
      tiers,
    });
    expect(heroicPrice.appliedPct).toBe(-20);
    expect(heroicPrice.finalPrice).toBe(160);

    const wantedPrice = calculateAdjustedPrice({
      basePrice: 100,
      reputation: -70,
      tiers,
      extraModifierPct: 10,
    });
    expect(wantedPrice.appliedPct).toBe(50);
    expect(wantedPrice.finalPrice).toBe(150);

    // High notoriety boosts intimidation (+2) and penalizes deception (-2)
    const intim = calculateSocialCheck({
      baseDc: 15,
      skill: 'intimidation',
      reputation: -70,
      notoriety: 70,
      tiers,
    });
    expect(intim.reputationMod).toBe(3);
    expect(intim.notorietyMod).toBe(2);
    expect(intim.effectiveDc).toBe(10);

    const decep = calculateSocialCheck({
      baseDc: 15,
      skill: 'deception',
      reputation: 0,
      notoriety: 70,
      tiers,
    });
    expect(decep.notorietyMod).toBe(-2);
    expect(decep.effectiveDc).toBe(17);

    expect(detectOpinionThresholdCrossing(-20, -45)).toBe('wanted_crisis');
    expect(detectOpinionThresholdCrossing(40, 55)).toBe('heroic_acclaim');
  });

  it('applies opinion deltas and creates new tracked records seamlessly', () => {
    const result = applyOpinionDeltaToRecords({
      records: [],
      targetType: 'kingdom',
      targetId: 'kingdom-camelot',
      targetName: 'Reino de Camelot',
      reputationDelta: 25,
      notorietyDelta: 15,
      incident: {
        id: 'inc-1',
        dateIso: '1492-01-10',
        summary: 'Defensa del puente',
        reputationDelta: 25,
        notorietyDelta: 15,
        linkedTimelineEventId: 'evt-1',
        witnessNpcName: 'Capitana Valen',
        createdAt: '2027-01-02T00:00:00.000Z',
      },
    });
    expect(result.updatedRecord.reputation).toBe(25);
    expect(result.updatedRecord.notoriety).toBe(25);
    expect(result.nextRecords).toHaveLength(1);
  });
});

describe('DM Secrets Vault Promotion & Auto-Timeline Sync', () => {
  it('promotes existing NPC/PC private notes and registers a timeline pin on reveal without leaking hidden truth', () => {
    const npcs = createStarterCampaignNpcs('2027-01-02T00:00:00.000Z');
    const pc = saveCharacterWithRotatedCode({
      rawData: {
        ...createBlankCharacterForTemplate(BUILT_IN_SHEET_TEMPLATES[0]!),
        id: 'pc-test-1',
        name: 'Kaelen',
        dmNotes: 'Heredero oculto del trono de Valoria.',
      },
      existing: null,
      action: 'created',
    });

    const promotables = extractPromotableEntitySecrets(npcs, [pc], []);
    expect(promotables.length).toBeGreaterThanOrEqual(7);

    const pcPromotable = promotables.find((p) => p.kind === 'pc' && p.entityId === 'pc-test-1')!;
    const promoted = promoteEntitySecretToVault(pcPromotable, '2027-01-02T00:00:00.000Z');
    expect(promoted.category).toBe('pc_secret');
    expect(promoted.status).toBe('hidden');

    // Re-extracting excludes already promoted entity
    const afterPromotion = extractPromotableEntitySecrets(npcs, [pc], [promoted]);
    expect(afterPromotion.some((p) => p.entityId === 'pc-test-1')).toBe(false);

    // Clue projection never leaks full truthText
    const safeClue = buildSafeClueProjectionText({
      id: 'c1',
      text: 'Un anillo con el emblema real aparece en su equipaje.',
      delivered: true,
      deliveredDateIso: '1492-01-10',
    });
    expect(safeClue.body).not.toContain('Heredero oculto');

    // Revealing generates a Timeline Event Pin
    const revealed = {
      ...promoted,
      status: 'revealed_party' as const,
      revealedDateIso: '1492-01-12',
      revealedBy: 'Grupo',
    };
    const pin = buildTimelinePinForRevealedSecret({
      secret: revealed,
      currentDateIso: '1492-01-12',
      eraId: 'era-ecos',
    });
    expect(pin.category).toBe('secret_reveal');
    expect(pin.dateIso).toBe('1492-01-12');
    expect(pin.isPublic).toBe(false);
  });
});
