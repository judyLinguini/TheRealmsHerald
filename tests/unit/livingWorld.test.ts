import { describe, expect, it } from 'vitest';
import { createStarterCampaignNpcs } from '@core/characters/npcRegistry';
import {
  createBlankCharacterForTemplate,
  saveCharacterWithRotatedCode,
} from '@core/characters/sheetIntegrity';
import { BUILT_IN_SHEET_TEMPLATES } from '@core/characters/sheetTemplates';
import {
  computeOverlappingDisputedZones,
  computePolygonArea,
} from '@core/world/polygonGeometry';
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
  buildMonthCalendarCells,
  createCalendarForPreset,
  createDefaultCustomCalendar,
  createGregorianCalendarDefinition,
  createHarptosCalendarDefinition,
  createStarterTimelineState,
  findHolidaysOnDate,
  findTriggeredCountdowns,
  formatCustomCalendarDate,
  getTotalDaysInCalendarYear,
  resolveEraForYear,
  resolveSeasonForDate,
  toggleSessionDate,
} from '@core/world/timelineEngine';
import {
  WorldFactionSchema,
  buildPublicMapSummary,
  computePolygonCentroid,
  createChildMapForPin,
  createChildMapForTerritory,
  createStarterWorldAtlas,
  getMapBreadcrumbTrail,
  getNormalizedAtlasMaps,
  resolveAtlasDisplaySettings,
  resolveKingdomNamesForFactionIds,
  resolvePinSymbolIcon,
  updateAtlasMapLayer,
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
      customIcon: '',
      kingdomId: 'kingdom-valoria',
      domainName: '',
      description: 'Solo DM',
      gmNotes: 'Emboscada preparada',
      isPublic: false,
      linkedEventId: '',
      linkedMapId: '',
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

describe('Automatic Disputed Territory Overlaps & Multi-Map Hierarchy', () => {
  it('computes overlapping disputed zones between distinct kingdoms and ignores same-kingdom or conflict zones', () => {
    const atlas = createStarterWorldAtlas('2027-01-02T00:00:00.000Z');
    const rootMaps = getNormalizedAtlasMaps(atlas);
    const rootMap = rootMaps[0]!;

    // Starter atlas has Valoria and Bruma overlapping cleanly in the center
    const starterDisputes = computeOverlappingDisputedZones(rootMap.territories, atlas.kingdoms);
    expect(starterDisputes).toHaveLength(1);
    expect(starterDisputes[0]?.kingdomIds).toEqual(['kingdom-valoria', 'kingdom-bruma']);
    expect(starterDisputes[0]?.area).toBeGreaterThan(100);

    // Exact area check for two overlapping squares [0..10]x[0..10] and [5..15]x[0..10] => overlap 5x10 = 50
    const exactZones = computeOverlappingDisputedZones(
      [
        {
          id: 't1',
          name: 'A',
          kingdomId: 'kingdom-valoria',
          disputed: false,
          inConflict: false,
          contendingKingdomIds: [],
          linkedMapId: '',
          color: '#c28a3a',
          points: [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 10 },
            { x: 0, y: 10 },
          ],
          notes: '',
          isPublic: true,
        },
        {
          id: 't2',
          name: 'B',
          kingdomId: 'kingdom-bruma',
          disputed: false,
          inConflict: false,
          contendingKingdomIds: [],
          linkedMapId: '',
          color: '#5a8f99',
          points: [
            { x: 5, y: 0 },
            { x: 15, y: 0 },
            { x: 15, y: 10 },
            { x: 5, y: 10 },
          ],
          notes: '',
          isPublic: true,
        },
        {
          id: 't3-same',
          name: 'A2',
          kingdomId: 'kingdom-valoria',
          disputed: false,
          inConflict: false,
          contendingKingdomIds: [],
          linkedMapId: '',
          color: '#c28a3a',
          points: [
            { x: 0, y: 0 },
            { x: 8, y: 0 },
            { x: 8, y: 8 },
            { x: 0, y: 8 },
          ],
          notes: '',
          isPublic: true,
        },
        {
          id: 't4-conflict',
          name: 'Conflict',
          kingdomId: 'kingdom-bruma',
          disputed: false,
          inConflict: true,
          contendingKingdomIds: [],
          linkedMapId: '',
          color: '#b84a39',
          points: [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 10 },
            { x: 0, y: 10 },
          ],
          notes: '',
          isPublic: true,
        },
      ],
      atlas.kingdoms,
    );
    expect(exactZones).toHaveLength(2);
    const mainOverlap = exactZones.find((z) => z.territoryIds[0] === 't1')!;
    expect(mainOverlap.area).toBeCloseTo(50, 1);
    expect(computePolygonArea(mainOverlap.polygons[0]!)).toBeGreaterThan(0);
  });

  it('builds nested child maps and breadcrumb trails without cycles', () => {
    const atlas = createStarterWorldAtlas('2027-01-02T00:00:00.000Z');
    const maps = getNormalizedAtlasMaps(atlas);
    const trail = getMapBreadcrumbTrail(maps, 'map-marca-vado');
    expect(trail.map((m) => m.id)).toEqual(['map-root', 'map-marca-vado']);

    const parent = maps[0]!;
    const brumaTerr = parent.territories.find((t) => t.id === 'terr-dominio-bruma')!;
    const child = createChildMapForTerritory(parent, brumaTerr);
    expect(child.parentMapId).toBe('map-root');
    expect(child.scale).toBe('kingdom');

    const updatedAtlas = updateAtlasMapLayer(atlas, child);
    const childTrail = getMapBreadcrumbTrail(updatedAtlas.maps, child.id);
    expect(childTrail.map((m) => m.id)).toEqual(['map-root', child.id]);

    // Pin-linked submaps & customizable symbology
    const portPin = parent.pins.find((p) => p.id === 'pin-puerto-niebla')!;
    const cityMap = createChildMapForPin(parent, portPin);
    expect(cityMap.parentMapId).toBe('map-root');
    expect(cityMap.scale).toBe('city');

    expect(resolvePinSymbolIcon({ kind: 'capital', customIcon: '' })).toBe('crown');
    expect(
      resolvePinSymbolIcon({ kind: 'capital', customIcon: '' }, { capital: 'star' }),
    ).toBe('star');
    expect(
      resolvePinSymbolIcon({ kind: 'capital', customIcon: 'gem' }, { capital: 'star' }),
    ).toBe('gem');

    const display = resolveAtlasDisplaySettings(atlas);
    expect(display.pinScale).toBe(1);
    expect(display.labelOpacity).toBeGreaterThan(0.5);
  });
});

