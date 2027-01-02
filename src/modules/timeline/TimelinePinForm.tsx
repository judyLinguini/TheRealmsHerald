import { useState } from 'react';
import { Pin, Plus } from 'lucide-react';
import type { Campaign } from '@core/campaign/schemas';
import type {
  TimelineEventCategory,
  TimelineEventPin,
  TimelineOpinionImpact,
  TimelinePinScope,
} from '@core/world/timelineEngine';
import { getAllAtlasPins } from '@core/world/worldAtlas';

interface TimelinePinFormProps {
  readonly campaign: Campaign;
  readonly activeEraId: string;
  readonly onCreatePin: (pin: TimelineEventPin) => Promise<void>;
  readonly onQuickRegisterEntity?: () => void;
}

export function TimelinePinForm({
  campaign,
  activeEraId,
  onCreatePin,
  onQuickRegisterEntity,
}: TimelinePinFormProps) {
  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState(campaign.currentDateIso);
  const [scope, setScope] = useState<TimelinePinScope>('event');
  const [category, setCategory] = useState<TimelineEventCategory>('party');
  const [isCountdown, setIsCountdown] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [rememberedText, setRememberedText] = useState('');
  const [mapPinId, setMapPinId] = useState('');
  const [publicSummary, setPublicSummary] = useState('');
  const [dmNotes, setDmNotes] = useState('');

  const [applyOpinion, setApplyOpinion] = useState(false);
  const [opinionTargetKey, setOpinionTargetKey] = useState(
    campaign.worldAtlas.kingdoms[0] ? `kingdom:${campaign.worldAtlas.kingdoms[0].id}` : '',
  );
  const [reputationDelta, setReputationDelta] = useState(10);
  const [notorietyDelta, setNotorietyDelta] = useState(5);

  const allPins = getAllAtlasPins(campaign.worldAtlas);
  const opinionTargets = [
    ...campaign.worldAtlas.kingdoms.map((k) => ({
      key: `kingdom:${k.id}`,
      type: 'kingdom' as const,
      id: k.id,
      name: k.name,
    })),
    ...campaign.worldAtlas.factions.map((f) => ({
      key: `faction:${f.id}`,
      type: 'faction' as const,
      id: f.id,
      name: f.name,
    })),
  ];

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!title.trim()) return;

    const chosenTarget = opinionTargets.find((t) => t.key === opinionTargetKey);
    const opinionImpact: TimelineOpinionImpact | null =
      applyOpinion && chosenTarget
        ? {
            targetType: chosenTarget.type,
            targetId: chosenTarget.id,
            targetName: chosenTarget.name,
            reputationDelta,
            notorietyDelta,
          }
        : null;

    const rememberedBy = rememberedText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    await onCreatePin({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      dateIso,
      eraId: activeEraId,
      scope,
      category,
      isCountdown,
      isResolved: !isCountdown,
      isPublic,
      kingdomIds: chosenTarget?.type === 'kingdom' ? [chosenTarget.id] : [],
      factionIds: chosenTarget?.type === 'faction' ? [chosenTarget.id] : [],
      rememberedBy,
      mapPinId,
      publicSummary: publicSummary.trim(),
      dmNotes: dmNotes.trim(),
      opinionImpact,
      sourceModule: 'timeline',
      createdAt: new Date().toISOString(),
    });

    setTitle('');
    setRememberedText('');
    setPublicSummary('');
    setDmNotes('');
    setApplyOpinion(false);
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="surface-raised space-y-3 rounded-md p-5">
      <div className="flex items-center gap-2 text-[var(--ui-accent)]">
        <Pin className="h-4 w-4" strokeWidth={1.75} />
        <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
          Fijar Hito / Pin en la Línea Temporal
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-4">
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título del suceso o hito *"
          className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)] md:col-span-2"
        />
        <input
          type="date"
          value={dateIso}
          onChange={(e) => setDateIso(e.target.value)}
          className="surface-recessed font-mono-tech rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
        />
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as TimelinePinScope)}
          className="surface-recessed rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
        >
          <option value="event">Suceso</option>
          <option value="player">Hito de Jugadores</option>
          <option value="world">Historia del Mundo</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as TimelineEventCategory)}
          className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
        >
          <option value="party">Aventura del Grupo</option>
          <option value="political">Político</option>
          <option value="conflict">Guerra / Conflicto</option>
          <option value="arcane">Arcano</option>
          <option value="social">Social / Festival</option>
          <option value="villain_clock">Reloj de Villano</option>
        </select>

        <select
          value={mapPinId}
          onChange={(e) => setMapPinId(e.target.value)}
          className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
        >
          <option value="">Lugar en el Mapa (opcional)</option>
          {allPins.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={rememberedText}
          onChange={(e) => setRememberedText(e.target.value)}
          placeholder="Recordado por (ej. Valoria, Capitana Valen)"
          className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
        />
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        <textarea
          rows={2}
          value={publicSummary}
          onChange={(e) => setPublicSummary(e.target.value)}
          placeholder="Crónica pública (proyectable a jugadores)..."
          className="surface-recessed rounded px-3 py-1.5 text-xs text-[var(--ui-text)]"
        />
        <textarea
          rows={2}
          value={dmNotes}
          onChange={(e) => setDmNotes(e.target.value)}
          placeholder="Consecuencias y notas privadas del DM..."
          className="surface-recessed rounded px-3 py-1.5 text-xs text-[var(--ui-text)]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ui-text-secondary)]">
        <label className="inline-flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={isCountdown}
            onChange={(e) => setIsCountdown(e.target.checked)}
          />
          Cuenta regresiva / Plazo futuro
        </label>
        <label className="inline-flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
          />
          Visible para jugadores
        </label>
        <label className="inline-flex items-center gap-1.5 text-[var(--ui-accent)]">
          <input
            type="checkbox"
            checked={applyOpinion}
            onChange={(e) => setApplyOpinion(e.target.checked)}
          />
          Impactar Opinión Pública automáticamente
        </label>
      </div>

      {applyOpinion && (
        <div className="surface-recessed grid grid-cols-1 gap-2 rounded border border-[var(--ui-accent)]/40 p-3 text-xs sm:grid-cols-3">
          <div className="flex gap-1.5">
            <select
              value={opinionTargetKey}
              onChange={(e) => setOpinionTargetKey(e.target.value)}
              className="flex-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)]"
            >
              {opinionTargets.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.type === 'kingdom' ? 'Reino' : 'Facción'}: {t.name}
                </option>
              ))}
            </select>
            {onQuickRegisterEntity && (
              <button
                type="button"
                onClick={onQuickRegisterEntity}
                title="Registrar reino o facción sin abrir el Atlas"
                className="btn-slate rounded px-2 py-1 text-[11px]"
              >
                +
              </button>
            )}
          </div>
          <label className="flex items-center gap-2">
            <span>Reputación:</span>
            <input
              type="number"
              min={-100}
              max={100}
              value={reputationDelta}
              onChange={(e) => setReputationDelta(Number(e.target.value) || 0)}
              className="font-mono-tech w-16 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-center"
            />
          </label>
          <label className="flex items-center gap-2">
            <span>Notoriedad:</span>
            <input
              type="number"
              min={-100}
              max={100}
              value={notorietyDelta}
              onChange={(e) => setNotorietyDelta(Number(e.target.value) || 0)}
              className="font-mono-tech w-16 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-center"
            />
          </label>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          className="btn-brass inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-3.5 w-3.5" />
          Fijar Pin en Crónicas
        </button>
      </div>
    </form>
  );
}
