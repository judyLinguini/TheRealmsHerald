import { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  createDefaultOpinionTiers,
  type OpinionTierBracket,
} from '@core/world/publicOpinionEngine';
import { Modal } from '@shared/ui/Modal';

interface OpinionTierConfigModalProps {
  readonly open: boolean;
  readonly tiers: readonly OpinionTierBracket[];
  readonly onClose: () => void;
  readonly onSave: (nextTiers: OpinionTierBracket[]) => Promise<void>;
}

export function OpinionTierConfigModal({
  open,
  tiers,
  onClose,
  onSave,
}: OpinionTierConfigModalProps) {
  const [draft, setDraft] = useState<OpinionTierBracket[]>(() => structuredClone([...tiers]));

  function updateTier(id: string, patch: Partial<OpinionTierBracket>): void {
    setDraft((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addTier(): void {
    setDraft((prev) => [
      ...prev,
      {
        id: `tier-${Date.now()}`,
        label: 'Nuevo Tramo',
        minReputation: 0,
        maxReputation: 10,
        priceModifierPct: 0,
        persuasionMod: 0,
        intimidationMod: 0,
        deceptionMod: 0,
        guardAttitude: 'Neutral',
      },
    ]);
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const sorted = [...draft].sort((a, b) => a.minReputation - b.minReputation);
    await onSave(sorted);
    onClose();
  }

  return (
    <Modal
      open={open}
      size="lg"
      title="Márgenes y Modificadores Personalizados de Reputación"
      subtitle="Personaliza los rangos (-100 a +100), porcentajes de precios y modificadores de Persuasión, Intimidación y Engaño."
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
        <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
          {draft.map((tier) => (
            <div key={tier.id} className="surface-recessed space-y-2 rounded p-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  required
                  value={tier.label}
                  onChange={(e) => updateTier(tier.id, { label: e.target.value })}
                  className="flex-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1 font-semibold text-[var(--ui-text)]"
                />
                {draft.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => prev.filter((item) => item.id !== tier.id))}
                    className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                <label>
                  <span className="block text-[10px] text-[var(--ui-text-muted)]">Mín Rep</span>
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={tier.minReputation}
                    onChange={(e) => updateTier(tier.id, { minReputation: Number(e.target.value) || 0 })}
                    className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block text-[10px] text-[var(--ui-text-muted)]">Máx Rep</span>
                  <input
                    type="number"
                    min={-100}
                    max={100}
                    value={tier.maxReputation}
                    onChange={(e) => updateTier(tier.id, { maxReputation: Number(e.target.value) || 0 })}
                    className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block text-[10px] text-[var(--ui-text-muted)]">Precio %</span>
                  <input
                    type="number"
                    min={-80}
                    max={300}
                    value={tier.priceModifierPct}
                    onChange={(e) =>
                      updateTier(tier.id, { priceModifierPct: Number(e.target.value) || 0 })
                    }
                    className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block text-[10px] text-[var(--ui-text-muted)]">Persuasión</span>
                  <input
                    type="number"
                    min={-15}
                    max={15}
                    value={tier.persuasionMod}
                    onChange={(e) => updateTier(tier.id, { persuasionMod: Number(e.target.value) || 0 })}
                    className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block text-[10px] text-[var(--ui-text-muted)]">Intimid.</span>
                  <input
                    type="number"
                    min={-15}
                    max={15}
                    value={tier.intimidationMod}
                    onChange={(e) =>
                      updateTier(tier.id, { intimidationMod: Number(e.target.value) || 0 })
                    }
                    className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1"
                  />
                </label>
                <label>
                  <span className="block text-[10px] text-[var(--ui-text-muted)]">Engaño</span>
                  <input
                    type="number"
                    min={-15}
                    max={15}
                    value={tier.deceptionMod}
                    onChange={(e) => updateTier(tier.id, { deceptionMod: Number(e.target.value) || 0 })}
                    className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1"
                  />
                </label>
              </div>

              <input
                type="text"
                value={tier.guardAttitude}
                onChange={(e) => updateTier(tier.id, { guardAttitude: e.target.value })}
                placeholder="Actitud de la guardia y autoridades..."
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1 text-[11px] text-[var(--ui-text-secondary)]"
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ui-border)] pt-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addTier}
              className="btn-slate inline-flex items-center gap-1 rounded px-3 py-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir tramo
            </button>
            <button
              type="button"
              onClick={() => setDraft(createDefaultOpinionTiers())}
              className="btn-slate inline-flex items-center gap-1 rounded px-3 py-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar base
            </button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-slate rounded px-3 py-1.5">
              Cancelar
            </button>
            <button type="submit" className="btn-brass rounded px-4 py-1.5 font-semibold">
              Guardar Márgenes
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
