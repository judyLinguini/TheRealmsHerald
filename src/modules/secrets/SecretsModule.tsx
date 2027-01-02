import { useMemo, useState } from 'react';
import { ArrowUpRight, Lock, Newspaper, Plus } from 'lucide-react';
import type { ActionLogEntry, Campaign, EditorialDraft } from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import {
  buildSafeClueProjectionText,
  buildTimelinePinForRevealedSecret,
  extractPromotableEntitySecrets,
  isSecretRevealedStatus,
  promoteEntitySecretToVault,
  type PromotableEntitySecret,
  type SecretClue,
  type SecretEntry,
  type SecretStatus,
} from '@core/world/secretsEngine';
import { resolveEraForYear } from '@core/world/timelineEngine';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { SecretEditorPanel } from './SecretEditorPanel';

export interface SecretsModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
  readonly onQueueDraft: (draft: Omit<EditorialDraft, 'id' | 'createdAt'>) => Promise<void>;
}

const STATUS_BADGE: Record<SecretStatus, string> = {
  hidden: 'Oculto',
  clue: 'Indicio',
  revealed_party: 'Revelado (PJ)',
  public_world: 'Público',
};

function createBlankSecret(): SecretEntry {
  return {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    category: 'conspiracy',
    impact: 'arc',
    status: 'hidden',
    truthText: '',
    clues: [],
    triggers: [],
    linkedCharacterIds: [],
    linkedNpcIds: [],
    linkedKingdomIds: [],
    linkedFactionIds: [],
    revealedDateIso: '',
    revealedBy: '',
    linkedTimelineEventId: '',
    updatedAt: new Date().toISOString(),
  };
}

function maybeAppendRevealedSecretPin(
  campaign: Campaign,
  prepared: SecretEntry,
  nowIso: string,
): { readonly nextEvents: Campaign['timeline']['events']; readonly linkedId: string } {
  if (!isSecretRevealedStatus(prepared.status) || prepared.linkedTimelineEventId) {
    return { nextEvents: campaign.timeline.events, linkedId: prepared.linkedTimelineEventId };
  }
  const year = Number.parseInt(prepared.revealedDateIso.slice(0, 4), 10) || 1492;
  const era = resolveEraForYear(year, campaign.timeline.calendar.eras);
  const pin = buildTimelinePinForRevealedSecret({
    secret: prepared,
    currentDateIso: campaign.currentDateIso,
    eraId: era?.id ?? '',
    nowIso,
  });
  return {
    nextEvents: [pin, ...campaign.timeline.events].slice(0, 500),
    linkedId: pin.id,
  };
}

