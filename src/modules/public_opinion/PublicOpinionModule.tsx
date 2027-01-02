import { useState } from 'react';
import {
  AlertTriangle,
  MonitorPlay,
  Newspaper,
  Plus,
  Settings,
  TrendingUp,
} from 'lucide-react';
import type { ActionLogEntry, Campaign, EditorialDraft } from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import {
  applyOpinionDeltaToRecords,
  clampNotoriety,
  clampReputation,
  detectOpinionThresholdCrossing,
  resolveTierForReputation,
  type OpinionRecord,
  type OpinionTargetType,
  type OpinionTierBracket,
} from '@core/world/publicOpinionEngine';
import type { TimelineEventPin } from '@core/world/timelineEngine';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { OpinionTierConfigModal } from './OpinionTierConfigModal';
import { ReputationCalculatorCard } from './ReputationCalculatorCard';

export interface PublicOpinionModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
  readonly onQueueDraft: (draft: Omit<EditorialDraft, 'id' | 'createdAt'>) => Promise<void>;
}

export default function PublicOpinionModule({
  campaign,
  locale,
  onSaveCampaign,
  onQueueDraft,
}: PublicOpinionModuleProps) {
  const { notify } = useToast();
  const opinion = campaign.publicOpinion;
  const records = opinion.records;

  const [selectedId, setSelectedId] = useState<string | null>(records[0]?.id ?? null);
  const [tiersModalOpen, setTiersModalOpen] = useState(false);

  const [newTargetKey, setNewTargetKey] = useState(
    campaign.worldAtlas.kingdoms[0] ? `kingdom:${campaign.worldAtlas.kingdoms[0].id}` : '',
  );

  const [incidentSummary, setIncidentSummary] = useState('');
  const [repDelta, setRepDelta] = useState(10);
  const [notDelta, setNotDelta] = useState(5);
  const [syncToTimeline, setSyncToTimeline] = useState(true);

  const activeRecord = records.find((r) => r.id === selectedId) ?? records[0] ?? null;
  const activeTier = activeRecord
    ? resolveTierForReputation(activeRecord.reputation, opinion.tiers)
    : null;

  const availableTargets = [
    ...campaign.worldAtlas.kingdoms.map((k) => ({
      key: `kingdom:${k.id}`,
      type: 'kingdom' as OpinionTargetType,
      id: k.id,
      name: k.name,
    })),
    ...campaign.worldAtlas.factions.map((f) => ({
      key: `faction:${f.id}`,
      type: 'faction' as OpinionTargetType,
      id: f.id,
      name: f.name,
    })),
  ];

  async function handleTrackTarget(): Promise<void> {
    const target = availableTargets.find((t) => t.key === newTargetKey);
    if (!target) return;
    const existing = records.find(
      (r) => r.targetType === target.type && r.targetId === target.id,
    );
    if (existing) {
      setSelectedId(existing.id);
      return;
    }
    const created: OpinionRecord = {
      id: `op-${target.type}-${target.id}`,
      targetType: target.type,
      targetId: target.id,
      targetName: target.name,
      reputation: 0,
      notoriety: 10,
      customNotes: '',
      incidents: [],
      updatedAt: new Date().toISOString(),
    };
    await onSaveCampaign(
      {
        ...campaign,
        publicOpinion: { ...opinion, records: [created, ...records] },
      },
      'public_opinion',
    );
    setSelectedId(created.id);
  }

  async function handleAdjustAxes(rep: number, not: number): Promise<void> {
    if (!activeRecord) return;
    const nextRep = clampReputation(rep);
    const nextNot = clampNotoriety(not);
    const alert = detectOpinionThresholdCrossing(activeRecord.reputation, nextRep);
    const nextRecords = records.map((r) =>
      r.id === activeRecord.id
        ? { ...r, reputation: nextRep, notoriety: nextNot, updatedAt: new Date().toISOString() }
        : r,
    );
    await onSaveCampaign(
      { ...campaign, publicOpinion: { ...opinion, records: nextRecords } },
      'public_opinion',
    );
    eventBus.emit('opinion.changed', {
      campaignId: campaign.id,
      targetType: activeRecord.targetType,
      targetName: activeRecord.targetName,
      reputation: nextRep,
      notoriety: nextNot,
    });
    if (alert === 'wanted_crisis') {
      notify(
        `Alerta en ${activeRecord.targetName}: reputación crítica (<= -40). Sugerencia: emitir cartel de Se Busca.`,
        'info',
      );
    } else if (alert === 'heroic_acclaim') {
      notify(
        `Hito en ${activeRecord.targetName}: aclamación heroica (>= +50). Sugerencia: publicar crónica en prensa.`,
        'success',
      );
    }
  }

  async function handleLogIncident(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!activeRecord || !incidentSummary.trim()) return;

    const nowIso = new Date().toISOString();
    const timelineEventId = syncToTimeline ? `evt-op-${Date.now()}` : '';
    const { nextRecords, updatedRecord } = applyOpinionDeltaToRecords({
      records,
      targetType: activeRecord.targetType,
      targetId: activeRecord.targetId,
      targetName: activeRecord.targetName,
      reputationDelta: repDelta,
      notorietyDelta: notDelta,
      incident: {
        id: `inc-${Date.now()}`,
        dateIso: campaign.currentDateIso,
        summary: incidentSummary.trim(),
        reputationDelta: repDelta,
        notorietyDelta: notDelta,
        linkedTimelineEventId: timelineEventId,
        witnessNpcName: '',
        createdAt: nowIso,
      },
    });

    let nextTimelineEvents = campaign.timeline.events;
    if (syncToTimeline) {
      const timelinePin: TimelineEventPin = {
        id: timelineEventId,
        title: `${activeRecord.targetName}: ${incidentSummary.trim()}`,
        dateIso: campaign.currentDateIso,
        eraId: '',
        scope: 'player',
        category: 'social',
        isCountdown: false,
        isResolved: true,
        isPublic: true,
        kingdomIds: activeRecord.targetType === 'kingdom' ? [activeRecord.targetId] : [],
        factionIds: activeRecord.targetType === 'faction' ? [activeRecord.targetId] : [],
        rememberedBy: [activeRecord.targetName],
        mapPinId: '',
        publicSummary: `Reputación ${repDelta >= 0 ? `+${repDelta}` : repDelta} · Notoriedad ${notDelta >= 0 ? `+${notDelta}` : notDelta}.`,
        dmNotes: '',
        opinionImpact: {
          targetType: activeRecord.targetType,
          targetId: activeRecord.targetId,
          targetName: activeRecord.targetName,
          reputationDelta: repDelta,
          notorietyDelta: notDelta,
        },
        sourceModule: 'public_opinion',
        createdAt: nowIso,
      };
      nextTimelineEvents = [timelinePin, ...nextTimelineEvents].slice(0, 500);
    }

    const logEntry: ActionLogEntry = {
      id: `log-${Date.now()}`,
      sourceModule: 'public_opinion',
      action: 'opinion.changed',
      summary: `Opinión en "${activeRecord.targetName}": Rep ${updatedRecord.reputation} (${repDelta >= 0 ? `+${repDelta}` : repDelta}), Notoriedad ${updatedRecord.notoriety}.`,
      impact: 'global',
      timestamp: nowIso,
    };

    await onSaveCampaign(
      {
        ...campaign,
        publicOpinion: { ...opinion, records: nextRecords },
        timeline: { ...campaign.timeline, events: nextTimelineEvents },
        actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'public_opinion',
    );
    eventBus.emit('opinion.changed', {
      campaignId: campaign.id,
      targetType: activeRecord.targetType,
      targetName: activeRecord.targetName,
      reputation: updatedRecord.reputation,
      notoriety: updatedRecord.notoriety,
    });
    setIncidentSummary('');
    notify(
      syncToTimeline
        ? 'Incidente aplicado y registrado automáticamente en Crónicas del Tiempo.'
        : 'Incidente de opinión aplicado.',
      'success',
    );
  }

  async function handleSaveTiers(nextTiers: OpinionTierBracket[]): Promise<void> {
    await onSaveCampaign(
      { ...campaign, publicOpinion: { ...opinion, tiers: nextTiers } },
      'public_opinion',
    );
    notify('Márgenes y modificadores de reputación actualizados.', 'success');
  }

  async function handleSendToPress(): Promise<void> {
    if (!activeRecord || !activeTier) return;
    const isWanted = activeRecord.reputation <= -40;
    await onQueueDraft({
      sourceModule: 'public_opinion',
      suggestedType: isWanted ? 'special' : 'news',
      headline: isWanted
        ? `SE BUSCA EN ${activeRecord.targetName.toUpperCase()}`
        : `El pueblo de ${activeRecord.targetName} habla del grupo (${activeTier.label})`,
      body: `Estado actual: ${activeTier.label} (Reputación ${activeRecord.reputation}, Notoriedad ${activeRecord.notoriety}). ${activeTier.guardAttitude}`,
    });
    notify('Borrador enviado al Buzón de Redacción de La Voz del Conejo.', 'success');
  }

  function handleProjectPublic(): void {
    if (!activeRecord || !activeTier) return;
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: `Fama Pública · ${activeRecord.targetName}`,
      subtitle: `${activeTier.label} · Notoriedad ${activeRecord.notoriety}/100`,
      rawBody: `Actitud local: ${activeTier.guardAttitude}\nAjuste comercial habitual: ${activeTier.priceModifierPct >= 0 ? `+${activeTier.priceModifierPct}%` : `${activeTier.priceModifierPct}%`}`,
      themeClass: 'texture-clean font-royal',
    });
    notify('Resumen de fama proyectado en Segunda Pantalla.', 'success');
  }

  return (
    <>
      <ToolWorkspaceLayout
        stageClassName="surface-workbench"
        sidebarHeader={
          <div className="space-y-3 px-5 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
                  Mundo Vivo · 2 Ejes
                </span>
                <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
                  {pickLocale(locale, 'La Voz del Pueblo', 'Voice of the People')}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setTiersModalOpen(true)}
                className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs"
              >
                <Settings className="h-3.5 w-3.5" />
                Márgenes
              </button>
            </div>

            <div className="flex gap-1.5">
              <select
                aria-label="Seguir reino o facción"
                value={newTargetKey}
                onChange={(e) => setNewTargetKey(e.target.value)}
                className="surface-recessed flex-1 rounded px-2 py-1.5 text-xs text-[var(--ui-text)]"
              >
                {availableTargets.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.type === 'kingdom' ? 'Reino' : 'Facción'}: {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleTrackTarget()}
                className="btn-slate rounded px-2.5 py-1.5 text-xs"
                aria-label="Añadir medidor"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        }
        sidebarBody={
          <ul className="space-y-2">
            {records.map((rec) => {
              const tier = resolveTierForReputation(rec.reputation, opinion.tiers);
              const selected = activeRecord?.id === rec.id;
              return (
                <li key={rec.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(rec.id)}
                    className={`w-full rounded border px-3 py-2.5 text-left transition-colors duration-250 ${
                      selected
                        ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)]'
                        : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--ui-text)]">
                        {rec.targetName}
                      </span>
                      <span className="font-mono-tech text-xs font-bold text-[var(--ui-accent)]">
                        {rec.reputation >= 0 ? `+${rec.reputation}` : rec.reputation}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-[var(--ui-text-secondary)]">
                      <span>{tier.label}</span>
                      <span className="font-mono-tech">Notoriedad {rec.notoriety}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        }
        sidebarFooter={
          <div className="grid grid-cols-2 gap-2 p-3.5">
            <button
              type="button"
              onClick={() => void handleSendToPress()}
              className="btn-slate inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium"
            >
              <Newspaper className="h-3.5 w-3.5" />
              A Prensa
            </button>
            <button
              type="button"
              onClick={handleProjectPublic}
              className="btn-brass inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Proyectar
            </button>
          </div>
        }
        stageContent={
          activeRecord && activeTier ? (
            <div className="mx-auto max-w-4xl space-y-5 p-6 lg:p-8">
              <section className="surface-raised space-y-4 rounded-md p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="font-mono-tech text-[11px] text-[var(--ui-accent)] uppercase">
                      {activeRecord.targetType === 'kingdom' ? 'Reino' : 'Facción'} · {activeTier.label}
                    </span>
                    <h2 className="font-display text-xl font-bold text-[var(--ui-text)]">
                      {activeRecord.targetName}
                    </h2>
                    <p className="mt-1 text-xs text-[var(--ui-text-secondary)]">
                      {activeTier.guardAttitude}
                    </p>
                  </div>
                  {activeRecord.reputation <= -40 && (
                    <span className="inline-flex items-center gap-1 rounded border border-[var(--ui-danger)]/60 bg-[var(--ui-danger)]/10 px-2.5 py-1 text-xs font-semibold text-[var(--ui-danger)]">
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
                        {activeRecord.reputation >= 0
                          ? `+${activeRecord.reputation}`
                          : activeRecord.reputation}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={activeRecord.reputation}
                      onChange={(e) =>
                        void handleAdjustAxes(Number(e.target.value), activeRecord.notoriety)
                      }
                      className="w-full accent-[var(--ui-accent)]"
                    />
                    <div className="flex gap-1.5">
                      {[-10, -5, 5, 10].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            void handleAdjustAxes(
                              activeRecord.reputation + d,
                              activeRecord.notoriety,
                            )
                          }
                          className="btn-slate font-mono-tech flex-1 rounded py-1 text-[11px]"
                        >
                          {d > 0 ? `+${d}` : d}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="surface-recessed space-y-2 rounded p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--ui-text-secondary)]">Notoriedad / Exposición (0 a 100)</span>
                      <span className="font-mono-tech text-sm font-bold text-[var(--ui-text)]">
                        {activeRecord.notoriety}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={activeRecord.notoriety}
                      onChange={(e) =>
                        void handleAdjustAxes(activeRecord.reputation, Number(e.target.value))
                      }
                      className="w-full accent-[var(--ui-accent)]"
                    />
                    <p className="text-[11px] text-[var(--ui-text-muted)]">
                      A mayor notoriedad, más peso en Intimidación pero más difícil pasar inadvertidos en Engaño.
                    </p>
                  </div>
                </div>
              </section>

              <ReputationCalculatorCard
                targetName={activeRecord.targetName}
                reputation={activeRecord.reputation}
                notoriety={activeRecord.notoriety}
                tiers={opinion.tiers}
              />

              {/* Incident logger synced bi-directionally with Timeline */}
              <form
                onSubmit={(e) => void handleLogIncident(e)}
                className="surface-raised space-y-3 rounded-md p-5 text-xs"
              >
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
                    onChange={(e) => setIncidentSummary(e.target.value)}
                    placeholder="Qué ocurrió (ej. Salvaron la caravana de acero)..."
                    className="surface-recessed rounded px-3 py-2 text-[var(--ui-text)] md:col-span-6"
                  />
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={repDelta}
                    onChange={(e) => setRepDelta(Number(e.target.value) || 0)}
                    aria-label="Cambio de reputación"
                    className="surface-recessed font-mono-tech rounded px-2 py-2 text-center md:col-span-2"
                  />
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={notDelta}
                    onChange={(e) => setNotDelta(Number(e.target.value) || 0)}
                    aria-label="Cambio de notoriedad"
                    className="surface-recessed font-mono-tech rounded px-2 py-2 text-center md:col-span-2"
                  />
                  <button
                    type="submit"
                    className="btn-brass rounded px-3 py-2 font-semibold md:col-span-2"
                  >
                    Registrar
                  </button>
                </div>
                <label className="inline-flex items-center gap-2 text-[var(--ui-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={syncToTimeline}
                    onChange={(e) => setSyncToTimeline(e.target.checked)}
                  />
                  Guardar automáticamente como pin en Crónicas del Tiempo ({campaign.currentDateIso})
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
                          Rep {inc.reputationDelta >= 0 ? `+${inc.reputationDelta}` : inc.reputationDelta} · Not{' '}
                          {inc.notorietyDelta >= 0 ? `+${inc.notorietyDelta}` : inc.notorietyDelta}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </form>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[var(--ui-text-muted)]">
              Agrega un Reino o Facción desde la barra lateral para comenzar a seguir su opinión pública.
            </div>
          )
        }
      />

      <OpinionTierConfigModal
        open={tiersModalOpen}
        tiers={opinion.tiers}
        onClose={() => setTiersModalOpen(false)}
        onSave={handleSaveTiers}
      />
    </>
  );
}
