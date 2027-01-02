import { z } from 'zod';
import { diffDaysBetweenIso, parseIsoDateUtc, type CalendarPreset } from '@core/calendar/DateSystem';

export const WeatherHintSchema = z.enum([
  'temperate',
  'cold',
  'hot',
  'rainy',
  'stormy',
  'arcane',
]);
export type WeatherHint = z.infer<typeof WeatherHintSchema>;

export const CalendarMonthSchema = z.object({
  name: z.string().min(1).max(60),
  days: z.coerce.number().int().min(1).max(120).default(30),
});
export type CalendarMonth = z.infer<typeof CalendarMonthSchema>;

export const CalendarHolidaySchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  monthIndex: z.coerce.number().int().min(0).max(35),
  day: z.coerce.number().int().min(1).max(120),
  description: z.string().max(400).default(''),
  isPublic: z.boolean().default(true),
});
export type CalendarHoliday = z.infer<typeof CalendarHolidaySchema>;

export const CalendarSeasonSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(60),
  startMonthIndex: z.coerce.number().int().min(0).max(35),
  startDay: z.coerce.number().int().min(1).max(120),
  weatherHint: WeatherHintSchema.default('temperate'),
});
export type CalendarSeason = z.infer<typeof CalendarSeasonSchema>;

export const HistoricalEraSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(100),
  shortCode: z.string().min(1).max(12),
  startYear: z.coerce.number().int().min(-100_000).max(100_000),
  endYear: z.coerce.number().int().min(-100_000).max(100_000).nullable().default(null),
  summary: z.string().max(600).default(''),
});
export type HistoricalEra = z.infer<typeof HistoricalEraSchema>;

export const CustomCalendarDefinitionSchema = z.object({
  id: z.string().min(1).max(80).default('cal-default'),
  name: z.string().min(1).max(100).default('Calendario de las Marcas'),
  daysPerWeek: z.coerce.number().int().min(1).max(20).default(7),
  weekdayNames: z
    .array(z.string().min(1).max(30))
    .min(1)
    .max(20)
    .default(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']),
  uniformMonthDays: z.boolean().default(true),
  defaultDaysPerMonth: z.coerce.number().int().min(1).max(120).default(30),
  months: z.array(CalendarMonthSchema).min(1).max(36),
  holidays: z.array(CalendarHolidaySchema).max(100).default([]),
  seasons: z.array(CalendarSeasonSchema).min(1).max(12),
  eras: z.array(HistoricalEraSchema).min(1).max(40),
});
export type CustomCalendarDefinition = z.infer<typeof CustomCalendarDefinitionSchema>;

export const TimelinePinScopeSchema = z.enum(['event', 'player', 'world']);
export type TimelinePinScope = z.infer<typeof TimelinePinScopeSchema>;

export const TimelineEventCategorySchema = z.enum([
  'political',
  'conflict',
  'arcane',
  'social',
  'party',
  'villain_clock',
  'secret_reveal',
]);
export type TimelineEventCategory = z.infer<typeof TimelineEventCategorySchema>;

export const TimelineOpinionImpactSchema = z.object({
  targetType: z.enum(['kingdom', 'faction', 'domain']),
  targetId: z.string().min(1).max(128),
  targetName: z.string().min(1).max(120),
  reputationDelta: z.coerce.number().int().min(-100).max(100).default(0),
  notorietyDelta: z.coerce.number().int().min(-100).max(100).default(0),
});
export type TimelineOpinionImpact = z.infer<typeof TimelineOpinionImpactSchema>;

export const TimelineEventPinSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().min(1).max(180),
  dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  eraId: z.string().max(128).default(''),
  scope: TimelinePinScopeSchema.default('event'),
  category: TimelineEventCategorySchema.default('party'),
  isCountdown: z.boolean().default(false),
  isResolved: z.boolean().default(false),
  isPublic: z.boolean().default(true),
  kingdomIds: z.array(z.string().max(128)).max(20).default([]),
  factionIds: z.array(z.string().max(128)).max(20).default([]),
  rememberedBy: z.array(z.string().max(120)).max(30).default([]),
  mapPinId: z.string().max(128).default(''),
  publicSummary: z.string().max(2000).default(''),
  dmNotes: z.string().max(3000).default(''),
  opinionImpact: TimelineOpinionImpactSchema.nullable().optional().default(null),
  sourceModule: z.string().max(64).default('timeline'),
  createdAt: z.string(),
});
export type TimelineEventPin = z.infer<typeof TimelineEventPinSchema>;