export default function SecretsModule({
  campaign,
  locale,
  onSaveCampaign,
  onQueueDraft,
}: SecretsModuleProps) {
  const { notify } = useToast();
  const secrets = campaign.secrets.items;

  const [sidebarTab, setSidebarTab] = useState<'vault' | 'promote'>('vault');
  const [selectedId, setSelectedId] = useState<string | null>(secrets[0]?.id ?? null);
  const [draft, setDraft] = useState<SecretEntry>(() => {
    const first = secrets[0];
    return first ? structuredClone(first) : createBlankSecret();
  });

  const promotables = useMemo(
    () =>
      extractPromotableEntitySecrets(
        campaign.worldEntities.npcs,
        campaign.characters.sheets,
        secrets,
      ),
    [campaign.worldEntities.npcs, campaign.characters.sheets, secrets],
  );

  const selectedStored = secrets.find((s) => s.id === selectedId) ?? null;

  function selectSecret(entry: SecretEntry): void {
    setSelectedId(entry.id);
    setDraft(structuredClone(entry));
    setSidebarTab('vault');
  }

  function startNewSecret(): void {
    setSelectedId(null);
    setDraft(createBlankSecret());
    setSidebarTab('vault');
  }

  async function handleSaveSecret(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!draft.title.trim()) {
      notify('Ingresa un título para el secreto.', 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const isNowRevealed = isSecretRevealedStatus(draft.status);
    const revealedDateIso = isNowRevealed
      ? draft.revealedDateIso || campaign.currentDateIso
      : draft.revealedDateIso;

    const prepared: SecretEntry = {
      ...draft,
      title: draft.title.trim(),
      revealedDateIso,
      updatedAt: nowIso,
    };

    const { nextEvents, linkedId } = maybeAppendRevealedSecretPin(campaign, prepared, nowIso);
    const finalRecord: SecretEntry = { ...prepared, linkedTimelineEventId: linkedId };
    const nextItems = selectedStored
      ? secrets.map((s) => (s.id === finalRecord.id ? finalRecord : s))
      : [finalRecord, ...secrets];

    const logEntry: ActionLogEntry = {
      id: `log-${Date.now()}`,
      sourceModule: 'secrets',
      action: isNowRevealed ? 'secret.revealed' : 'secret.saved',
      summary: isNowRevealed
        ? `Secreto revelado y registrado en Crónicas del Tiempo: "${finalRecord.title}".`
        : `Secreto actualizado en bóveda DM: "${finalRecord.title}".`,
      impact: finalRecord.impact === 'campaign' ? 'global' : 'local',
      timestamp: nowIso,
    };

    await onSaveCampaign(
      {
        ...campaign,
        secrets: { items: nextItems },
        timeline: { ...campaign.timeline, events: nextEvents },
        actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'secrets',
    );

    if (isNowRevealed) {
      eventBus.emit('secret.revealed', {
        campaignId: campaign.id,
        secretId: finalRecord.id,
        title: finalRecord.title,
        status: finalRecord.status === 'public_world' ? 'public_world' : 'revealed_party',
        dateIso: finalRecord.revealedDateIso,
      });
    }

    setSelectedId(finalRecord.id);
    setDraft(structuredClone(finalRecord));
    notify(
      isNowRevealed
        ? 'Secreto revelado y registrado automáticamente en Crónicas del Tiempo.'
        : 'Secreto guardado en la bóveda confidencial del DM.',
      'success',
    );
  }

  async function handlePromote(item: PromotableEntitySecret): Promise<void> {
    const promoted = promoteEntitySecretToVault(item);
    await onSaveCampaign(
      {
        ...campaign,
        secrets: { items: [promoted, ...secrets] },
      },
      'secrets',
    );
    setSelectedId(promoted.id);
    setDraft(structuredClone(promoted));
    setSidebarTab('vault');
    notify(`Nota privada de "${item.entityName}" promovida a Secreto formal.`, 'success');
  }

  async function handleDeleteSecret(): Promise<void> {
    if (!selectedStored) return;
    const nextItems = secrets.filter((s) => s.id !== selectedStored.id);
    await onSaveCampaign({ ...campaign, secrets: { items: nextItems } }, 'secrets');
    const first = nextItems[0] ?? null;
    setSelectedId(first?.id ?? null);
    setDraft(first ? structuredClone(first) : createBlankSecret());
    notify('Secreto eliminado de la bóveda.', 'info');
  }

  function handleProjectClue(clue: SecretClue): void {
    const safe = buildSafeClueProjectionText(clue);
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: safe.title,
      subtitle: 'Pista descubierta en campaña',
      rawBody: safe.body,
      themeClass: 'texture-gritty font-script',
    });
    notify('Indicio proyectado (la verdad completa del DM permanece oculta).', 'success');
  }

  async function handleSendRevealedToPress(): Promise<void> {
    if (!selectedStored || !isSecretRevealedStatus(selectedStored.status)) {
      notify('Solo los secretos ya revelados pueden enviarse al Buzón de Prensa.', 'info');
      return;
    }
    await onQueueDraft({
      sourceModule: 'secrets',
      suggestedType: 'news',
      headline: `¡Sale a la luz! ${selectedStored.title}`,
      body: selectedStored.truthText || 'Una revelación sacude a los habitantes del dominio.',
    });
    notify('Revelación enviada al Buzón de Redacción de La Voz del Conejo.', 'success');
  }

  return (
    <ToolWorkspaceLayout
      stageClassName="surface-workbench"
      sidebarHeader={
        <div className="space-y-3 px-5 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
                Solo DM · ISO 27001
              </span>
              <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
                {pickLocale(locale, 'Susurros Oscuros', 'Dark Whispers')}
              </h1>
            </div>
            <button
              type="button"
              onClick={startNewSecret}
              className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuevo
            </button>
          </div>

          <SegmentedTabs
            ariaLabel="Vista de Susurros Oscuros"
            value={sidebarTab}
            onChange={setSidebarTab}
            options={[
              { value: 'vault', label: `Bóveda (${secrets.length})` },
              { value: 'promote', label: `Promover (${promotables.length})` },
            ]}
          />
        </div>
      }
      sidebarBody={
        sidebarTab === 'promote' ? (
          <div className="space-y-2.5">
            <p className="text-[11px] text-[var(--ui-text-secondary)]">
              Notas privadas detectadas en PNJs (<em>Caras en la Multitud</em>) y PJs (
              <em>Gestor de Fichas</em>) listas para convertirse en secretos con pistas y CDs:
            </p>
            {promotables.length === 0 ? (
              <p className="surface-recessed rounded p-3 text-center text-xs text-[var(--ui-text-muted)]">
                Todas las notas privadas actuales ya fueron promovidas.
              </p>
            ) : (
              promotables.map((item) => (
                <div key={item.key} className="surface-recessed space-y-2 rounded p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ui-text)]">{item.entityName}</span>
                    <span className="font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
                      {item.kind}
                    </span>
                  </div>
                  <p className="line-clamp-3 text-[11px] text-[var(--ui-text-secondary)]">
                    {item.secretText}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handlePromote(item)}
                    className="btn-slate inline-flex w-full items-center justify-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ui-accent-hover)]"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Promover a Secreto formal
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <ul className="space-y-2">
            {secrets.map((sec) => {
              const selected = selectedId === sec.id;
              return (
                <li key={sec.id}>
                  <button
                    type="button"
                    onClick={() => selectSecret(sec)}
                    className={`w-full rounded border px-3 py-2.5 text-left transition-colors duration-250 ${
                      selected
                        ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)]'
                        : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--ui-text)]">
                        {sec.title}
                      </span>
                      <Lock className="h-3 w-3 shrink-0 text-[var(--ui-accent)]" />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--ui-text-secondary)]">
                      <span>{STATUS_BADGE[sec.status]}</span>
                      <span className="font-mono-tech">{sec.clues.length} pistas</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )
      }
      sidebarFooter={
        <div className="p-3.5">
          <button
            type="button"
            onClick={() => void handleSendRevealedToPress()}
            className="btn-slate flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium"
          >
            <Newspaper className="h-3.5 w-3.5" />
            Enviar revelación a Prensa
          </button>
        </div>
      }
      stageContent={
        <div key={draft.id} className="animate-panel-reveal p-6 lg:p-8">
          <SecretEditorPanel
            draft={draft}
            isExisting={Boolean(selectedStored)}
            currentDateIso={campaign.currentDateIso}
            onChange={setDraft}
            onSave={(e) => void handleSaveSecret(e)}
            onDelete={() => void handleDeleteSecret()}
            onProjectClue={handleProjectClue}
          />
        </div>
      }
    />
  );
}
