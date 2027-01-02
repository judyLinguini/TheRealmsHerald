import { AlertTriangle, TrendingUp } from 'lucide-react';
import type { OpinionRecord, OpinionTierBracket } from '@core/world/publicOpinionEngine';
import { ReputationCalculatorCard } from './ReputationCalculatorCard';

interface OpinionActiveRecordPanelProps {
  readonly activeRecord: OpinionRecord;
  readonly activeTier: OpinionTierBracket;
  readonly tiers: readonly OpinionTierBracket[];
  readonly currentDateIso: string;
  readonly incidentSummary: string;
  readonly repDelta: number;
  readonly notDelta: number;
  readonly syncToTimeline: boolean;
  readonly onAdjustAxes: (rep: number, not: number) => void;
  readonly onIncidentSummaryChange: (value: string) => void;
  readonly onRepDeltaChange: (value: number) => void;
  readonly onNotDeltaChange: (value: number) => void;
  readonly onSyncToTimelineChange: (value: boolean) => void;
  readonly onLogIncident: (event: React.FormEvent) => void;
}

export function OpinionActiveRecordPanel({
  activeRecord,
  activeTier,
  tiers,
  currentDateIso,
  incidentSummary,
  repDelta,
  notDelta,
  syncToTimeline,
  onAdjustAxes,
  onIncidentSummaryChange,
  onRepDeltaChange,
  onNotDeltaChange,
  onSyncToTimelineChange,
  onLogIncident,
}: OpinionActiveRecordPanelProps) {
  const repLabel =
    activeRecord.reputation >= 0 ? `+${activeRecord.reputation}` : String(activeRecord.reputation);

  return (
    <>
      <section className="surface-raised space-y-4 rounded-md p-5">
        <div className="flex min-h-[68px] items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="font-mono-tech text-[11px] text-[var(--ui-accent)] uppercase">
              {activeRecord.targetType === 'kingdom' ? 'Reino' : 'Facción'} · {activeTier.label}
            </span>
            <h2 className="font-display truncate text-xl font-bold text-[var(--ui-text)]">
              {activeRecord.targetName}
            </h2>
            <p className="mt-1 line-clamp-2 text-xs text-[var(--ui-text-secondary)]">
              {activeTier.guardAttitude}
            </p>
          </div>
          {activeRecord.reputation <= -40 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--ui-danger)]/60 bg-[var(--ui-danger)]/10 px-2.5 py-1 text-xs font-semibold text-[var(--ui-danger)]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Umbral Crítico: Buscados
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="surface-recessed space-y-2 rounded p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--ui-text-secondary)]">Reputación (-100 a +100)</span>
              <span className="font-mono-tech text-sm font-bold text-[var(--ui-accent)]">
                {repLabel}
              </span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              value={activeRecord.reputation}
              onChange={(e) => onAdjustAxes(Number(e.target.value), activeRecord.notoriety)}
              className="w-full accent-[var(--ui-accent)]"
            />
            <div className="flex gap-1.5">
              {[-10, -5, 5, 10].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onAdjustAxes(activeRecord.reputation + d, activeRecord.notoriety)}
                  className="btn-slate font-mono-tech flex-1 rounded py-1 text-[11px]"
                >
                  {d > 0 ? `+${d}` : d}
                </button>
              ))}
            </div>
          </div>

          <div className="surface-recessed space-y-2 rounded p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--ui-text-secondary)]">
                Notoriedad / Exposición (0 a 100)
              </span>
              <span className="font-mono-tech text-sm font-bold text-[var(--ui-text)]">
                {activeRecord.notoriety}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={activeRecord.notoriety}
              onChange={(e) => onAdjustAxes(activeRecord.reputation, Number(e.target.value))}
              className="w-full accent-[var(--ui-accent)]"
            />
            <p className="text-[11px] text-[var(--ui-text-muted)]">
              A mayor notoriedad, más peso en Intimidación pero más difícil pasar inadvertidos en
              Engaño.
            </p>
          </div>
        </div>
      </section>

      <ReputationCalculatorCard
        targetName={activeRecord.targetName}
        reputation={activeRecord.reputation}
        notoriety={activeRecord.notoriety}
        tiers={tiers}
      />

      <form onSubmit={onLogIncident} className="surface-raised space-y-3 rounded-md p-5 text-xs">
        <div className="flex items-center gap-2 text-[var(--ui-accent)]">
          <TrendingUp className="h-4 w-4" />
          <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
            Registrar Evento que Modifica Opinión
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
          <input
            type="text"
            required
            value={incidentSummary}
            onChange={(e) => onIncidentSummaryChange(e.target.value)}
            placeholder="Qué ocurrió (ej. Salvaron la caravana de acero)..."
            className="surface-recessed rounded px-3 py-2 text-[var(--ui-text)] md:col-span-6"
          />
          <input
            type="number"
            min={-100}
            max={100}
            value={repDelta}
            onChange={(e) => onRepDeltaChange(Number(e.target.value) || 0)}
            aria-label="Cambio de reputación"
            className="surface-recessed font-mono-tech rounded px-2 py-2 text-center md:col-span-2"
          />
          <input
            type="number"
            min={-100}
            max={100}
            value={notDelta}
            onChange={(e) => onNotDeltaChange(Number(e.target.value) || 0)}
            aria-label="Cambio de notoriedad"
            className="surface-recessed font-mono-tech rounded px-2 py-2 text-center md:col-span-2"
          />
          <button type="submit" className="btn-brass rounded px-3 py-2 font-semibold md:col-span-2">
            Registrar
          </button>
        </div>
        <label className="inline-flex items-center gap-2 text-[var(--ui-text-secondary)]">
          <input
            type="checkbox"
            checked={syncToTimeline}
            onChange={(e) => onSyncToTimelineChange(e.target.checked)}
          />
          Guardar automáticamente como pin en Crónicas del Tiempo ({currentDateIso})
        </label>

        {activeRecord.incidents.length > 0 && (
          <ul className="space-y-1.5 border-t border-[var(--ui-border)] pt-3">
            {activeRecord.incidents.slice(0, 10).map((inc) => (
              <li
                key={inc.id}
                className="surface-recessed flex items-center justify-between gap-2 rounded px-3 py-1.5"
              >
                <span className="text-[var(--ui-text)]">
                  <span className="font-mono-tech mr-2 text-[var(--ui-text-muted)]">
                    {inc.dateIso}
                  </span>
                  {inc.summary}
                </span>
                <span className="font-mono-tech shrink-0 text-[var(--ui-accent)]">
                  Rep {inc.reputationDelta >= 0 ? `+${inc.reputationDelta}` : inc.reputationDelta} ·
                  Not {inc.notorietyDelta >= 0 ? `+${inc.notorietyDelta}` : inc.notorietyDelta}
                </span>
              </li>
            ))}
          </ul>
        )}
      </form>
    </>
  );
}