export const TimelineSessionRecordSchema = z.object({
  id: z.string().min(1).max(128),
  sessionNumber: z.coerce.number().int().min(1).max(9999),
  title: z.string().min(1).max(160),
  playedDateIsos: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(120).default([]),
  summary: z.string().max(2000).default(''),
  recordedAt: z.string(),
});
export type TimelineSessionRecord = z.infer<typeof TimelineSessionRecordSchema>;

export const TimelineStateSchema = z.object({
  calendar: CustomCalendarDefinitionSchema,
  events: z.array(TimelineEventPinSchema).max(500).default([]),
  sessions: z.array(TimelineSessionRecordSchema).max(300).default([]),
});
export type TimelineState = z.infer<typeof TimelineStateSchema>;

export function createDefaultCustomCalendar(): CustomCalendarDefinition {
  const monthNames = [
    'Martillo',
    'Alturiak',
    'Ches',
    'Tarsakh',
    'Mirtul',
    'Kythorn',
    'Flamerule',
    'Eleasis',
    'Eleint',
    'Marpenoth',
    'Uktar',
    'Noctal',
  ];
  return {
    id: 'cal-marcas',
    name: 'Calendario de las Marcas',
    daysPerWeek: 7,
    weekdayNames: ['Alba', 'Fuego', 'Bruma', 'Roble', 'Acero', 'Corona', 'Velada'],
    uniformMonthDays: true,
    defaultDaysPerMonth: 30,
    months: monthNames.map((name) => ({ name, days: 30 })),
    holidays: [
      {
        id: 'hol-solsticio-verano',
        name: 'Feria del Sol Alto',
        monthIndex: 6,
        day: 15,
        description: 'Mercado franco y torneos en Vado Verde y la Ciudadela Blanca.',
        isPublic: true,
      },
      {
        id: 'hol-noche-ceniza',
        name: 'Vigilia de la Ceniza',
        monthIndex: 11,
        day: 30,
        description: 'Noche de faroles encendidos en memoria de la antigua frontera.',
        isPublic: true,
      },
    ],
    seasons: [
      { id: 'season-spring', name: 'Primavera', startMonthIndex: 2, startDay: 20, weatherHint: 'rainy' },
      { id: 'season-summer', name: 'Verano', startMonthIndex: 5, startDay: 21, weatherHint: 'hot' },
      { id: 'season-autumn', name: 'Otoño', startMonthIndex: 8, startDay: 22, weatherHint: 'temperate' },
      { id: 'season-winter', name: 'Invierno', startMonthIndex: 11, startDay: 21, weatherHint: 'cold' },
    ],
    eras: [
      {
        id: 'era-albor',
        name: 'Era del Albor',
        shortCode: 'EA',
        startYear: 1,
        endYear: 412,
        summary: 'Fundación de las primeras fortalezas y pactos fronterizos.',
      },
      {
        id: 'era-ceniza',
        name: 'Era de la Ceniza',
        shortCode: 'EC',
        startYear: 413,
        endYear: 1290,
        summary: 'Guerras de sucesión y fractura del corredor del Bosque de Ceniza.',
      },
      {
        id: 'era-ecos',
        name: 'Era de los Ecos',
        shortCode: 'DR',
        startYear: 1291,
        endYear: null,
        summary: 'Paz frágil entre el Reino de Valoria y la Confederación de Bruma.',
      },
    ],
  };
}

