import { useState } from 'react';
import { Calculator, Coins, Dices, MessageSquare } from 'lucide-react';
import { DiceEngine } from '@core/dice/DiceEngine';
import {
  calculateAdjustedPrice,
  calculateSocialCheck,
  type OpinionTierBracket,
  type SocialSkillKind,
} from '@core/world/publicOpinionEngine';

interface ReputationCalculatorCardProps {
  readonly targetName: string;
  readonly reputation: number;
  readonly notoriety: number;
  readonly tiers: readonly OpinionTierBracket[];
}

const diceEngine = new DiceEngine();

function formatSigned(val: number): string {
  return val >= 0 ? `+${val}` : `${val}`;
}

export function ReputationCalculatorCard({
  targetName,
  reputation,
  notoriety,
  tiers,
}: ReputationCalculatorCardProps) {
  const [basePrice, setBasePrice] = useState(100);
  const [extraPct, setExtraPct] = useState(0);
  const [currency, setCurrency] = useState('PO');

  const [skill, setSkill] = useState<SocialSkillKind>('persuasion');
  const [baseDc, setBaseDc] = useState(15);
  const [charBonus, setCharBonus] = useState(3);
  const [lastRoll, setLastRoll] = useState<{ d20: number; total: number; passed: boolean } | null>(
    null,
  );

  const priceCalc = calculateAdjustedPrice({
    basePrice,
    reputation,
    tiers,
    extraModifierPct: extraPct,
  });

  const socialCalc = calculateSocialCheck({
    baseDc,
    skill,
    reputation,
    notoriety,
    tiers,
  });

  function handleQuickSocialRoll(): void {
    const res = diceEngine.roll(`1d20${charBonus >= 0 ? `+${charBonus}` : charBonus}`);
    const d20 = res.rolls[0] ?? 10;
    setLastRoll({
      d20,
      total: res.total,
      passed: res.total >= socialCalc.effectiveDc,
    });
  }

  return (
    <section className="surface-raised space-y-4 rounded-md p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[var(--ui-accent)]">
          <Calculator className="h-4 w-4" strokeWidth={1.75} />
          <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
            Calculadora Rápida en Mesa · {targetName}
          </h3>
        </div>
        <span className="font-mono-tech text-[11px] text-[var(--ui-text-secondary)]">
          Tramo: {priceCalc.tierLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Price Calculator */}
        <div className="surface-recessed space-y-3 rounded p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--ui-text)]">
            <Coins className="h-3.5 w-3.5 text-[var(--ui-accent)]" />
            Calculadora de Precios / Comercio
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-[var(--ui-text-muted)]">Precio base</label>
              <input
                type="number"
                min={0}
                step="any"
                value={basePrice}
                onChange={(e) => setBasePrice(Number(e.target.value) || 0)}
                className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-[var(--ui-text-muted)]">Regateo %</label>
              <input
                type="number"
                min={-50}
                max={100}
                value={extraPct}
                onChange={(e) => setExtraPct(Number(e.target.value) || 0)}
                className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-[var(--ui-text-muted)]">Moneda</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)]"
              >
                <option value="PO">PO</option>
                <option value="PP">PP</option>
                <option value="PC">PC</option>
                <option value="Cr">Cr</option>
              </select>
            </div>
          </div>

          <div className="flex items-baseline justify-between rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2">
            <span className="text-[11px] text-[var(--ui-text-secondary)]">
              Ajuste aplicado ({formatSigned(priceCalc.appliedPct)}%)
            </span>
            <span className="font-mono-tech text-base font-bold text-[var(--ui-accent-hover)]">
              {priceCalc.finalPrice} {currency}
            </span>
          </div>
        </div>

        {/* Persuasion / Intimidation / Deception Calculator */}
        <div className="surface-recessed space-y-3 rounded p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--ui-text)]">
            <MessageSquare className="h-3.5 w-3.5 text-[var(--ui-accent)]" />
            Calculadora Social (Persuasión / Intimidación)
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-[var(--ui-text-muted)]">Habilidad</label>
              <select
                value={skill}
                onChange={(e) => {
                  setSkill(e.target.value as SocialSkillKind);
                  setLastRoll(null);
                }}
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)]"
              >
                <option value="persuasion">Persuasión</option>
                <option value="intimidation">Intimidación</option>
                <option value="deception">Engaño</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-[var(--ui-text-muted)]">CD base</label>
              <input
                type="number"
                min={1}
                max={40}
                value={baseDc}
                onChange={(e) => setBaseDc(Math.max(1, Number(e.target.value) || 10))}
                className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-[var(--ui-text-muted)]">Bon. PJ</label>
              <input
                type="number"
                min={-10}
                max={30}
                value={charBonus}
                onChange={(e) => setCharBonus(Number(e.target.value) || 0)}
                className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-[var(--ui-text)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-2">
            <div>
              <div className="font-mono-tech text-sm font-bold text-[var(--ui-accent-hover)]">
                CD Efectiva: {socialCalc.effectiveDc}
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
                Rep {formatSigned(socialCalc.reputationMod)} · Notoriedad{' '}
                {formatSigned(socialCalc.notorietyMod)}
              </div>
            </div>
            <button
              type="button"
              onClick={handleQuickSocialRoll}
              className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold"
            >
              <Dices className="h-3.5 w-3.5 text-[var(--ui-accent)]" />
              Probar 1d20
            </button>
          </div>

          {lastRoll && (
            <div
              className={`font-mono-tech rounded border px-2.5 py-1.5 text-[11px] ${
                lastRoll.passed
                  ? 'border-[var(--ui-success)]/60 bg-[var(--ui-success)]/10 text-[var(--ui-success)]'
                  : 'border-[var(--ui-danger)]/60 bg-[var(--ui-danger)]/10 text-[var(--ui-danger)]'
              }`}
            >
              Tirada: d20({lastRoll.d20}) {formatSigned(charBonus)} = <strong>{lastRoll.total}</strong>{' '}
              vs CD {socialCalc.effectiveDc} → {lastRoll.passed ? 'ÉXITO' : 'FALLO'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
