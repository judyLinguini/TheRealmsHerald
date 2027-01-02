import { useMemo, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  CloudSun,
  MonitorPlay,
  Newspaper,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { advanceIsoDate, type CalendarPreset } from '@core/calendar/DateSystem';
import type { ActionLogEntry, Campaign, EditorialDraft } from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { applyOpinionDeltaToRecords } from '@core/world/publicOpinionEngine';
import {
  createCalendarForPreset,
  findTriggeredCountdowns,
  formatCustomCalendarDate,
  sortTimelineEventsDesc,
  type CustomCalendarDefinition,
  type TimelineEventPin,
  type TimelinePinScope,
  type TimelineSessionRecord,
} from '@core/world/timelineEngine';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { Modal } from '@shared/ui/Modal';
import {
  QuickRegisterWorldEntityModal,
  type QuickEntityCreatedPayload,
} from '@shared/ui/QuickRegisterWorldEntityModal';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { CalendarSetupModal } from './CalendarSetupModal';
import { CampaignCalendarGrid } from './CampaignCalendarGrid';
import { TimelinePinForm } from './TimelinePinForm';

export interface TimelineModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
  readonly onQueueDraft: (draft: Omit<EditorialDraft, 'id' | 'createdAt'>) => Promise<void>;
}

const SCOPE_LABELS: Record<TimelinePinScope, string> = {
  event: 'Suceso',
  player: 'Jugadores',
  world: 'Mundo',
};

const PRESET_LABELS: Record<CalendarPreset, string> = {
  gregorian: 'Gregoriano',
  harptos: 'Forgotten Realms (Harptos)',
  custom: 'Personalizado',
};