export function createGregorianCalendarDefinition(): CustomCalendarDefinition {
  return {
    id: 'cal-gregorian',
    name: 'Calendario Gregoriano',
    daysPerWeek: 7,
    weekdayNames: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
    uniformMonthDays: false,
    defaultDaysPerMonth: 30,
    months: [
      { name: 'Enero', days: 31 },
      { name: 'Febrero', days: 28 },
      { name: 'Marzo', days: 31 },
      { name: 'Abril', days: 30 },
      { name: 'Mayo', days: 31 },
      { name: 'Junio', days: 30 },
      { name: 'Julio', days: 31 },
      { name: 'Agosto', days: 31 },
      { name: 'Septiembre', days: 30 },
      { name: 'Octubre', days: 31 },
      { name: 'Noviembre', days: 30 },
      { name: 'Diciembre', days: 31 },
    ],
    holidays: [
      {
        id: 'hol-greg-newyear',
        name: 'Año Nuevo',
        monthIndex: 0,
        day: 1,
        description: 'Inicio del año civil.',
        isPublic: true,
      },
      {
        id: 'hol-greg-solstice',
        name: 'Solsticio de Invierno / Verano',
        monthIndex: 11,
        day: 21,
        description: 'Cambio astronómico de estación.',
        isPublic: true,
      },
    ],
    seasons: [
      { id: 'greg-spring', name: 'Primavera', startMonthIndex: 2, startDay: 20, weatherHint: 'rainy' },
      { id: 'greg-summer', name: 'Verano', startMonthIndex: 5, startDay: 21, weatherHint: 'hot' },
      { id: 'greg-autumn', name: 'Otoño', startMonthIndex: 8, startDay: 22, weatherHint: 'temperate' },
      { id: 'greg-winter', name: 'Invierno', startMonthIndex: 11, startDay: 21, weatherHint: 'cold' },
    ],
    eras: [
      {
        id: 'era-greg-bc',
        name: 'Antes de la Era Común',
        shortCode: 'a.C.',
        startYear: -10_000,
        endYear: 0,
        summary: 'Antigüedad previa al cómputo actual.',
      },
      {
        id: 'era-greg-ad',
        name: 'Era Común',
        shortCode: 'd.C.',
        startYear: 1,
        endYear: null,
        summary: 'Cómputo gregoriano estándar.',
      },
    ],
  };
}

export function createHarptosCalendarDefinition(): CustomCalendarDefinition {
  const monthNames = [
    'Martillo',
    'Alturiak',
    'Ches',
    'Tarsakh',
    'Mirtul',
    'Kythorn',
    'Flamerule',
    'Eleasis',
    'Eleint',
    'Marpenoth',
    'Uktar',
    'Noctal',
  ];
  return {
    id: 'cal-harptos',
    name: 'Calendario de Harptos (Forgotten Realms)',
    daysPerWeek: 10,
    weekdayNames: ['1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º', '10º'],
    uniformMonthDays: true,
    defaultDaysPerMonth: 30,
    months: monthNames.map((name) => ({ name, days: 30 })),
    holidays: [
      {
        id: 'hol-harptos-hibernal',
        name: 'Hibernal (Midwinter)',
        monthIndex: 0,
        day: 30,
        description: 'Festival invernal entre Martillo y Alturiak.',
        isPublic: true,
      },
      {
        id: 'hol-harptos-verdor',
        name: 'Verdor (Greengrass)',
        monthIndex: 3,
        day: 30,
        description: 'Bienvenida tradicional de la primavera.',
        isPublic: true,
      },
      {
        id: 'hol-harptos-estival',
        name: 'Estival (Midsummer)',
        monthIndex: 6,
        day: 30,
        description: 'Noche de festejos, música y pactos de verano.',
        isPublic: true,
      },
      {
        id: 'hol-harptos-cosecha',
        name: 'Cosecha Alta (Highharvestide)',
        monthIndex: 8,
        day: 30,
        description: 'Banquetes de cosecha y partida de emisarios.',
        isPublic: true,
      },
      {
        id: 'hol-harptos-luna',
        name: 'Festín de la Luna',
        monthIndex: 10,
        day: 30,
        description: 'Homenaje a los ancestros antes del invierno.',
        isPublic: true,
      },
    ],
    seasons: [
      { id: 'harptos-spring', name: 'Primavera', startMonthIndex: 2, startDay: 19, weatherHint: 'rainy' },
      { id: 'harptos-summer', name: 'Verano', startMonthIndex: 5, startDay: 20, weatherHint: 'hot' },
      { id: 'harptos-autumn', name: 'Otoño', startMonthIndex: 8, startDay: 21, weatherHint: 'temperate' },
      { id: 'harptos-winter', name: 'Invierno', startMonthIndex: 11, startDay: 20, weatherHint: 'cold' },
    ],
    eras: [
      {
        id: 'era-harptos-dr',
        name: 'Cómputo de los Valles (Dalereckoning)',
        shortCode: 'DR',
        startYear: 1,
        endYear: null,
        summary: 'Cronología oficial de los Reinos Olvidados desde la Piedra Vertical.',
      },
    ],
  };
}

