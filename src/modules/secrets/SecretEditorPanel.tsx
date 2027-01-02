import { useState } from 'react';
import {
  CheckSquare,
  KeyRound,
  Lock,
  MonitorPlay,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  isSecretRevealedStatus,
  type SecretCategory,
  type SecretClue,
  type SecretEntry,
  type SecretImpact,
  type SecretStatus,
  type SecretTrigger,
} from '@core/world/secretsEngine';

interface SecretEditorPanelProps {
  readonly draft: SecretEntry;
  readonly isExisting: boolean;
  readonly currentDateIso: string;
  readonly onChange: (updater: (prev: SecretEntry) => SecretEntry) => void;
  readonly onSave: (event: React.FormEvent) => void;
  readonly onDelete: () => void;
  readonly onProjectClue: (clue: SecretClue) => void;
}

export function SecretEditorPanel({
  draft,
  isExisting,
  currentDateIso,
  onChange,
  onSave,
  onDelete,
  onProjectClue,
}: SecretEditorPanelProps) {
  const [newClueText, setNewClueText] = useState('');
  const [newTriggerKind, setNewTriggerKind] = useState<SecretTrigger['kind']>('skill_dc');
  const [newTriggerCond, setNewTriggerCond] = useState('');
  const [newTriggerDc, setNewTriggerDc] = useState(15);

  function addClue(): void {
    if (!newClueText.trim()) return;
    const clue: SecretClue = {
      id: `clue-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text: newClueText.trim(),
      delivered: false,
      deliveredDateIso: '',
    };
    onChange((prev) => ({ ...prev, clues: [...prev.clues, clue] }));
    setNewClueText('');
  }

  function toggleClue(clueId: string): void {
    onChange((prev) => ({
      ...prev,
      clues: prev.clues.map((c) =>
        c.id === clueId
          ? {
              ...c,
              delivered: !c.delivered,
              deliveredDateIso: !c.delivered ? currentDateIso : '',
            }
          : c,
      ),
    }));
  }

  function addTrigger(): void {
    if (!newTriggerCond.trim()) return;
    const trigger: SecretTrigger = {
      id: `trig-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: newTriggerKind,
      conditionText: newTriggerCond.trim(),
      dc: newTriggerKind === 'skill_dc' ? newTriggerDc : undefined,
      triggerDateIso: newTriggerKind === 'date' ? currentDateIso : undefined,
    };
    onChange((prev) => ({ ...prev, triggers: [...prev.triggers, trigger] }));
    setNewTriggerCond('');
  }

  const isRevealed = isSecretRevealedStatus(draft.status);

  return (
    <form onSubmit={onSave} className="mx-auto max-w-4xl space-y-5">
      <section className="surface-raised space-y-4 rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
            <span className="font-mono-tech text-[11px] text-[var(--ui-accent)] uppercase">
              Bóveda Confidencial del DM · Aislado de Segunda Pantalla
            </span>
          </div>
          {draft.linkedTimelineEventId && (
            <span className="font-mono-tech rounded border border-[var(--ui-success)]/50 bg-[var(--ui-success)]/10 px-2 py-0.5 text-[10px] text-[var(--ui-success)]">
              Registrado en Crónicas del Tiempo
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="sec-title" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Título interno del secreto *
            </label>
            <input
              id="sec-title"
              type="text"
              required
              value={draft.title}
              onChange={(e) => onChange((p) => ({ ...p, title: e.target.value }))}
              placeholder="Ej: El concejal vende los relevos de la guardia"
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="sec-status" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                Estado
              </label>
              <select
                id="sec-status"
                value={draft.status}
                onChange={(e) =>
                  onChange((p) => ({ ...p, status: e.target.value as SecretStatus }))
                }
                className="surface-recessed w-full rounded px-2 py-2 text-xs text-[var(--ui-text)]"
              >
                <option value="hidden">Oculto</option>
                <option value="clue">Indicio</option>
                <option value="revealed_party">Revelado (Grupo)</option>
                <option value="public_world">Público (Mundo)</option>
              </select>
            </div>
            <div>
              <label htmlFor="sec-cat" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                Categoría
              </label>
              <select
                id="sec-cat"
                value={draft.category}
                onChange={(e) =>
                  onChange((p) => ({ ...p, category: e.target.value as SecretCategory }))
                }
                className="surface-recessed w-full rounded px-2 py-2 text-xs text-[var(--ui-text)]"
              >
                <option value="conspiracy">Conspiración</option>
                <option value="pc_secret">Secreto PJ</option>
                <option value="npc_agenda">Agenda PNJ</option>
                <option value="arcane">Arcano</option>
                <option value="betrayal">Traición</option>
                <option value="relic">Reliquia</option>
              </select>
            </div>
            <div>
              <label htmlFor="sec-impact" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                Impacto
              </label>
              <select
                id="sec-impact"
                value={draft.impact}
                onChange={(e) =>
                  onChange((p) => ({ ...p, impact: e.target.value as SecretImpact }))
                }
                className="surface-recessed w-full rounded px-2 py-2 text-xs text-[var(--ui-text)]"
              >
                <option value="minor">Menor</option>
                <option value="arc">Arco</option>
                <option value="campaign">Campaña</option>
              </select>
            </div>
          </div>
        </div>

        {isRevealed && (
          <div className="surface-recessed grid grid-cols-1 gap-3 rounded border border-[var(--ui-accent)]/50 p-3 text-xs sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ui-accent)]">
                Fecha de revelación (se guarda en Línea Temporal)
              </label>
              <input
                type="date"
                value={draft.revealedDateIso || currentDateIso}
                onChange={(e) => onChange((p) => ({ ...p, revealedDateIso: e.target.value }))}
                className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">
                Quién lo descubrió / reveló
              </label>
              <input
                type="text"
                value={draft.revealedBy}
                onChange={(e) => onChange((p) => ({ ...p, revealedBy: e.target.value }))}
                placeholder="Ej: Lyra Vientoplata"
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1.5"
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="sec-truth" className="mb-1 block text-xs font-semibold text-[var(--ui-accent)]">
            La Verdad Completa (Solo DM)
          </label>
          <textarea
            id="sec-truth"
            rows={4}
            value={draft.truthText}
            onChange={(e) => onChange((p) => ({ ...p, truthText: e.target.value }))}
            placeholder="Describe la verdad real detrás de este misterio..."
            className="surface-recessed w-full rounded px-3 py-2 text-xs leading-relaxed text-[var(--ui-text)]"
          />
        </div>
      </section>

      {/* Gradual Clues */}
      <section className="surface-raised space-y-3 rounded-md p-5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-display inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ui-text)]">
            <CheckSquare className="h-4 w-4 text-[var(--ui-accent)]" />
            Pistas Graduales ({draft.clues.length})
          </span>
          <span className="text-[11px] text-[var(--ui-text-muted)]">
            Puedes proyectar pistas sueltas sin exponer la verdad completa.
          </span>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newClueText}
            onChange={(e) => setNewClueText(e.target.value)}
            placeholder="Nueva pista entregable al grupo..."
            className="surface-recessed flex-1 rounded px-3 py-1.5 text-[var(--ui-text)]"
          />
          <button type="button" onClick={addClue} className="btn-slate rounded px-3 py-1.5">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <ul className="space-y-2">
          {draft.clues.map((clue) => (
            <li
              key={clue.id}
              className="surface-recessed flex items-center justify-between gap-2 rounded px-3 py-2"
            >
              <label className="flex flex-1 cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  checked={clue.delivered}
                  onChange={() => toggleClue(clue.id)}
                  className="mt-0.5"
                />
                <span
                  className={
                    clue.delivered
                      ? 'text-[var(--ui-text-muted)] line-through'
                      : 'text-[var(--ui-text)]'
                  }
                >
                  {clue.text}
                </span>
              </label>
              <button
                type="button"
                onClick={() => onProjectClue(clue)}
                className="btn-slate inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[10px]"
                title="Proyectar solo esta pista en Segunda Pantalla"
              >
                <MonitorPlay className="h-3 w-3" />
                Pista
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({ ...p, clues: p.clues.filter((c) => c.id !== clue.id) }))
                }
                className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Reveal Triggers */}
      <section className="surface-raised space-y-3 rounded-md p-5 text-xs">
        <span className="font-display inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ui-text)]">
          <KeyRound className="h-4 w-4 text-[var(--ui-accent)]" />
          Disparadores de Revelación ({draft.triggers.length})
        </span>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <select
            value={newTriggerKind}
            onChange={(e) => setNewTriggerKind(e.target.value as SecretTrigger['kind'])}
            className="surface-recessed rounded px-2 py-1.5 sm:col-span-3"
          >
            <option value="skill_dc">Habilidad + CD</option>
            <option value="narrative">Condición narrativa</option>
            <option value="date">Fecha límite</option>
          </select>
          <input
            type="text"
            value={newTriggerCond}
            onChange={(e) => setNewTriggerCond(e.target.value)}
            placeholder="Ej: Perspicacia al interrogar al magistrado"
            className="surface-recessed rounded px-2.5 py-1.5 sm:col-span-6"
          />
          {newTriggerKind === 'skill_dc' && (
            <input
              type="number"
              min={1}
              max={40}
              value={newTriggerDc}
              onChange={(e) => setNewTriggerDc(Number(e.target.value) || 15)}
              className="surface-recessed font-mono-tech rounded px-2 py-1.5 text-center sm:col-span-1"
            />
          )}
          <button
            type="button"
            onClick={addTrigger}
            className={`btn-slate rounded px-3 py-1.5 ${newTriggerKind === 'skill_dc' ? 'sm:col-span-2' : 'sm:col-span-3'}`}
          >
            + Disparador
          </button>
        </div>

        <ul className="space-y-1.5">
          {draft.triggers.map((trig) => (
            <li
              key={trig.id}
              className="surface-recessed flex items-center justify-between gap-2 rounded px-3 py-1.5"
            >
              <span>
                <Sparkles className="mr-1.5 inline h-3 w-3 text-[var(--ui-accent)]" />
                {trig.conditionText}
                {trig.dc ? (
                  <strong className="font-mono-tech ml-2 text-[var(--ui-accent)]">CD {trig.dc}</strong>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() =>
                  onChange((p) => ({
                    ...p,
                    triggers: p.triggers.filter((t) => t.id !== trig.id),
                  }))
                }
                className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {isExisting ? (
          <button
            type="button"
            onClick={onDelete}
            className="btn-slate inline-flex items-center gap-1.5 rounded px-3 py-2 text-xs text-[var(--ui-danger)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar Secreto
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          className="btn-brass inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold"
        >
          <Save className="h-4 w-4" strokeWidth={1.75} />
          {isRevealed
            ? 'Guardar y Registrar Revelación en Crónicas'
            : 'Guardar Secreto en Bóveda'}
        </button>
      </div>
    </form>
  );
}
