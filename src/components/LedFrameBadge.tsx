interface LedFrameBadgeProps {
  intenseMode: boolean;
  onToggleIntensity: () => void;
}

export function LedFrameBadge({
  intenseMode,
  onToggleIntensity,
}: LedFrameBadgeProps) {
  return (
    <div className="led-widget">
      <button
        type="button"
        className="led-pill"
        onClick={onToggleIntensity}
        title="Cambiar intensidad del neón azul"
        aria-pressed={intenseMode}
      >
        <span className="led-dot" aria-hidden="true" />
        <span className="led-pill-text">Neón Azul</span>
        <span className="led-pill-mode">{intenseMode ? 'Ultra' : 'Normal'}</span>
      </button>
    </div>
  );
}