export function createCalendarForPreset(preset: CalendarPreset): CustomCalendarDefinition {
  if (preset === 'gregorian') {
    return createGregorianCalendarDefinition();
  }
  if (preset === 'harptos') {
    return createHarptosCalendarDefinition();
  }
  return createDefaultCustomCalendar();
}

export function createStarterTimelineState(nowIso: string = new Date().toISOString()): TimelineState {
  return {
    calendar: createDefaultCustomCalendar(),
    events: [
      {
        id: 'evt-pacto-puente',
        title: 'Firma del Pacto del Puente de Vado Verde',
        dateIso: '1491-06-15',
        eraId: 'era-ecos',
        scope: 'world',
        category: 'political',
        isCountdown: false,
        isResolved: true,
        isPublic: true,
        kingdomIds: ['kingdom-valoria', 'kingdom-bruma'],
        factionIds: ['faction-corona-valoria', 'faction-guardia-vado'],
        rememberedBy: ['Reino de Valoria', 'Capitana Valen de Oakhaven'],
        mapPinId: 'pin-vado-verde',
        publicSummary: 'Se fijaron peajes comunes y tregua comercial sobre el puente principal.',
        dmNotes: 'El tratado tiene una cláusula secreta que caduca en un año.',
        opinionImpact: null,
        sourceModule: 'timeline',
        createdAt: nowIso,
      },
      {
        id: 'evt-plazo-caravana',
        title: 'Llegada de la Caravana de Ámbar',
        dateIso: '1492-01-15',
        eraId: 'era-ecos',
        scope: 'event',
        category: 'social',
        isCountdown: true,
        isResolved: false,
        isPublic: true,
        kingdomIds: ['kingdom-valoria'],
        factionIds: ['faction-gremio-forjadores'],
        rememberedBy: ['Maestra Torra Yunqueferro'],
        mapPinId: 'pin-vado-verde',
        publicSummary: 'La caravana trae acero plateado y noticias de las Tierras Altas.',
        dmNotes: 'Si el grupo no escolta el cruce, la Cofradía emboscará los carros.',
        opinionImpact: null,
        sourceModule: 'timeline',
        createdAt: nowIso,
      },
    ],
    sessions: [
      {
        id: 'sess-001',
        sessionNumber: 1,
        title: 'Llegada a Vado Verde',
        playedDateIsos: ['1492-01-01', '1492-01-02', '1492-01-03'],
        summary: 'El grupo conoció a la Capitana Valen y oyó rumores sobre luces en el norte.',
        recordedAt: nowIso,
      },
    ],
  };
}

export function getTotalDaysInCalendarYear(calendar: CustomCalendarDefinition): number {
  if (calendar.uniformMonthDays) {
    return calendar.months.length * calendar.defaultDaysPerMonth;
  }
  let total = 0;
  for (const month of calendar.months) {
    total += month.days;
  }
  return total;
}

export function getEffectiveMonthDays(calendar: CustomCalendarDefinition, monthIndex: number): number {
  if (calendar.uniformMonthDays) {
    return calendar.defaultDaysPerMonth;
  }
  return calendar.months[monthIndex]?.days ?? calendar.defaultDaysPerMonth;
}

export function resolveEraForYear(
  year: number,
  eras: readonly HistoricalEra[],
): HistoricalEra | null {
  const sorted = [...eras].sort((a, b) => a.startYear - b.startYear);
  for (const era of sorted) {
    const endsAfter = era.endYear === null || year <= era.endYear;
    if (year >= era.startYear && endsAfter) {
      return era;
    }
  }
  return sorted[sorted.length - 1] ?? null;
}

function toDayOfYearKey(monthIndex: number, day: number): number {
  return monthIndex * 1000 + day;
}

export function resolveSeasonForDate(
  monthIndex: number,
  day: number,
  seasons: readonly CalendarSeason[],
): CalendarSeason | null {
  if (seasons.length === 0) {
    return null;
  }
  const sorted = [...seasons].sort(
    (a, b) =>
      toDayOfYearKey(a.startMonthIndex, a.startDay) - toDayOfYearKey(b.startMonthIndex, b.startDay),
  );
  const targetKey = toDayOfYearKey(monthIndex, day);
  let active = sorted[sorted.length - 1] ?? null;
  for (const season of sorted) {
    if (toDayOfYearKey(season.startMonthIndex, season.startDay) <= targetKey) {
      active = season;
    }
  }
  return active;
}

