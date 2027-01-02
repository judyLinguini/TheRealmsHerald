import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_PIN_SYMBOLS,
  createDefaultMapDisplaySettings,
  type MapDisplaySettings,
  type MapPinKind,
  type MapSymbolIconKey,
} from '@core/world/worldAtlas';
import { Modal } from '@shared/ui/Modal';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import {
  ALL_MAP_PIN_KINDS,
  ALL_MAP_SYMBOL_KEYS,
  ATLAS_SYMBOL_ICONS,
  ATLAS_SYMBOL_LABELS,
  MAP_PIN_KIND_LABELS,
} from './atlasSymbolRegistry';

interface MapDisplaySettingsModalProps {
  readonly open: boolean;
  readonly displaySettings: MapDisplaySettings;
  readonly symbolOverrides: Readonly<Record<string, MapSymbolIconKey>>;
  readonly onClose: () => void;
  readonly onSave: (
    nextDisplay: MapDisplaySettings,
    nextSymbols: Record<string, MapSymbolIconKey>,
  ) => Promise<void>;
}

export function MapDisplaySettingsModal({
  open,
  displaySettings,
  symbolOverrides,
  onClose,
  onSave,
}: MapDisplaySettingsModalProps) {
  const [tab, setTab] = useState<'display' | 'symbols'>('display');
  const [draftDisplay, setDraftDisplay] = useState<MapDisplaySettings>(displaySettings);
  const [draftSymbols, setDraftSymbols] = useState<Record<string, MapSymbolIconKey>>(() => ({
    ...symbolOverrides,
  }));
  const [editingKind, setEditingKind] = useState<MapPinKind>('capital');

  useEffect(() => {
    if (!open) return;
    setDraftDisplay({ ...displaySettings });
    setDraftSymbols({ ...symbolOverrides });
  }, [open, displaySettings, symbolOverrides]);

  async function handleSave(): Promise<void> {
    await onSave(draftDisplay, draftSymbols);
    onClose();
  }

  return (
    <Modal
      open={open}
      size="lg"
      title="Visualización y Simbología del Atlas"
      subtitle="Ajusta el tamaño de pines, transparencia de textos y símbolos por tipo de ubicación."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-slate rounded px-3.5 py-2 text-xs">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="btn-brass rounded px-4 py-2 text-xs font-semibold"
          >
            Aplicar cambios
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <SegmentedTabs
          ariaLabel="Ajustes de mapa"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'display', label: 'Escala y Transparencia' },
            { value: 'symbols', label: 'Simbología por Tipo' },
          ]}
        />

        {/* Fixed height so switching tabs never jumps the modal */}
        <div className="h-[360px] overflow-y-auto pr-1">
          {tab === 'display' ? (
            <DisplaySlidersTab
              draft={draftDisplay}
              onChange={setDraftDisplay}
              onReset={() => setDraftDisplay(createDefaultMapDisplaySettings())}
            />
          ) : (
            <SymbolCustomizerTab
              editingKind={editingKind}
              draftSymbols={draftSymbols}
              onSelectKind={setEditingKind}
              onAssignSymbol={(kind, icon) =>
                setDraftSymbols((prev) => ({ ...prev, [kind]: icon }))
              }
              onResetAll={() => setDraftSymbols({})}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}

function DisplaySlidersTab({
  draft,
  onChange,
  onReset,
}: {
  readonly draft: MapDisplaySettings;
  readonly onChange: (next: MapDisplaySettings) => void;
  readonly onReset: () => void;
}) {
  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SliderField
          label="Tamaño de pines y simbología"
          valueLabel={`${Math.round(draft.pinScale * 100)}%`}
          min={0.5}
          max={2.0}
          step={0.05}
          value={draft.pinScale}
          onChange={(v) => onChange({ ...draft, pinScale: v })}
        />
        <SliderField
          label="Tamaño de textos y etiquetas"
          valueLabel={`${Math.round(draft.labelScale * 100)}%`}
          min={0.6}
          max={1.8}
          step={0.05}
          value={draft.labelScale}
          onChange={(v) => onChange({ ...draft, labelScale: v })}
        />
        <SliderField
          label="Opacidad de textos"
          valueLabel={`${Math.round(draft.labelOpacity * 100)}%`}
          min={0.2}
          max={1.0}
          step={0.05}
          value={draft.labelOpacity}
          onChange={(v) => onChange({ ...draft, labelOpacity: v })}
        />
        <SliderField
          label="Opacidad del fondo de etiquetas"
          valueLabel={`${Math.round(draft.labelBgOpacity * 100)}%`}
          min={0}
          max={1.0}
          step={0.05}
          value={draft.labelBgOpacity}
          onChange={(v) => onChange({ ...draft, labelBgOpacity: v })}
        />
        <SliderField
          label="Opacidad de relleno de territorios"
          valueLabel={`${Math.round(draft.territoryOpacity * 100)}%`}
          min={0.05}
          max={0.65}
          step={0.02}
          value={draft.territoryOpacity}
          onChange={(v) => onChange({ ...draft, territoryOpacity: v })}
        />

        <div className="surface-recessed flex flex-col justify-center gap-2 rounded p-3">
          <label className="flex items-center gap-2 text-[var(--ui-text)]">
            <input
              type="checkbox"
              checked={draft.showPinLabels}
              onChange={(e) => onChange({ ...draft, showPinLabels: e.target.checked })}
            />
            Mostrar etiquetas en los pines
          </label>
          <label className="flex items-center gap-2 text-[var(--ui-text)]">
            <input
              type="checkbox"
              checked={draft.showTerritoryLabels}
              onChange={(e) => onChange({ ...draft, showTerritoryLabels: e.target.checked })}
            />
            Mostrar nombres de áreas y territorios
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3">
        <span className="text-[11px] text-[var(--ui-text-secondary)]">
          Los pines y textos mantienen un tamaño de lectura constante al acercar o alejar el mapa.
        </span>
        <button
          type="button"
          onClick={onReset}
          className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px]"
        >
          <RotateCcw className="h-3 w-3" />
          Restablecer
        </button>
      </div>
    </div>
  );
}