export default function TimelineModule({
  campaign,
  locale,
  onSaveCampaign,
  onQueueDraft,
}: TimelineModuleProps) {
  const { notify } = useToast();
  const timeline = campaign.timeline;

  const [activeView, setActiveView] = useState<'chronicle' | 'sessions'>('chronicle');
  const [scopeFilter, setScopeFilter] = useState<TimelinePinScope | 'all'>('all');
  const [publicOnly, setPublicOnly] = useState(false);
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [quickEntityOpen, setQuickEntityOpen] = useState(false);
  const [triggeredEvents, setTriggeredEvents] = useState<readonly TimelineEventPin[]>([]);

  const dateInfo = useMemo(
    () => formatCustomCalendarDate(campaign.currentDateIso, timeline.calendar),
    [campaign.currentDateIso, timeline.calendar],
  );

  const visibleEvents = useMemo(() => {
    return sortTimelineEventsDesc(timeline.events).filter((evt) => {
      if (scopeFilter !== 'all' && evt.scope !== scopeFilter) return false;
      if (publicOnly && !evt.isPublic) return false;
      return true;
    });
  }, [timeline.events, scopeFilter, publicOnly]);

  async function handleAdvanceTime(deltaDays: number): Promise<void> {
    const previousIso = campaign.currentDateIso;
    const nextIso = advanceIsoDate(previousIso, deltaDays);
    const triggered = findTriggeredCountdowns(timeline.events, previousIso, nextIso);
    const nowIso = new Date().toISOString();

    const logEntry: ActionLogEntry = {
      id: `log-${Date.now()}`,
      sourceModule: 'timeline',
      action: 'timeline.date.advanced',
      summary: `Calendario avanzado +${deltaDays} días (${previousIso} → ${nextIso}).`,
      impact: 'global',
      timestamp: nowIso,
    };

    await onSaveCampaign(
      {
        ...campaign,
        currentDateIso: nextIso,
        newspaper: {
          ...campaign.newspaper,
          config: { ...campaign.newspaper.config, currentDate: nextIso },
        },
        actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'timeline',
    );
    eventBus.emit('timeline.date.advanced', {
      campaignId: campaign.id,
      previousIso,
      currentIso: nextIso,
      deltaDays,
    });

    if (triggered.length > 0) {
      setTriggeredEvents(triggered);
    } else {
      notify(`Fecha actualizada (+${deltaDays} días).`, 'info');
    }
  }

  async function handleSetCurrentDate(nextIso: string): Promise<void> {
    await onSaveCampaign(
      {
        ...campaign,
        currentDateIso: nextIso,
        newspaper: {
          ...campaign.newspaper,
          config: { ...campaign.newspaper.config, currentDate: nextIso },
        },
      },
      'timeline',
    );
    notify(`Fecha actual de campaña fijada en ${nextIso}.`, 'success');
  }

  async function handleQuickSwitchPreset(nextPreset: CalendarPreset): Promise<void> {
    const nextCalendar =
      nextPreset === 'custom' ? timeline.calendar : createCalendarForPreset(nextPreset);
    await onSaveCampaign(
      {
        ...campaign,
        calendarPreset: nextPreset,
        timeline: { ...timeline, calendar: nextCalendar },
      },
      'timeline',
    );
    notify(`Sistema de calendario cambiado a ${PRESET_LABELS[nextPreset]}.`, 'success');
  }

  async function handleSaveCalendar(
    nextCalendar: CustomCalendarDefinition,
    nextPreset: CalendarPreset,
  ): Promise<void> {
    await onSaveCampaign(
      {
        ...campaign,
        calendarPreset: nextPreset,
        timeline: { ...timeline, calendar: nextCalendar },
      },
      'timeline',
    );
    notify(`Calendario "${nextCalendar.name}" guardado (${PRESET_LABELS[nextPreset]}).`, 'success');
  }

  async function handleSaveSession(session: TimelineSessionRecord): Promise<void> {
    const exists = timeline.sessions.some((s) => s.id === session.id);
    const nextSessions = exists
      ? timeline.sessions.map((s) => (s.id === session.id ? session : s))
      : [session, ...timeline.sessions];

    await onSaveCampaign(
      { ...campaign, timeline: { ...timeline, sessions: nextSessions } },
      'timeline',
    );
    notify(
      `Sesión #${session.sessionNumber} "${session.title}" guardada (${session.playedDateIsos.length} días).`,
      'success',
    );
  }

  async function handleDeleteSession(sessionId: string): Promise<void> {
    const nextSessions = timeline.sessions.filter((s) => s.id !== sessionId);
    await onSaveCampaign(
      { ...campaign, timeline: { ...timeline, sessions: nextSessions } },
      'timeline',
    );
    notify('Registro de sesión eliminado.', 'info');
  }

  async function handleQuickEntityCreated(payload: QuickEntityCreatedPayload): Promise<void> {
    const nextKingdoms = payload.kingdom
      ? [...campaign.worldAtlas.kingdoms, payload.kingdom]
      : campaign.worldAtlas.kingdoms;
    const nextFactions = payload.faction
      ? [...campaign.worldAtlas.factions, payload.faction]
      : campaign.worldAtlas.factions;
    await onSaveCampaign(
      {
        ...campaign,
        worldAtlas: { ...campaign.worldAtlas, kingdoms: nextKingdoms, factions: nextFactions },
      },
      'timeline',
    );
    notify('Reino/facción registrado y disponible en toda la campaña.', 'success');
  }

  async function handleCreatePin(pin: TimelineEventPin): Promise<void> {
    const nextEvents = [pin, ...timeline.events].slice(0, 500);
    let nextOpinion = campaign.publicOpinion;

    if (pin.opinionImpact) {
      const result = applyOpinionDeltaToRecords({
        records: campaign.publicOpinion.records,
        targetType: pin.opinionImpact.targetType,
        targetId: pin.opinionImpact.targetId,
        targetName: pin.opinionImpact.targetName,
        reputationDelta: pin.opinionImpact.reputationDelta,
        notorietyDelta: pin.opinionImpact.notorietyDelta,
        incident: {
          id: `inc-${Date.now()}`,
          dateIso: pin.dateIso,
          summary: pin.title,
          reputationDelta: pin.opinionImpact.reputationDelta,
          notorietyDelta: pin.opinionImpact.notorietyDelta,
          linkedTimelineEventId: pin.id,
          witnessNpcName: pin.rememberedBy[0] ?? '',
          createdAt: pin.createdAt,
        },
      });
      nextOpinion = { ...campaign.publicOpinion, records: result.nextRecords };
    }

    const logEntry: ActionLogEntry = {
      id: `log-${Date.now()}`,
      sourceModule: 'timeline',
      action: 'timeline.event.logged',
      summary: `Hito fijado (${pin.dateIso}): "${pin.title}".`,
      impact: pin.scope === 'world' ? 'global' : 'local',
      timestamp: pin.createdAt,
    };

    await onSaveCampaign(
      {
        ...campaign,
        timeline: { ...timeline, events: nextEvents },
        publicOpinion: nextOpinion,
        actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'timeline',
    );

    eventBus.emit('timeline.event.logged', {
      campaignId: campaign.id,
      eventId: pin.id,
      title: pin.title,
      dateIso: pin.dateIso,
      scope: pin.scope,
    });
    notify(
      pin.opinionImpact
        ? `Hito fijado y opinión actualizada en ${pin.opinionImpact.targetName}.`
        : `Hito "${pin.title}" fijado en la línea temporal.`,
      'success',
    );
  }

  async function toggleResolved(evt: TimelineEventPin): Promise<void> {
    const nextEvents = timeline.events.map((item) =>
      item.id === evt.id ? { ...item, isResolved: !item.isResolved } : item,
    );
    await onSaveCampaign(
      { ...campaign, timeline: { ...timeline, events: nextEvents } },
      'timeline',
    );
  }

  async function deleteEvent(eventId: string): Promise<void> {
    const nextEvents = timeline.events.filter((item) => item.id !== eventId);
    await onSaveCampaign(
      { ...campaign, timeline: { ...timeline, events: nextEvents } },
      'timeline',
    );
  }

  async function sendEventToPress(evt: TimelineEventPin): Promise<void> {
    await onQueueDraft({
      sourceModule: 'timeline',
      suggestedType: 'news',
      headline: evt.title,
      body: evt.publicSummary || `Acontecimiento registrado en la fecha ${evt.dateIso}.`,
    });
    notify('Evento enviado al Buzón de Redacción de La Voz del Conejo.', 'success');
  }

  function projectPublicChronicle(): void {
    const publicLines = sortTimelineEventsDesc(timeline.events)
      .filter((e) => e.isPublic)
      .slice(0, 12)
      .map((e) => `*${e.dateIso} — ${e.title}*\n${e.publicSummary || 'Hito registrado.'}`)
      .join('\n\n');

    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: `Crónicas · ${timeline.calendar.name}`,
      subtitle: `${dateInfo.formatted}${dateInfo.season ? ` · ${dateInfo.season.name}` : ''}`,
      rawBody: publicLines || 'Sin crónicas públicas registradas.',
      themeClass: 'texture-clean font-royal',
    });
    notify('Cronología pública proyectada (notas y plazos secretos del DM ocultos).', 'success');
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
                  Mundo Vivo · Reloj Maestro
                </span>
                <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
                  {pickLocale(locale, 'Crónicas del Tiempo', 'Time Chronicles')}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setCalendarModalOpen(true)}
                className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs"
              >
                <Settings className="h-3.5 w-3.5" />
                Ajustar
              </button>
            </div>

            <SegmentedTabs
              ariaLabel="Vista de Crónicas"
              value={activeView}
              onChange={setActiveView}
              options={[
                { value: 'chronicle', label: `Hitos (${timeline.events.length})` },
                { value: 'sessions', label: `Calendario (${timeline.sessions.length})` },
              ]}
            />
          </div>
        }
        sidebarBody={
          <div className="space-y-4">
            {/* Explicit Calendar Preset Switcher */}
            <div className="space-y-1.5 text-xs">
              <label
                htmlFor="calendar-preset-select"
                className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase"
              >
                Sistema de Calendario
              </label>
              <select
                id="calendar-preset-select"
                value={campaign.calendarPreset}
                onChange={(e) => void handleQuickSwitchPreset(e.target.value as CalendarPreset)}
                className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
              >
                <option value="gregorian">Gregoriano (Enero–Diciembre)</option>
                <option value="harptos">Forgotten Realms (Harptos)</option>
                <option value="custom">Personalizado ({timeline.calendar.name})</option>
              </select>
            </div>

            {/* Active Campaign Date & Season Card */}
            <div className="surface-recessed space-y-2.5 rounded p-3.5">
              <div className="flex items-center gap-1.5 text-[var(--ui-accent)]">
                <CalendarClock className="h-4 w-4" strokeWidth={1.75} />
                <span className="font-mono-tech text-xs font-semibold">{dateInfo.formatted}</span>
              </div>
              <div className="space-y-1 text-[11px] text-[var(--ui-text-secondary)]">
                {dateInfo.era && <div>Era: {dateInfo.era.name}</div>}
                {dateInfo.season && (
                  <div className="inline-flex items-center gap-1">
                    <CloudSun className="h-3.5 w-3.5 text-[var(--ui-accent)]" />
                    Estación: {dateInfo.season.name} ({dateInfo.season.weatherHint})
                  </div>
                )}
              </div>
              {dateInfo.holidays.length > 0 && (
                <div className="rounded border border-[var(--ui-accent)]/40 bg-[var(--ui-accent)]/10 px-2.5 py-1.5 text-[11px] text-[var(--ui-accent-hover)]">
                  <Sparkles className="mr-1 inline h-3 w-3" />
                  Festividad hoy: {dateInfo.holidays.map((h) => h.name).join(', ')}
                </div>
              )}

              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {[1, 3, 7, 30].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => void handleAdvanceTime(days)}
                    className="btn-slate font-mono-tech rounded py-1 text-xs font-medium"
                  >
                    +{days}d
                  </button>
                ))}
              </div>
            </div>

            {/* Filters */}
            {activeView === 'chronicle' && (
              <div className="space-y-2 text-xs">
                <span className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase">
                  Filtrar Pines ({visibleEvents.length})
                </span>
                <select
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value as TimelinePinScope | 'all')}
                  className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                >
                  <option value="all">Todos los alcances</option>
                  <option value="event">Sucesos</option>
                  <option value="player">Hitos de Jugadores</option>
                  <option value="world">Historia del Mundo</option>
                </select>
                <label className="flex items-center gap-2 text-[var(--ui-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={publicOnly}
                    onChange={(e) => setPublicOnly(e.target.checked)}
                  />
                  Mostrar solo hitos públicos
                </label>
              </div>
            )}
          </div>
        }
        sidebarFooter={
          <div className="p-3.5">
            <button
              type="button"
              onClick={projectPublicChronicle}
              className="btn-brass flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold"
            >
              <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
              Proyectar Cronología Pública
            </button>
          </div>
        }
        stageContent={
          <div key={activeView} className="animate-panel-reveal mx-auto max-w-5xl space-y-5 p-6 lg:p-8">
            {activeView === 'chronicle' ? (
              <>
                <TimelinePinForm
                  campaign={campaign}
                  activeEraId={dateInfo.era?.id ?? ''}
                  onCreatePin={handleCreatePin}
                  onQuickRegisterEntity={() => setQuickEntityOpen(true)}
                />

                <div className="space-y-3">
                  {visibleEvents.map((evt) => (
                    <TimelineEventCard
                      key={evt.id}
                      evt={evt}
                      onToggleResolved={() => void toggleResolved(evt)}
                      onSendToPress={() => void sendEventToPress(evt)}
                      onDelete={() => void deleteEvent(evt.id)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <CampaignCalendarGrid
                calendar={timeline.calendar}
                currentDateIso={campaign.currentDateIso}
                events={timeline.events}
                sessions={timeline.sessions}
                onSaveSession={handleSaveSession}
                onDeleteSession={handleDeleteSession}
                onSetCurrentDate={handleSetCurrentDate}
              />
            )}
          </div>
        }
      />

      <CalendarSetupModal
        open={calendarModalOpen}
        calendar={timeline.calendar}
        currentPreset={campaign.calendarPreset}
        onClose={() => setCalendarModalOpen(false)}
        onSave={handleSaveCalendar}
      />

      <QuickRegisterWorldEntityModal
        open={quickEntityOpen}
        existingKingdoms={campaign.worldAtlas.kingdoms}
        onClose={() => setQuickEntityOpen(false)}
        onCreated={handleQuickEntityCreated}
      />

      <Modal
        open={triggeredEvents.length > 0}
        size="md"
        title="Plazos Alcanzados al Avanzar el Calendario"
        subtitle={`Fecha actual: ${dateInfo.formatted}`}
        onClose={() => setTriggeredEvents([])}
      >
        <div className="space-y-3 text-xs">
          {triggeredEvents.map((evt) => (
            <div key={evt.id} className="surface-recessed rounded p-3">
              <div className="font-semibold text-[var(--ui-accent)]">
                {evt.dateIso} · {evt.title}
              </div>
              {evt.publicSummary && <p className="mt-1 text-[var(--ui-text)]">{evt.publicSummary}</p>}
              {evt.dmNotes && <p className="mt-1 text-[var(--ui-text-secondary)]">DM: {evt.dmNotes}</p>}
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}

function TimelineEventCard({
  evt,
  onToggleResolved,
  onSendToPress,
  onDelete,
}: {
  readonly evt: TimelineEventPin;
  readonly onToggleResolved: () => void;
  readonly onSendToPress: () => void;
  readonly onDelete: () => void;
}) {
  return (
    <article className="surface-raised rounded-md p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tech text-xs font-semibold text-[var(--ui-accent)]">
              {evt.dateIso}
            </span>
            <span className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-1.5 py-0.5 text-[10px] text-[var(--ui-text-secondary)]">
              {SCOPE_LABELS[evt.scope]}
            </span>
            {evt.isCountdown && (
              <span className="inline-flex items-center gap-1 rounded border border-[var(--ui-warning)]/60 bg-[var(--ui-warning)]/10 px-1.5 py-0.5 text-[10px] text-[var(--ui-warning)]">
                <BellRing className="h-2.5 w-2.5" />
                {evt.isResolved ? 'Plazo cumplido' : 'Plazo activo'}
              </span>
            )}
            {!evt.isPublic && (
              <span className="font-mono-tech text-[10px] text-[var(--ui-danger)] uppercase">
                Solo DM
              </span>
            )}
          </div>
          <h3 className="font-display mt-1 text-base font-bold text-[var(--ui-text)]">
            {evt.title}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          {evt.isCountdown && (
            <button
              type="button"
              onClick={onToggleResolved}
              className="btn-slate inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]"
            >
              <CheckCircle2 className="h-3 w-3" />
              {evt.isResolved ? 'Reabrir' : 'Resolver'}
            </button>
          )}
          <button
            type="button"
            onClick={onSendToPress}
            className="btn-slate inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]"
          >
            <Newspaper className="h-3 w-3" />
            Prensa
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="rounded p-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
            aria-label="Eliminar hito"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {evt.publicSummary && (
        <p className="mt-2 text-xs leading-relaxed text-[var(--ui-text-secondary)]">
          {evt.publicSummary}
        </p>
      )}
      {evt.dmNotes && (
        <p className="mt-2 rounded border-l-2 border-[var(--ui-accent)] bg-[var(--ui-input)] px-3 py-1.5 text-xs text-[var(--ui-text-secondary)]">
          <strong className="text-[var(--ui-accent)]">DM:</strong> {evt.dmNotes}
        </p>
      )}
      {evt.rememberedBy.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[var(--ui-border)] pt-2">
          <span className="text-[10px] text-[var(--ui-text-muted)]">Recordado por:</span>
          {evt.rememberedBy.map((who) => (
            <span
              key={who}
              className="rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-2 py-0.5 text-[10px] text-[var(--ui-text-secondary)]"
            >
              {who}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