export function findHolidaysOnDate(
  monthIndex: number,
  day: number,
  holidays: readonly CalendarHoliday[],
): readonly CalendarHoliday[] {
  return holidays.filter((hol) => hol.monthIndex === monthIndex && hol.day === day);
}

export function formatCustomCalendarDate(
  isoDate: string,
  calendar: CustomCalendarDefinition,
): {
  readonly formatted: string;
  readonly monthIndex: number;
  readonly day: number;
  readonly year: number;
  readonly era: HistoricalEra | null;
  readonly season: CalendarSeason | null;
  readonly holidays: readonly CalendarHoliday[];
} {
  const parsed = parseIsoDateUtc(isoDate);
  const year = parsed.getUTCFullYear();
  const monthIndex = parsed.getUTCMonth() % Math.max(1, calendar.months.length);
  const maxDay = getEffectiveMonthDays(calendar, monthIndex);
  const day = Math.min(maxDay, parsed.getUTCDate());
  const monthName = calendar.months[monthIndex]?.name ?? 'Mes 1';
  const era = resolveEraForYear(year, calendar.eras);
  const season = resolveSeasonForDate(monthIndex, day, calendar.seasons);
  const holidays = findHolidaysOnDate(monthIndex, day, calendar.holidays);
  const suffix = era ? ` ${era.shortCode}` : '';

  return {
    formatted: `${day} ${monthName}, ${year}${suffix}`,
    monthIndex,
    day,
    year,
    era,
    season,
    holidays,
  };
}

export function findTriggeredCountdowns(
  events: readonly TimelineEventPin[],
  previousIso: string,
  currentIso: string,
): readonly TimelineEventPin[] {
  return events.filter((evt) => {
    if (!evt.isCountdown || evt.isResolved) {
      return false;
    }
    const afterPrev = diffDaysBetweenIso(previousIso, evt.dateIso) > 0;
    const onOrBeforeCurr = diffDaysBetweenIso(evt.dateIso, currentIso) >= 0;
    return afterPrev && onOrBeforeCurr;
  });
}

export function sortTimelineEventsDesc(
  events: readonly TimelineEventPin[],
): readonly TimelineEventPin[] {
  return [...events].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

export function formatCalendarDateIso(year: number, monthIndex: number, day: number): string {
  const yyyy = String(Math.max(0, Math.trunc(year))).padStart(4, '0');
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function toggleSessionDate(dates: readonly string[], dateIso: string): string[] {
  const exists = dates.includes(dateIso);
  const next = exists ? dates.filter((d) => d !== dateIso) : [...dates, dateIso];
  return next.sort((a, b) => a.localeCompare(b));
}

export interface MonthCalendarCell {
  readonly dateIso: string;
  readonly day: number;
  readonly isCurrentDate: boolean;
  readonly holidays: readonly CalendarHoliday[];
  readonly events: readonly TimelineEventPin[];
  readonly sessionNumbers: readonly number[];
}

export function buildMonthCalendarCells(params: {
  readonly year: number;
  readonly monthIndex: number;
  readonly calendar: CustomCalendarDefinition;
  readonly currentDateIso: string;
  readonly events: readonly TimelineEventPin[];
  readonly sessions: readonly TimelineSessionRecord[];
}): readonly MonthCalendarCell[] {
  const { year, monthIndex, calendar, currentDateIso, events, sessions } = params;
  const totalDays = getEffectiveMonthDays(calendar, monthIndex);
  const cells: MonthCalendarCell[] = [];

  for (let day = 1; day <= totalDays; day += 1) {
    const dateIso = formatCalendarDateIso(year, monthIndex, day);
    const dayHolidays = findHolidaysOnDate(monthIndex, day, calendar.holidays);
    const dayEvents = events.filter((evt) => evt.dateIso === dateIso);
    const daySessions = sessions
      .filter((sess) => sess.playedDateIsos.includes(dateIso))
      .map((sess) => sess.sessionNumber);

    cells.push({
      dateIso,
      day,
      isCurrentDate: dateIso === currentDateIso,
      holidays: dayHolidays,
      events: dayEvents,
      sessionNumbers: daySessions,
    });
  }
  return cells;
}
