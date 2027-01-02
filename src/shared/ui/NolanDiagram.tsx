export interface NolanDiagramPoint {
  readonly id: string;
  readonly label: string;
  readonly subtitle?: string;
  /** Horizontal affinity axis: -100 (hostile) to +100 (allied). */
  readonly x: number;
  /** Exposure / influence axis: 0 (low) to 100 (high). */
  readonly y: number;
  readonly color?: string;
}

export interface NolanQuadrantLabels {
  readonly top: string;
  readonly left: string;
  readonly right: string;
  readonly bottom: string;
  readonly center: string;
}

export interface NolanDiagramProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly positiveAxisLabel: string;
  readonly exposureAxisLabel: string;
  readonly quadrants: NolanQuadrantLabels;
  readonly points: readonly NolanDiagramPoint[];
  readonly selectedId?: string | null;
  readonly onSelectPoint?: (id: string) => void;
}

const CX = 290;
const CY = 170;
const HALF_SPAN = 112;

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function projectToNolanDiamond(x: number, y: number): { readonly px: number; readonly py: number } {
  const affinity = clampUnit((x + 100) / 200);
  const exposure = clampUnit(y / 100);
  return {
    px: CX + (affinity - exposure) * HALF_SPAN,
    py: CY + (1 - affinity - exposure) * HALF_SPAN,
  };
}

function buildDiamondPolygon(cx: number, cy: number, radius: number): string {
  return `${cx},${cy - radius} ${cx + radius},${cy} ${cx},${cy + radius} ${cx - radius},${cy}`;
}

