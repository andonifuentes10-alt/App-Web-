import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Sparkles } from 'lucide-react';
import type { NeonTheme } from '../types';
import { NEON_THEMES } from '../utils/ledCycle';

interface LedFrameBadgeProps {
  activeTheme: NeonTheme;
  intenseMode: boolean;
  onSelectTheme: (colorId: string) => void;
  onToggleIntensity: () => void;
}

function PaletteBrushIcon() {
  return (
    <svg
      className="palette-brush-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Painter's palette */}
      <path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6h1.8A4.7 4.7 0 0 0 21 10.5C21 6.3 17 3 12 3z" />
      <circle cx="7.5" cy="10.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="7.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="7.8" r="1.1" fill="currentColor" stroke="none" />
      {/* Paintbrush */}
      <path d="M21.2 2.8a1.4 1.4 0 0 1 0 2l-6.6 6.6-2-2 6.6-6.6a1.4 1.4 0 0 1 2 0z" fill="var(--led-soft-strong)" />
      <path d="M12.6 9.4c-1.5.5-2.1 1.6-2 2.9 1.4.2 2.5-.5 3-1.9l-1-1z" fill="var(--led-secondary)" />
    </svg>
  );
}

export function LedFrameBadge({
  activeTheme,
  intenseMode,
  onSelectTheme,
  onToggleIntensity,
}: LedFrameBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className="led-widget" ref={containerRef}>
      <button
        type="button"
        className={`led-pill ${isOpen ? 'is-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        title={`Personalización · Neón activo: ${activeTheme.name}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <PaletteBrushIcon />
        <span className="led-pill-text">Personalización</span>
        <span className="led-dot" aria-hidden="true" />
        <ChevronDown
          size={14}
          className={`led-chevron ${isOpen ? 'is-rotated' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          className="led-popover"
          role="dialog"
          aria-label="Personalización de color neón"
        >
          <div className="led-popover-head">
            <div>
              <strong>Personalización · Neón {activeTheme.name}</strong>
              <span>Se recuerda al volver a abrir la app</span>
            </div>
            <button
              type="button"
              className={`led-intensity-btn ${intenseMode ? 'is-ultra' : ''}`}
              onClick={onToggleIntensity}
              aria-pressed={intenseMode}
              title="Cambiar brillo del neón"
            >
              <Sparkles size={13} />
              <span>{intenseMode ? 'Ultra' : 'Normal'}</span>
            </button>
          </div>

          <div className="led-swatch-grid" role="listbox" aria-label="Colores disponibles">
            {NEON_THEMES.map((theme) => {
              const isSelected = theme.id === activeTheme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`led-swatch ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    onSelectTheme(theme.id);
                  }}
                >
                  <span
                    className="led-swatch-dot"
                    style={{
                      backgroundColor: theme.hex,
                      boxShadow: `0 0 8px ${theme.secondaryHex}, 0 0 16px ${theme.hex}`,
                      borderColor: theme.coreHex,
                    }}
                    aria-hidden="true"
                  />
                  <span className="led-swatch-name">{theme.name}</span>
                  {isSelected && (
                    <Check size={14} className="led-swatch-check" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
