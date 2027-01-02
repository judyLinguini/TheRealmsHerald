import { useState } from 'react';
import { Crown, Plus, Shield, Trash2 } from 'lucide-react';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import {
  resolveKingdomsForFaction,
  type WorldFaction,
  type WorldKingdom,
} from '@core/world/worldAtlas';

const KINGDOM_SWATCHES = ['#c28a3a', '#5a8f99', '#7d9b58', '#a85a52', '#8f6aa8', '#c47245'];

interface KingdomsPanelProps {
  readonly kingdoms: readonly WorldKingdom[];
  readonly factions: readonly WorldFaction[];
  readonly locale: SupportedLocale;
  readonly onSaveKingdom: (kingdom: WorldKingdom) => Promise<void>;
  readonly onDeleteKingdom: (kingdomId: string) => Promise<void>;
}

export function KingdomsPanel({
  kingdoms,
  factions,
  locale,
  onSaveKingdom,
  onDeleteKingdom,
}: KingdomsPanelProps) {
  const [name, setName] = useState('');
  const [ruler, setRuler] = useState('');
  const [capital, setCapital] = useState('');
  const [color, setColor] = useState(KINGDOM_SWATCHES[0]!);
  const [summary, setSummary] = useState('');

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!name.trim()) return;
    await onSaveKingdom({
      id: `kingdom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim(),
      color,
      ruler: ruler.trim(),
      capital: capital.trim(),
      summary: summary.trim(),
      gmNotes: '',
      updatedAt: new Date().toISOString(),
    });
    setName('');
    setRuler('');
    setCapital('');
    setSummary('');
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-6">
      <form onSubmit={(e) => void handleSubmit(e)} className="surface-raised space-y-3 rounded-md p-5">
        <div className="flex items-center gap-2 text-[var(--ui-accent)]">
          <Crown className="h-4 w-4" strokeWidth={1.75} />
          <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
            {pickLocale(locale, 'Registrar Nuevo Reino', 'Register New Kingdom')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre del Reino * (ej. Reino de Camelot)"
            className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)]"
          />
          <input
            type="text"
            value={ruler}
            onChange={(e) => setRuler(e.target.value)}
            placeholder="Gobernante / Consejo"
            className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)]"
          />
          <input
            type="text"
            value={capital}
            onChange={(e) => setCapital(e.target.value)}
            placeholder="Capital"
            className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-[var(--ui-text-secondary)]">Color en mapa:</span>
          {KINGDOM_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => setColor(swatch)}
              style={{ backgroundColor: swatch }}
              aria-label={`Color ${swatch}`}
              className={`h-5 w-5 rounded-full border-2 ${
                color === swatch ? 'scale-110 border-white' : 'border-transparent opacity-75'
              }`}
            />
          ))}
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Descripción breve del reino..."
            className="surface-recessed flex-1 rounded px-3 py-1.5 text-xs text-[var(--ui-text)]"
          />
          <button
            type="submit"
            className="btn-brass inline-flex items-center gap-1 rounded px-3.5 py-1.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            Registrar Reino
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {kingdoms.map((kingdom) => {
          const linkedFactions = factions.filter((f) => f.kingdomIds.includes(kingdom.id));
          return (
            <article key={kingdom.id} className="surface-raised rounded-md p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    style={{ backgroundColor: kingdom.color }}
                    className="h-3 w-3 shrink-0 rounded-full"
                  />
                  <div>
                    <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
                      {kingdom.name}
                    </h3>
                    <p className="text-[11px] text-[var(--ui-text-secondary)]">
                      {[kingdom.capital, kingdom.ruler].filter(Boolean).join(' · ') || 'Reino registrado'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={linkedFactions.length > 0 || kingdoms.length <= 1}
                  title={
                    linkedFactions.length > 0
                      ? 'Reasigna primero sus facciones antes de eliminar este reino.'
                      : 'Eliminar reino'
                  }
                  onClick={() => void onDeleteKingdom(kingdom.id)}
                  className="rounded p-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)] disabled:opacity-35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {kingdom.summary && (
                <p className="mt-2 text-xs text-[var(--ui-text-secondary)]">{kingdom.summary}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--ui-border)] pt-2">
                <span className="font-mono-tech text-[10px] text-[var(--ui-accent)]">
                  {linkedFactions.length} facciones
                </span>
                {linkedFactions.map((fac) => (
                  <span
                    key={fac.id}
                    className="rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-1.5 py-0.5 text-[10px] text-[var(--ui-text-secondary)]"
                  >
                    {fac.name}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

interface FactionsPanelProps {
  readonly kingdoms: readonly WorldKingdom[];
  readonly factions: readonly WorldFaction[];
  readonly locale: SupportedLocale;
  readonly onSaveFaction: (faction: WorldFaction) => Promise<void>;
  readonly onDeleteFaction: (factionId: string) => Promise<void>;
}

export function FactionsPanel({
  kingdoms,
  factions,
  locale,
  onSaveFaction,
  onDeleteFaction,
}: FactionsPanelProps) {
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [selectedKingdomIds, setSelectedKingdomIds] = useState<string[]>(() =>
    kingdoms[0] ? [kingdoms[0].id] : [],
  );
  const [summary, setSummary] = useState('');

  function toggleKingdom(kingdomId: string): void {
    setSelectedKingdomIds((prev) =>
      prev.includes(kingdomId) ? prev.filter((id) => id !== kingdomId) : [...prev, kingdomId],
    );
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!name.trim() || selectedKingdomIds.length === 0) return;
    await onSaveFaction({
      id: `faction-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim(),
      purpose: purpose.trim(),
      kingdomIds: [...selectedKingdomIds],
      summary: summary.trim(),
      gmNotes: '',
      updatedAt: new Date().toISOString(),
    });
    setName('');
    setPurpose('');
    setSummary('');
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-6">
      <form onSubmit={(e) => void handleSubmit(e)} className="surface-raised space-y-3 rounded-md p-5">
        <div className="flex items-center gap-2 text-[var(--ui-accent)]">
          <Shield className="h-4 w-4" strokeWidth={1.75} />
          <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
            {pickLocale(
              locale,
              'Registrar Facción (asociada al menos a 1 Reino)',
              'Register Faction (linked to >= 1 Kingdom)',
            )}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre * (ej. Oficiales del Gobierno, Gremio Mercante)"
            className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)]"
          />
          <input
            type="text"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="Fin / Propósito del grupo"
            className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)]"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs text-[var(--ui-text-secondary)]">
            Reinos donde opera (obligatorio al menos 1) *:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {kingdoms.map((k) => {
              const active = selectedKingdomIds.includes(k.id);
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => toggleKingdom(k.id)}
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)]/15 font-semibold text-[var(--ui-accent-hover)]'
                      : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)]'
                  }`}
                >
                  <span style={{ backgroundColor: k.color }} className="h-2 w-2 rounded-full" />
                  {k.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Notas públicas de la facción..."
            className="surface-recessed flex-1 rounded px-3 py-1.5 text-xs text-[var(--ui-text)]"
          />
          <button
            type="submit"
            disabled={selectedKingdomIds.length === 0}
            className="btn-brass inline-flex items-center gap-1 rounded px-3.5 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Registrar Facción
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {factions.map((faction) => {
          const linkedKingdoms = resolveKingdomsForFaction(faction, kingdoms);
          return (
            <article key={faction.id} className="surface-raised rounded-md p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
                    {faction.name}
                  </h3>
                  {faction.purpose && (
                    <p className="mt-0.5 text-xs text-[var(--ui-accent)]">{faction.purpose}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={factions.length <= 1}
                  onClick={() => void onDeleteFaction(faction.id)}
                  className="rounded p-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)] disabled:opacity-35"
                  aria-label={`Eliminar ${faction.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              {faction.summary && (
                <p className="mt-2 text-xs text-[var(--ui-text-secondary)]">{faction.summary}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--ui-border)] pt-2">
                {linkedKingdoms.map((k) => (
                  <span
                    key={k.id}
                    className="inline-flex items-center gap-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2 py-0.5 text-[10px] text-[var(--ui-text-secondary)]"
                  >
                    <span style={{ backgroundColor: k.color }} className="h-2 w-2 rounded-full" />
                    {k.name}
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