describe('Calendar Presets (Gregorian / Harptos) & Session Calendar Grid', () => {
  it('generates Gregorian (365d) and Harptos (360d, Tenday) calendars and builds session day cells', () => {
    const greg = createGregorianCalendarDefinition();
    expect(getTotalDaysInCalendarYear(greg)).toBe(365);
    expect(greg.daysPerWeek).toBe(7);
    expect(greg.months[1]?.days).toBe(28);

    const harptos = createHarptosCalendarDefinition();
    expect(getTotalDaysInCalendarYear(harptos)).toBe(360);
    expect(harptos.daysPerWeek).toBe(10);
    expect(createCalendarForPreset('gregorian').id).toBe('cal-gregorian');
    expect(createCalendarForPreset('harptos').id).toBe('cal-harptos');

    const toggled = toggleSessionDate(['1492-01-03'], '1492-01-01');
    expect(toggled).toEqual(['1492-01-01', '1492-01-03']);
    expect(toggleSessionDate(toggled, '1492-01-01')).toEqual(['1492-01-03']);

    const timeline = createStarterTimelineState('2027-01-02T00:00:00.000Z');
    const cells = buildMonthCalendarCells({
      year: 1492,
      monthIndex: 0,
      calendar: timeline.calendar,
      currentDateIso: '1492-01-08',
      events: timeline.events,
      sessions: timeline.sessions,
    });
    expect(cells).toHaveLength(30);
    expect(cells[0]?.sessionNumbers).toContain(1);
    expect(cells[7]?.isCurrentDate).toBe(true);
    expect(cells[14]?.events.some((e) => e.id === 'evt-plazo-caravana')).toBe(true);
  });
});