function SliderField({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}: {
  readonly label: string;
  readonly valueLabel: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onChange: (val: number) => void;
}) {
  return (
    <div className="surface-recessed space-y-1.5 rounded p-3">
      <div className="flex items-center justify-between">
        <span className="text-[var(--ui-text-secondary)]">{label}</span>
        <span className="font-mono-tech font-semibold text-[var(--ui-accent)]">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--ui-accent)]"
      />
    </div>
  );
}

function SymbolCustomizerTab({
  editingKind,
  draftSymbols,
  onSelectKind,
  onAssignSymbol,
  onResetAll,
}: {
  readonly editingKind: MapPinKind;
  readonly draftSymbols: Readonly<Record<string, MapSymbolIconKey>>;
  readonly onSelectKind: (kind: MapPinKind) => void;
  readonly onAssignSymbol: (kind: MapPinKind, icon: MapSymbolIconKey) => void;
  readonly onResetAll: () => void;
}) {
  const activeSymbolForKind = draftSymbols[editingKind] ?? DEFAULT_PIN_SYMBOLS[editingKind];

  return (
    <div className="grid grid-cols-1 gap-4 text-xs md:grid-cols-12">
      <div className="space-y-1.5 md:col-span-5">
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[10px] text-[var(--ui-text-muted)] uppercase">
            Categorías de Puntos
          </span>
          <button
            type="button"
            onClick={onResetAll}
            className="text-[11px] text-[var(--ui-accent)] hover:underline"
          >
            Restaurar todos
          </button>
        </div>
        <ul className="space-y-1">
          {ALL_MAP_PIN_KINDS.map((kind) => {
            const symKey = draftSymbols[kind] ?? DEFAULT_PIN_SYMBOLS[kind];
            const Icon = ATLAS_SYMBOL_ICONS[symKey];
            const selected = editingKind === kind;
            return (
              <li key={kind}>
                <button
                  type="button"
                  onClick={() => onSelectKind(kind)}
                  className={`flex w-full items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-left transition-colors duration-200 ${
                    selected
                      ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-accent-hover)]'
                      : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text)] hover:border-[var(--ui-border-strong)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 text-[var(--ui-accent)]" strokeWidth={1.75} />
                    <span>{MAP_PIN_KIND_LABELS[kind]}</span>
                  </span>
                  <span className="font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
                    {ATLAS_SYMBOL_LABELS[symKey]}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="space-y-2 md:col-span-7">
        <div className="font-mono-tech text-[10px] text-[var(--ui-text-muted)] uppercase">
          Elegir símbolo para: {MAP_PIN_KIND_LABELS[editingKind]}
        </div>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
          {ALL_MAP_SYMBOL_KEYS.map((iconKey) => {
            const Icon = ATLAS_SYMBOL_ICONS[iconKey];
            const isActive = activeSymbolForKind === iconKey;
            return (
              <button
                key={iconKey}
                type="button"
                onClick={() => onAssignSymbol(editingKind, iconKey)}
                className={`flex flex-col items-center gap-1 rounded border p-2 text-center transition-colors duration-200 ${
                  isActive
                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)]/20 text-[var(--ui-accent-hover)]'
                    : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-border-strong)] hover:text-[var(--ui-text)]'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
                <span className="w-full truncate text-[10px]">{ATLAS_SYMBOL_LABELS[iconKey]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
