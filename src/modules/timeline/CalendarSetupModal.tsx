import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CalendarPreset } from '@core/calendar/DateSystem';
import {
  createCalendarForPreset,
  getTotalDaysInCalendarYear,
  type CalendarHoliday,
  type CalendarSeason,
  type CustomCalendarDefinition,
  type HistoricalEra,
  type WeatherHint,
} from '@core/world/timelineEngine';
import { Modal } from '@shared/ui/Modal';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';

interface CalendarSetupModalProps {
  readonly open: boolean;
  readonly calendar: CustomCalendarDefinition;
  readonly currentPreset: CalendarPreset;
  readonly onClose: () => void;
  readonly onSave: (
    nextCalendar: CustomCalendarDefinition,
    nextPreset: CalendarPreset,
  ) => Promise<void>;
}

const PRESET_OPTIONS: readonly { readonly value: CalendarPreset; readonly label: string }[] = [
  { value: 'gregorian', label: 'Gregoriano' },
  { value: 'harptos', label: 'Forgotten Realms (Harptos)' },
  { value: 'custom', label: 'Personalizado' },
];

export function CalendarSetupModal({
  open,
  calendar,
  currentPreset,
  onClose,
  onSave,
}: CalendarSetupModalProps) {
  const [tab, setTab] = useState<'rules' | 'seasons' | 'holidays' | 'eras'>('rules');
  const [presetDraft, setPresetDraft] = useState<CalendarPreset>(currentPreset);
  const [draft, setDraft] = useState<CustomCalendarDefinition>(() => structuredClone(calendar));

  useEffect(() => {
    if (!open) return;
    setPresetDraft(currentPreset);
    setDraft(structuredClone(calendar));
  }, [open, calendar, currentPreset]);

  const totalYearDays = getTotalDaysInCalendarYear(draft);

  function handleSelectPreset(nextPreset: CalendarPreset): void {
    setPresetDraft(nextPreset);
    if (nextPreset === 'gregorian' || nextPreset === 'harptos') {
      setDraft(createCalendarForPreset(nextPreset));
    }
  }

  function updateDraftCustom(
    updater: (prev: CustomCalendarDefinition) => CustomCalendarDefinition,
  ): void {
    setDraft(updater);
    if (presetDraft !== 'custom') {
      setPresetDraft('custom');
    }
  }

  async function handleSave(): Promise<void> {
    await onSave(draft, presetDraft);
    onClose();
  }

  return (
    <Modal
      open={open}
      size="lg"
      title="Configurar Calendario, Estaciones y Eras"
      subtitle={`Año total: ${totalYearDays} días · ${draft.months.length} meses · ${draft.daysPerWeek} días/semana · ${draft.seasons.length} estaciones`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-slate rounded px-3.5 py-2 text-xs">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="btn-brass rounded px-4 py-2 text-xs font-semibold"
          >
            Guardar Calendario
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        {/* Explicit Calendar System Preset Bar (pinned above tabs) */}
        <div className="surface-recessed flex flex-wrap items-center justify-between gap-2 rounded px-3 py-2">
          <span className="font-mono-tech text-[10px] tracking-wider text-[var(--ui-text-secondary)] uppercase">
            Sistema base:
          </span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Elegir sistema de calendario">
            {PRESET_OPTIONS.map((opt) => {
              const active = presetDraft === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectPreset(opt.value)}
                  className={`rounded border px-2.5 py-1 text-xs transition-colors duration-250 ${
                    active
                      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)]/20 font-semibold text-[var(--ui-accent-hover)]'
                      : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-border-strong)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <SegmentedTabs
          ariaLabel="Secciones del calendario"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'rules', label: 'Reglas y Meses' },
            { value: 'seasons', label: `Estaciones (${draft.seasons.length})` },
            { value: 'holidays', label: `Festividades (${draft.holidays.length})` },
            { value: 'eras', label: `Eras (${draft.eras.length})` },
          ]}
        />

        {/* Fixed-height scroll container so switching tabs NEVER shifts the modal vertically */}
        <div className="h-[340px] overflow-y-auto pr-1">
          {tab === 'rules' && (
            <CalendarRulesTab
              draft={draft}
              totalYearDays={totalYearDays}
              onUpdateDraft={updateDraftCustom}
            />
          )}
          {tab === 'seasons' && (
            <CalendarSeasonsTab draft={draft} onUpdateDraft={updateDraftCustom} />
          )}
          {tab === 'holidays' && (
            <CalendarHolidaysTab draft={draft} onUpdateDraft={updateDraftCustom} />
          )}
          {tab === 'eras' && <CalendarErasTab draft={draft} onUpdateDraft={updateDraftCustom} />}
        </div>
      </div>
    </Modal>
  );
}

type DraftUpdater = (
  updater: (prev: CustomCalendarDefinition) => CustomCalendarDefinition,
) => void;

function CalendarRulesTab({
  draft,
  totalYearDays,
  onUpdateDraft,
}: {
  readonly draft: CustomCalendarDefinition;
  readonly totalYearDays: number;
  readonly onUpdateDraft: DraftUpdater;
}) {
  const [newMonthName, setNewMonthName] = useState('');
  const [newMonthDays, setNewMonthDays] = useState(30);

  function addMonth(): void {
    if (!newMonthName.trim()) return;
    onUpdateDraft((prev) => ({
      ...prev,
      months: [...prev.months, { name: newMonthName.trim(), days: Math.max(1, newMonthDays) }],
    }));
    setNewMonthName('');
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[var(--ui-text-secondary)]">Nombre del calendario</label>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => onUpdateDraft((p) => ({ ...p, name: e.target.value }))}
            className="surface-recessed w-full rounded px-2.5 py-1.5 text-[var(--ui-text)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[var(--ui-text-secondary)]">Días por semana</label>
          <input
            type="number"
            min={1}
            max={20}
            value={draft.daysPerWeek}
            onChange={(e) =>
              onUpdateDraft((p) => ({ ...p, daysPerWeek: Math.max(1, Number(e.target.value) || 7) }))
            }
            className="surface-recessed font-mono-tech w-full rounded px-2.5 py-1.5 text-[var(--ui-text)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[var(--ui-text-secondary)]">Días base por mes</label>
          <input
            type="number"
            min={1}
            max={120}
            value={draft.defaultDaysPerMonth}
            onChange={(e) =>
              onUpdateDraft((p) => ({
                ...p,
                defaultDaysPerMonth: Math.max(1, Number(e.target.value) || 30),
              }))
            }
            className="surface-recessed font-mono-tech w-full rounded px-2.5 py-1.5 text-[var(--ui-text)]"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-[var(--ui-text)]">
        <input
          type="checkbox"
          checked={draft.uniformMonthDays}
          onChange={(e) => onUpdateDraft((p) => ({ ...p, uniformMonthDays: e.target.checked }))}
        />
        Días constantes en todos los meses ({totalYearDays} días/año)
      </label>

      <div className="max-h-44 space-y-1.5 overflow-y-auto rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2.5">
        {draft.months.map((m, idx) => (
          <div key={`${m.name}-${idx}`} className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[11px] text-[var(--ui-text-muted)]">#{idx + 1}</span>
            <span className="flex-1 text-[var(--ui-text)]">{m.name}</span>
            {!draft.uniformMonthDays && (
              <input
                type="number"
                min={1}
                max={120}
                value={m.days}
                onChange={(e) =>
                  onUpdateDraft((p) => ({
                    ...p,
                    months: p.months.map((item, i) =>
                      i === idx ? { ...item, days: Math.max(1, Number(e.target.value) || 30) } : item,
                    ),
                  }))
                }
                className="surface-recessed font-mono-tech w-16 rounded px-2 py-0.5 text-center"
              />
            )}
            {draft.months.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateDraft((p) => ({ ...p, months: p.months.filter((_, i) => i !== idx) }))
                }
                className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={newMonthName}
          onChange={(e) => setNewMonthName(e.target.value)}
          placeholder="Nuevo mes..."
          className="surface-recessed flex-1 rounded px-2.5 py-1.5"
        />
        {!draft.uniformMonthDays && (
          <input
            type="number"
            min={1}
            max={120}
            value={newMonthDays}
            onChange={(e) => setNewMonthDays(Number(e.target.value) || 30)}
            className="surface-recessed font-mono-tech w-20 rounded px-2 py-1.5"
          />
        )}
        <button type="button" onClick={addMonth} className="btn-slate rounded px-3 py-1.5">
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function CalendarSeasonsTab({
  draft,
  onUpdateDraft,
}: {
  readonly draft: CustomCalendarDefinition;
  readonly onUpdateDraft: DraftUpdater;
}) {
  const [newSeasonName, setNewSeasonName] = useState('');
  const [newSeasonMonth, setNewSeasonMonth] = useState(0);
  const [newSeasonDay, setNewSeasonDay] = useState(1);
  const [newSeasonWeather, setNewSeasonWeather] = useState<WeatherHint>('temperate');

  function addSeason(): void {
    if (!newSeasonName.trim()) return;
    const item: CalendarSeason = {
      id: `season-${Date.now()}`,
      name: newSeasonName.trim(),
      startMonthIndex: newSeasonMonth,
      startDay: Math.max(1, newSeasonDay),
      weatherHint: newSeasonWeather,
    };
    onUpdateDraft((prev) => ({ ...prev, seasons: [...prev.seasons, item] }));
    setNewSeasonName('');
  }

  return (
    <div className="space-y-3 text-xs">
      <p className="text-[var(--ui-text-secondary)]">
        Define cuántas estaciones tiene el año (4 por defecto) y sus fechas fijas de cambio. El
        módulo de Clima leerá automáticamente la estación activa.
      </p>
      <div className="space-y-1.5">
        {draft.seasons.map((season) => (
          <div
            key={season.id}
            className="surface-recessed flex items-center justify-between gap-2 rounded px-3 py-2"
          >
            <div>
              <span className="font-semibold text-[var(--ui-text)]">{season.name}</span>
              <span className="ml-2 font-mono-tech text-[11px] text-[var(--ui-accent)]">
                Inicia: {season.startDay} {draft.months[season.startMonthIndex]?.name ?? 'Mes'}
              </span>
              <span className="ml-2 text-[11px] text-[var(--ui-text-muted)]">
                ({season.weatherHint})
              </span>
            </div>
            {draft.seasons.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateDraft((p) => ({
                    ...p,
                    seasons: p.seasons.filter((s) => s.id !== season.id),
                  }))
                }
                className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <input
          type="text"
          value={newSeasonName}
          onChange={(e) => setNewSeasonName(e.target.value)}
          placeholder="Estación (ej. Estación Seca)"
          className="surface-recessed rounded px-2.5 py-1.5 sm:col-span-2"
        />
        <select
          value={newSeasonMonth}
          onChange={(e) => setNewSeasonMonth(Number(e.target.value))}
          className="surface-recessed rounded px-2 py-1.5"
        >
          {draft.months.map((m, idx) => (
            <option key={`${m.name}-${idx}`} value={idx}>
              {m.name}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          max={120}
          value={newSeasonDay}
          onChange={(e) => setNewSeasonDay(Number(e.target.value) || 1)}
          className="surface-recessed font-mono-tech rounded px-2 py-1.5"
        />
        <div className="flex gap-1">
          <select
            value={newSeasonWeather}
            onChange={(e) => setNewSeasonWeather(e.target.value as WeatherHint)}
            className="surface-recessed flex-1 rounded px-1.5 py-1.5"
          >
            <option value="temperate">Templado</option>
            <option value="rainy">Lluvioso</option>
            <option value="hot">Cálido</option>
            <option value="cold">Frío</option>
            <option value="stormy">Tormentoso</option>
            <option value="arcane">Arcano</option>
          </select>
          <button type="button" onClick={addSeason} className="btn-slate rounded px-2.5 py-1.5">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function CalendarHolidaysTab({
  draft,
  onUpdateDraft,
}: {
  readonly draft: CustomCalendarDefinition;
  readonly onUpdateDraft: DraftUpdater;
}) {
  const [newHolName, setNewHolName] = useState('');
  const [newHolMonth, setNewHolMonth] = useState(0);
  const [newHolDay, setNewHolDay] = useState(1);

  function addHoliday(): void {
    if (!newHolName.trim()) return;
    const item: CalendarHoliday = {
      id: `hol-${Date.now()}`,
      name: newHolName.trim(),
      monthIndex: newHolMonth,
      day: Math.max(1, newHolDay),
      description: '',
      isPublic: true,
    };
    onUpdateDraft((prev) => ({ ...prev, holidays: [...prev.holidays, item] }));
    setNewHolName('');
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="space-y-1.5">
        {draft.holidays.map((hol) => (
          <div
            key={hol.id}
            className="surface-recessed flex items-center justify-between gap-2 rounded px-3 py-2"
          >
            <div>
              <span className="font-semibold text-[var(--ui-text)]">{hol.name}</span>
              <span className="ml-2 font-mono-tech text-[11px] text-[var(--ui-accent)]">
                {hol.day} {draft.months[hol.monthIndex]?.name ?? 'Mes'}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateDraft((p) => ({
                  ...p,
                  holidays: p.holidays.filter((h) => h.id !== hol.id),
                }))
              }
              className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <input
          type="text"
          value={newHolName}
          onChange={(e) => setNewHolName(e.target.value)}
          placeholder="Festividad fija..."
          className="surface-recessed rounded px-2.5 py-1.5 sm:col-span-2"
        />
        <select
          value={newHolMonth}
          onChange={(e) => setNewHolMonth(Number(e.target.value))}
          className="surface-recessed rounded px-2 py-1.5"
        >
          {draft.months.map((m, idx) => (
            <option key={`${m.name}-${idx}`} value={idx}>
              {m.name}
            </option>
          ))}
        </select>
        <div className="flex gap-1.5">
          <input
            type="number"
            min={1}
            max={120}
            value={newHolDay}
            onChange={(e) => setNewHolDay(Number(e.target.value) || 1)}
            className="surface-recessed font-mono-tech w-16 rounded px-2 py-1.5"
          />
          <button type="button" onClick={addHoliday} className="btn-slate flex-1 rounded px-2.5 py-1.5">
            + Añadir
          </button>
        </div>
      </div>
    </div>
  );
}

function CalendarErasTab({
  draft,
  onUpdateDraft,
}: {
  readonly draft: CustomCalendarDefinition;
  readonly onUpdateDraft: DraftUpdater;
}) {
  const [newEraName, setNewEraName] = useState('');
  const [newEraCode, setNewEraCode] = useState('');
  const [newEraStart, setNewEraStart] = useState(1);
  const [newEraEnd, setNewEraEnd] = useState('');

  function addEra(): void {
    if (!newEraName.trim() || !newEraCode.trim()) return;
    const endYear = newEraEnd.trim() ? Number.parseInt(newEraEnd, 10) : null;
    const item: HistoricalEra = {
      id: `era-${Date.now()}`,
      name: newEraName.trim(),
      shortCode: newEraCode.trim().toUpperCase(),
      startYear: newEraStart,
      endYear: Number.isNaN(endYear ?? 0) ? null : endYear,
      summary: '',
    };
    onUpdateDraft((prev) => ({ ...prev, eras: [...prev.eras, item] }));
    setNewEraName('');
    setNewEraCode('');
    setNewEraEnd('');
  }

  return (
    <div className="space-y-3 text-xs">
      <p className="text-[var(--ui-text-secondary)]">
        Las eras pueden tener duraciones irregulares (deja el año final vacío para la era actual).
      </p>
      <div className="space-y-1.5">
        {draft.eras.map((era) => (
          <div
            key={era.id}
            className="surface-recessed flex items-center justify-between gap-2 rounded px-3 py-2"
          >
            <div>
              <span className="font-semibold text-[var(--ui-text)]">{era.name}</span>
              <span className="ml-2 font-mono-tech text-[11px] text-[var(--ui-accent)]">
                [{era.shortCode}] {era.startYear} → {era.endYear ?? 'Presente'}
              </span>
            </div>
            {draft.eras.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateDraft((p) => ({ ...p, eras: p.eras.filter((e) => e.id !== era.id) }))
                }
                className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <input
          type="text"
          value={newEraName}
          onChange={(e) => setNewEraName(e.target.value)}
          placeholder="Nombre de era"
          className="surface-recessed rounded px-2.5 py-1.5 sm:col-span-2"
        />
        <input
          type="text"
          maxLength={10}
          value={newEraCode}
          onChange={(e) => setNewEraCode(e.target.value)}
          placeholder="Sigla (EA)"
          className="surface-recessed rounded px-2 py-1.5"
        />
        <input
          type="number"
          value={newEraStart}
          onChange={(e) => setNewEraStart(Number(e.target.value) || 1)}
          placeholder="Año inicio"
          className="surface-recessed font-mono-tech rounded px-2 py-1.5"
        />
        <div className="flex gap-1">
          <input
            type="number"
            value={newEraEnd}
            onChange={(e) => setNewEraEnd(e.target.value)}
            placeholder="Fin (vacío)"
            className="surface-recessed font-mono-tech w-full rounded px-2 py-1.5"
          />
          <button type="button" onClick={addEra} className="btn-slate rounded px-2.5 py-1.5">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
