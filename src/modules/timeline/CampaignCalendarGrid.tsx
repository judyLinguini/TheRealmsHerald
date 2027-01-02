import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pin,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { parseIsoDateUtc } from '@core/calendar/DateSystem';
import {
  buildMonthCalendarCells,
  toggleSessionDate,
  type CustomCalendarDefinition,
  type MonthCalendarCell,
  type TimelineEventPin,
  type TimelineSessionRecord,
} from '@core/world/timelineEngine';

interface CampaignCalendarGridProps {
  readonly calendar: CustomCalendarDefinition;
  readonly currentDateIso: string;
  readonly events: readonly TimelineEventPin[];
  readonly sessions: readonly TimelineSessionRecord[];
  readonly onSaveSession: (session: TimelineSessionRecord) => Promise<void>;
  readonly onDeleteSession: (sessionId: string) => Promise<void>;
  readonly onSetCurrentDate: (dateIso: string) => Promise<void>;
}

function getNextSessionNumber(sessions: readonly TimelineSessionRecord[]): number {
  let maxNum = 0;
  for (const s of sessions) {
    if (s.sessionNumber > maxNum) maxNum = s.sessionNumber;
  }
  return maxNum + 1;
}

export function CampaignCalendarGrid({
  calendar,
  currentDateIso,
  events,
  sessions,
  onSaveSession,
  onDeleteSession,
  onSetCurrentDate,
}: CampaignCalendarGridProps) {
  const initialDate = parseIsoDateUtc(currentDateIso);
  const [viewYear, setViewYear] = useState(initialDate.getUTCFullYear());
  const [viewMonthIndex, setViewMonthIndex] = useState(
    initialDate.getUTCMonth() % Math.max(1, calendar.months.length),
  );

  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [sessionNumber, setSessionNumber] = useState(() => getNextSessionNumber(sessions));
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionSummary, setSessionSummary] = useState('');
  const [selectedDates, setSelectedDates] = useState<string[]>([currentDateIso]);

  const safeMonthIndex = Math.min(viewMonthIndex, Math.max(0, calendar.months.length - 1));
  const activeMonth = calendar.months[safeMonthIndex];
  const gridCols = Math.max(1, Math.min(10, calendar.daysPerWeek));

  const weekdayHeaders = useMemo(() => {
    const headers: string[] = [];
    for (let i = 0; i < gridCols; i += 1) {
      headers.push(calendar.weekdayNames[i] ?? `D${i + 1}`);
    }
    return headers;
  }, [calendar.weekdayNames, gridCols]);

  const cells = useMemo(
    () =>
      buildMonthCalendarCells({
        year: viewYear,
        monthIndex: safeMonthIndex,
        calendar,
        currentDateIso,
        events,
        sessions,
      }),
    [viewYear, safeMonthIndex, calendar, currentDateIso, events, sessions],
  );

  function shiftMonth(delta: number): void {
    const monthCount = Math.max(1, calendar.months.length);
    const total = viewYear * monthCount + safeMonthIndex + delta;
    const nextYear = Math.floor(total / monthCount);
    const nextMonth = ((total % monthCount) + monthCount) % monthCount;
    setViewYear(nextYear);
    setViewMonthIndex(nextMonth);
  }

  function jumpToCurrentDate(): void {
    const parsed = parseIsoDateUtc(currentDateIso);
    setViewYear(parsed.getUTCFullYear());
    setViewMonthIndex(parsed.getUTCMonth() % Math.max(1, calendar.months.length));
  }

  function startNewSessionDraft(): void {
    setEditingSessionId(null);
    setSessionNumber(getNextSessionNumber(sessions));
    setSessionTitle('');
    setSessionSummary('');
    setSelectedDates([currentDateIso]);
  }

  function loadSessionForEdit(sess: TimelineSessionRecord): void {
    setEditingSessionId(sess.id);
    setSessionNumber(sess.sessionNumber);
    setSessionTitle(sess.title);
    setSessionSummary(sess.summary);
    setSelectedDates([...sess.playedDateIsos]);
    const firstDate = sess.playedDateIsos[0];
    if (firstDate) {
      const parsed = parseIsoDateUtc(firstDate);
      setViewYear(parsed.getUTCFullYear());
      setViewMonthIndex(parsed.getUTCMonth() % Math.max(1, calendar.months.length));
    }
  }

  async function handleSubmitSession(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (selectedDates.length === 0) return;
    const record: TimelineSessionRecord = {
      id: editingSessionId ?? `sess-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sessionNumber: Math.max(1, sessionNumber),
      title: sessionTitle.trim() || `Sesión ${sessionNumber}`,
      playedDateIsos: [...selectedDates],
      summary: sessionSummary.trim(),
      recordedAt: new Date().toISOString(),
    };
    await onSaveSession(record);
    startNewSessionDraft();
  }

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.sessionNumber - a.sessionNumber),
    [sessions],
  );

  return (
    <div className="space-y-5">
      <section className="surface-raised space-y-4 rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
            <div>
              <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
                Calendario Interactivo de Sesiones
              </h2>
              <p className="text-[11px] text-[var(--ui-text-secondary)]">
                Haz clic en los días del mes para marcar qué jornadas transcurrieron durante la sesión.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="btn-slate rounded p-1.5"
              aria-label="Mes anterior"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <select
              aria-label="Mes visible"
              value={safeMonthIndex}
              onChange={(e) => setViewMonthIndex(Number(e.target.value))}
              className="surface-recessed rounded px-2.5 py-1 text-xs font-medium text-[var(--ui-text)]"
            >
              {calendar.months.map((m, idx) => (
                <option key={`${m.name}-${idx}`} value={idx}>
                  {m.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              aria-label="Año visible"
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value) || viewYear)}
              className="surface-recessed font-mono-tech w-20 rounded px-2 py-1 text-center text-xs text-[var(--ui-text)]"
            />
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="btn-slate rounded p-1.5"
              aria-label="Mes siguiente"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={jumpToCurrentDate}
              className="btn-slate rounded px-2.5 py-1 text-[11px]"
            >
              Hoy
            </button>
          </div>
        </div>

        {/* Weekday headers */}
        <div
          className="grid gap-1.5 text-center"
          style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
        >
          {weekdayHeaders.map((label, idx) => (
            <div
              key={`${label}-${idx}`}
              className="font-mono-tech py-1 text-[10px] tracking-wider text-[var(--ui-text-muted)] uppercase"
            >
              {label}
            </div>
          ))}
        </div>

        {/* Month day cells */}
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
        >
          {cells.map((cell) => (
            <CalendarDayCellButton
              key={cell.dateIso}
              cell={cell}
              isSelectedForDraft={selectedDates.includes(cell.dateIso)}
              onToggle={() => setSelectedDates((prev) => toggleSessionDate(prev, cell.dateIso))}
              onSetActiveDate={() => void onSetCurrentDate(cell.dateIso)}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ui-border)] pt-2.5 text-[11px] text-[var(--ui-text-muted)]">
          <span>
            Mes: <strong className="text-[var(--ui-text)]">{activeMonth?.name ?? 'Mes'}</strong> ·{' '}
            {cells.length} días
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-[var(--ui-accent)] bg-[var(--ui-accent)]/25" />
              Días marcados para guardar ({selectedDates.length})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--ui-success)]" />
              Sesiones guardadas
            </span>
          </div>
        </div>
      </section>

      {/* Session Save Form + History */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSubmitSession(e)}
          className="surface-raised space-y-3 rounded-md p-4 text-xs lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
              {editingSessionId ? `Editando Sesión #${sessionNumber}` : 'Registrar Sesión en Calendario'}
            </h3>
            {editingSessionId && (
              <button
                type="button"
                onClick={startNewSessionDraft}
                className="text-[11px] text-[var(--ui-accent)] hover:underline"
              >
                + Nueva
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">Nº Sesión</label>
              <input
                type="number"
                min={1}
                value={sessionNumber}
                onChange={(e) => setSessionNumber(Math.max(1, Number(e.target.value) || 1))}
                className="surface-recessed font-mono-tech w-full rounded px-2.5 py-1.5 text-[var(--ui-text)]"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">Título</label>
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="Ej: La emboscada del puente"
                className="surface-recessed w-full rounded px-2.5 py-1.5 text-[var(--ui-text)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">
              Resumen de lo ocurrido (opcional)
            </label>
            <textarea
              rows={2}
              value={sessionSummary}
              onChange={(e) => setSessionSummary(e.target.value)}
              placeholder="Decisiones clave, descansos largos y viajes de la sesión..."
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-[var(--ui-text)]"
            />
          </div>

          <div className="surface-recessed rounded p-2.5 text-[11px]">
            <span className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase">
              Días de campaña marcados ({selectedDates.length})
            </span>
            {selectedDates.length === 0 ? (
              <span className="text-[var(--ui-warning)]">
                Haz clic en al menos un día del calendario superior.
              </span>
            ) : (
              <div className="mt-1 flex flex-wrap gap-1">
                {selectedDates.map((iso) => (
                  <span
                    key={iso}
                    className="font-mono-tech rounded border border-[var(--ui-accent)]/40 bg-[var(--ui-accent)]/10 px-1.5 py-0.5 text-[10px] text-[var(--ui-accent-hover)]"
                  >
                    {iso}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={selectedDates.length === 0}
            className="btn-brass inline-flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 font-semibold disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingSessionId ? 'Actualizar Registro de Sesión' : 'Guardar Registro de Sesión'}
          </button>
        </form>

        <section className="surface-raised space-y-2.5 rounded-md p-4 text-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--ui-border)] pb-2">
            <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
              Bitácora de Sesiones ({sortedSessions.length})
            </h3>
            <span className="font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
              Clic para ver o editar días
            </span>
          </div>

          {sortedSessions.length === 0 ? (
            <p className="py-4 text-center text-[var(--ui-text-muted)]">
              Sin sesiones registradas aún. Marca los días jugados en el calendario y guarda la primera sesión.
            </p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {sortedSessions.map((sess) => (
                <li
                  key={sess.id}
                  className="surface-recessed flex items-start justify-between gap-2 rounded p-3"
                >
                  <button
                    type="button"
                    onClick={() => loadSessionForEdit(sess)}
                    className="flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tech rounded bg-[var(--ui-success)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ui-success)]">
                        S{sess.sessionNumber}
                      </span>
                      <span className="font-semibold text-[var(--ui-text)]">{sess.title}</span>
                      <span className="font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
                        {sess.playedDateIsos.length} día(s)
                      </span>
                    </div>
                    {sess.summary && (
                      <p className="mt-1 text-[11px] text-[var(--ui-text-secondary)]">
                        {sess.summary}
                      </p>
                    )}
                    <div className="mt-1 font-mono-tech text-[10px] text-[var(--ui-accent)]">
                      {sess.playedDateIsos.join(' · ')}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteSession(sess.id)}
                    aria-label={`Eliminar sesión ${sess.sessionNumber}`}
                    className="rounded p-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function CalendarDayCellButton({
  cell,
  isSelectedForDraft,
  onToggle,
  onSetActiveDate,
}: {
  readonly cell: MonthCalendarCell;
  readonly isSelectedForDraft: boolean;
  readonly onToggle: () => void;
  readonly onSetActiveDate: () => void;
}) {
  const holidayTitle = cell.holidays.map((h) => h.name).join(', ');
  const tooltipParts = [
    cell.dateIso,
    cell.isCurrentDate ? 'Fecha actual de campaña' : '',
    holidayTitle ? `Festividad: ${holidayTitle}` : '',
    cell.events.length > 0 ? `${cell.events.length} hito(s)` : '',
    'Doble clic para fijar como fecha actual',
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={onToggle}
      onDoubleClick={onSetActiveDate}
      title={tooltipParts.join(' · ')}
      className={`flex min-h-[64px] flex-col justify-between rounded border p-1.5 text-left transition-colors duration-250 ${
        isSelectedForDraft
          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)]/18'
          : cell.isCurrentDate
            ? 'border-[var(--ui-accent)]/80 bg-[var(--ui-surface-elevated)]'
            : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={`font-mono-tech text-xs font-semibold ${
            cell.isCurrentDate ? 'text-[var(--ui-accent)]' : 'text-[var(--ui-text)]'
          }`}
        >
          {cell.day}
        </span>
        <div className="flex items-center gap-0.5">
          {cell.holidays.length > 0 && (
            <Sparkles className="h-3 w-3 text-[var(--ui-accent)]" strokeWidth={1.75} />
          )}
          {cell.events.length > 0 && (
            <Pin className="h-2.5 w-2.5 text-[var(--ui-warning)]" strokeWidth={1.75} />
          )}
        </div>
      </div>

      <div className="mt-1 flex flex-wrap gap-0.5">
        {cell.sessionNumbers.slice(0, 3).map((num) => (
          <span
            key={num}
            className="font-mono-tech rounded bg-[var(--ui-success)]/20 px-1 text-[9px] font-semibold text-[var(--ui-success)]"
          >
            S{num}
          </span>
        ))}
        {cell.isCurrentDate && (
          <span className="font-mono-tech rounded bg-[var(--ui-accent)]/25 px-1 text-[9px] font-semibold text-[var(--ui-accent-hover)]">
            Hoy
          </span>
        )}
      </div>
    </button>
  );
}