function buildQuadrantPolygon(
  a0: number,
  a1: number,
  b0: number,
  b1: number,
): string {
  const corners: readonly (readonly [number, number])[] = [
    [a0, b0],
    [a1, b0],
    [a1, b1],
    [a0, b1],
  ];
  return corners
    .map(([a, b]) => {
      const px = CX + (a - b) * HALF_SPAN;
      const py = CY + (1 - a - b) * HALF_SPAN;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');
}

function resolvePointColor(point: NolanDiagramPoint): string {
  if (point.color) return point.color;
  if (point.x >= 40) return '#5fa070';
  if (point.x <= -40) return '#cf5b52';
  return '#d69d49';
}

export function NolanDiagram({
  title,
  subtitle,
  positiveAxisLabel,
  exposureAxisLabel,
  quadrants,
  points,
  selectedId,
  onSelectPoint,
}: NolanDiagramProps) {
  const selectedPoint = points.find((pt) => pt.id === selectedId) ?? null;

  return (
    <section className="surface-raised rounded-md p-4">
      <div className="mb-3 flex items-center justify-between gap-4 border-b border-[var(--ui-border)] pb-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-display truncate text-sm font-bold text-[var(--ui-text)]">{title}</h3>
          {subtitle && (
            <p className="truncate text-[11px] text-[var(--ui-text-secondary)]">{subtitle}</p>
          )}
        </div>
        <div className="flex h-7 shrink-0 items-center">
          {selectedPoint && (
            <span
              title={`${selectedPoint.label}: ${selectedPoint.x >= 0 ? `+${selectedPoint.x}` : selectedPoint.x} / ${selectedPoint.y}`}
              className="font-mono-tech max-w-[240px] truncate rounded border border-[var(--ui-accent)]/40 bg-[var(--ui-accent)]/10 px-2.5 py-1 text-[11px] text-[var(--ui-accent)]"
            >
              {selectedPoint.label}:{' '}
              {selectedPoint.x >= 0 ? `+${selectedPoint.x}` : selectedPoint.x} / {selectedPoint.y}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <svg
            viewBox="0 0 580 340"
            role="img"
            aria-label={title}
            className="mx-auto w-full max-w-[580px] select-none"
          >
            {/* Outer diamond quadrants with subtle semantic fills */}
            <polygon
              points={buildQuadrantPolygon(0.5, 1, 0.5, 1)}
              fill="#5fa070"
              fillOpacity="0.11"
            />
            <polygon
              points={buildQuadrantPolygon(0, 0.5, 0.5, 1)}
              fill="#cf5b52"
              fillOpacity="0.12"
            />
            <polygon
              points={buildQuadrantPolygon(0.5, 1, 0, 0.5)}
              fill="#d69d49"
              fillOpacity="0.09"
            />
            <polygon
              points={buildQuadrantPolygon(0, 0.5, 0, 0.5)}
              fill="#78716c"
              fillOpacity="0.08"
            />

            {/* Outer border */}
            <polygon
              points={buildDiamondPolygon(CX, CY, HALF_SPAN)}
              fill="none"
              stroke="var(--ui-border-strong)"
              strokeWidth="1.4"
            />

            {/* Internal 50% cross-axis dividers */}
            <line
              x1={CX - HALF_SPAN * 0.5}
              y1={CY - HALF_SPAN * 0.5}
              x2={CX + HALF_SPAN * 0.5}
              y2={CY + HALF_SPAN * 0.5}
              stroke="var(--ui-border-strong)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <line
              x1={CX + HALF_SPAN * 0.5}
              y1={CY - HALF_SPAN * 0.5}
              x2={CX - HALF_SPAN * 0.5}
              y2={CY + HALF_SPAN * 0.5}
              stroke="var(--ui-border-strong)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />

            {/* Central equilibrium diamond */}
            <polygon
              points={buildDiamondPolygon(CX, CY, HALF_SPAN * 0.34)}
              fill="var(--ui-surface)"
              fillOpacity="0.72"
              stroke="var(--ui-accent)"
              strokeOpacity="0.45"
              strokeWidth="1"
            />

            {/* Quadrant Labels */}
            <text
              x={CX}
              y={CY - HALF_SPAN - 12}
              textAnchor="middle"
              fill="#84c395"
              fontSize="10"
              fontWeight="600"
            >
              {quadrants.top}
            </text>
            <text
              x={CX - HALF_SPAN - 10}
              y={CY + 3}
              textAnchor="end"
              fill="#e48b84"
              fontSize="10"
              fontWeight="600"
            >
              {quadrants.left}
            </text>
            <text
              x={CX + HALF_SPAN + 10}
              y={CY + 3}
              textAnchor="start"
              fill="#e0b068"
              fontSize="10"
              fontWeight="600"
            >
              {quadrants.right}
            </text>
            <text
              x={CX}
              y={CY + HALF_SPAN + 20}
              textAnchor="middle"
              fill="var(--ui-text-secondary)"
              fontSize="10"
              fontWeight="600"
            >
              {quadrants.bottom}
            </text>
            <text
              x={CX}
              y={CY + 3}
              textAnchor="middle"
              fill="var(--ui-text-muted)"
              fontSize="9"
              letterSpacing="0.06em"
            >
              {quadrants.center}
            </text>

            {/* Diagonal axis titles */}
            <text
              x={CX + HALF_SPAN * 0.62}
              y={CY + HALF_SPAN * 0.68}
              textAnchor="start"
              fill="var(--ui-text-muted)"
              fontSize="9"
            >
              ↗ {positiveAxisLabel}
            </text>
            <text
              x={CX - HALF_SPAN * 0.62}
              y={CY + HALF_SPAN * 0.68}
              textAnchor="end"
              fill="var(--ui-text-muted)"
              fontSize="9"
            >
              ↖ {exposureAxisLabel}
            </text>

            {/* Plotted entities */}
            {points.map((point) => {
              const { px, py } = projectToNolanDiamond(point.x, point.y);
              const isSelected = point.id === selectedId;
              const fill = resolvePointColor(point);
              return (
                <g
                  key={point.id}
                  onClick={() => onSelectPoint?.(point.id)}
                  className={onSelectPoint ? 'cursor-pointer' : undefined}
                >
                  {isSelected && (
                    <circle
                      cx={px}
                      cy={py}
                      r="11"
                      fill={fill}
                      fillOpacity="0.22"
                      stroke={fill}
                      strokeWidth="1.2"
                    />
                  )}
                  <circle
                    cx={px}
                    cy={py}
                    r={isSelected ? '6.5' : '5'}
                    fill={fill}
                    stroke="#141210"
                    strokeWidth="1.5"
                  />
                  <text
                    x={px}
                    y={py - 10}
                    textAnchor="middle"
                    fill="var(--ui-text)"
                    fontSize="9.5"
                    fontWeight={isSelected ? '700' : '500'}
                  >
                    {point.label.length > 20 ? `${point.label.slice(0, 19)}…` : point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Compact tabular index for quick comparison & selection */}
        <div className="space-y-1.5 lg:col-span-4">
          <div className="font-mono-tech text-[10px] tracking-wider text-[var(--ui-text-muted)] uppercase">
            Posición Actual ({points.length})
          </div>
          {points.length === 0 ? (
            <p className="text-xs text-[var(--ui-text-muted)]">
              Aún no hay gobiernos ni facciones trazados en el diagrama.
            </p>
          ) : (
            <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
              {points.map((pt) => {
                const isSelected = pt.id === selectedId;
                const dotColor = resolvePointColor(pt);
                return (
                  <li key={pt.id}>
                    <button
                      type="button"
                      onClick={() => onSelectPoint?.(pt.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-left text-xs transition-colors duration-250 ${
                        isSelected
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)]'
                          : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: dotColor }}
                        />
                        <span className="truncate font-medium text-[var(--ui-text)]">
                          {pt.label}
                        </span>
                      </span>
                      <span className="font-mono-tech shrink-0 text-[11px] text-[var(--ui-text-secondary)]">
                        {pt.x >= 0 ? `+${pt.x}` : pt.x} · {pt.y}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
