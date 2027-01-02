import { useState } from 'react';
import { Crown, Shield } from 'lucide-react';
import type { WorldFaction, WorldKingdom } from '@core/world/worldAtlas';
import { Modal } from './Modal';
import { SegmentedTabs } from './SegmentedTabs';

export interface QuickEntityCreatedPayload {
  readonly kingdom?: WorldKingdom;
  readonly faction?: WorldFaction;
}

interface QuickRegisterWorldEntityModalProps {
  readonly open: boolean;
  readonly defaultTab?: 'faction' | 'kingdom';
  readonly existingKingdoms: readonly WorldKingdom[];
  readonly onClose: () => void;
  readonly onCreated: (payload: QuickEntityCreatedPayload) => Promise<void>;
}

const DEFAULT_COLORS = ['#c28a3a', '#5a8f99', '#7d9b65', '#b85c4a', '#9c78a8'] as const;

export function QuickRegisterWorldEntityModal({
  open,
  defaultTab = 'faction',
  existingKingdoms,
  onClose,
  onCreated,
}: QuickRegisterWorldEntityModalProps) {
  const [tab, setTab] = useState<'faction' | 'kingdom'>(defaultTab);
  const [kingdomName, setKingdomName] = useState('');
  const [kingdomRuler, setKingdomRuler] = useState('');
  const [kingdomColor, setKingdomColor] = useState<string>(DEFAULT_COLORS[0]);

  const [factionName, setFactionName] = useState('');
  const [factionPurpose, setFactionPurpose] = useState('');
  const [selectedKingdomIds, setSelectedKingdomIds] = useState<string[]>(() =>
    existingKingdoms[0] ? [existingKingdoms[0].id] : [],
  );
  const [inlineKingdomName, setInlineKingdomName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function toggleKingdom(kingdomId: string): void {
    setSelectedKingdomIds((prev) =>
      prev.includes(kingdomId) ? prev.filter((id) => id !== kingdomId) : [...prev, kingdomId],
    );
  }

  async function handleSubmitKingdom(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const trimmed = kingdomName.trim();
    if (!trimmed) {
      setErrorMsg('Ingresa el nombre del reino.');
      return;
    }
    const kingdom: WorldKingdom = {
      id: `kingdom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
      color: kingdomColor,
      ruler: kingdomRuler.trim(),
      capital: '',
      summary: '',
      gmNotes: '',
      updatedAt: new Date().toISOString(),
    };
    await onCreated({ kingdom });
    setKingdomName('');
    setKingdomRuler('');
    setErrorMsg(null);
    onClose();
  }

  async function handleSubmitFaction(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const trimmedFaction = factionName.trim();
    if (!trimmedFaction) {
      setErrorMsg('Ingresa el nombre de la facción.');
      return;
    }

    const nowIso = new Date().toISOString();
    let createdKingdom: WorldKingdom | undefined;
    let assignedKingdomIds = [...selectedKingdomIds];

    if (inlineKingdomName.trim()) {
      createdKingdom = {
        id: `kingdom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: inlineKingdomName.trim(),
        color: DEFAULT_COLORS[existingKingdoms.length % DEFAULT_COLORS.length] ?? '#c28a3a',
        ruler: '',
        capital: '',
        summary: '',
        gmNotes: '',
        updatedAt: nowIso,
      };
      assignedKingdomIds = [...assignedKingdomIds, createdKingdom.id];
    }

    if (assignedKingdomIds.length === 0) {
      setErrorMsg('Asocia la facción al menos a 1 reino existente o escribe uno nuevo.');
      return;
    }

    const faction: WorldFaction = {
      id: `faction-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmedFaction,
      purpose: factionPurpose.trim(),
      kingdomIds: assignedKingdomIds,
      summary: '',
      gmNotes: '',
      updatedAt: nowIso,
    };

    await onCreated({ kingdom: createdKingdom, faction });
    setFactionName('');
    setFactionPurpose('');
    setInlineKingdomName('');
    setErrorMsg(null);
    onClose();
  }

  return (
    <Modal
      open={open}
      size="md"
      title="Registro Rápido de Reino o Facción"
      subtitle="No necesitas abrir el Atlas: los datos quedan disponibles al instante en toda la campaña."
      onClose={onClose}
    >
      <div className="space-y-4 text-xs">
        <SegmentedTabs
          ariaLabel="Tipo de entidad"
          value={tab}
          onChange={(next) => {
            setTab(next);
            setErrorMsg(null);
          }}
          options={[
            { value: 'faction', label: 'Nueva Facción' },
            { value: 'kingdom', label: 'Nuevo Reino' },
          ]}
        />

        {errorMsg && (
          <p className="rounded border border-[var(--ui-danger)]/50 bg-[var(--ui-danger)]/10 px-3 py-2 text-[var(--ui-danger)]">
            {errorMsg}
          </p>
        )}

        {tab === 'faction' ? (
          <form onSubmit={(e) => void handleSubmitFaction(e)} className="space-y-3">
            <div className="flex items-center gap-1.5 text-[var(--ui-accent)]">
              <Shield className="h-3.5 w-3.5" />
              <span className="font-semibold">Grupo organizado (vinculado a ≥1 reino)</span>
            </div>
            <input
              type="text"
              required
              value={factionName}
              onChange={(e) => setFactionName(e.target.value)}
              placeholder="Ej: Oficiales del Gobierno, Gremio de Mercaderes..."
              className="surface-recessed w-full rounded px-3 py-2 text-[var(--ui-text)]"
            />
            <input
              type="text"
              value={factionPurpose}
              onChange={(e) => setFactionPurpose(e.target.value)}
              placeholder="Propósito u objetivo (opcional)"
              className="surface-recessed w-full rounded px-3 py-2 text-[var(--ui-text)]"
            />

            {existingKingdoms.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-[11px] text-[var(--ui-text-secondary)]">
                  Reinos existentes asociados:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {existingKingdoms.map((k) => {
                    const active = selectedKingdomIds.includes(k.id);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => toggleKingdom(k.id)}
                        className={`rounded border px-2.5 py-1 text-[11px] transition-colors duration-250 ${
                          active
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)]/15 font-semibold text-[var(--ui-accent-hover)]'
                            : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)]'
                        }`}
                      >
                        {k.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">
                O crear y vincular un Reino nuevo al vuelo (opcional):
              </label>
              <input
                type="text"
                value={inlineKingdomName}
                onChange={(e) => setInlineKingdomName(e.target.value)}
                placeholder="Ej: Reino de Camelot"
                className="surface-recessed w-full rounded px-3 py-2 text-[var(--ui-text)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-slate rounded px-3 py-1.5">
                Cancelar
              </button>
              <button type="submit" className="btn-brass rounded px-4 py-1.5 font-semibold">
                Registrar Facción
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleSubmitKingdom(e)} className="space-y-3">
            <div className="flex items-center gap-1.5 text-[var(--ui-accent)]">
              <Crown className="h-3.5 w-3.5" />
              <span className="font-semibold">Nuevo Reino o Gobierno</span>
            </div>
            <input
              type="text"
              required
              value={kingdomName}
              onChange={(e) => setKingdomName(e.target.value)}
              placeholder="Ej: Reino de Camelot *"
              className="surface-recessed w-full rounded px-3 py-2 text-[var(--ui-text)]"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={kingdomRuler}
                onChange={(e) => setKingdomRuler(e.target.value)}
                placeholder="Gobernante / Consejo (opcional)"
                className="surface-recessed rounded px-3 py-2 text-[var(--ui-text)] sm:col-span-2"
              />
              <div className="flex items-center gap-1.5">
                {DEFAULT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() => setKingdomColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-full border-2 ${
                      kingdomColor === hex ? 'border-white' : 'border-transparent'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="btn-slate rounded px-3 py-1.5">
                Cancelar
              </button>
              <button type="submit" className="btn-brass rounded px-4 py-1.5 font-semibold">
                Registrar Reino
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
