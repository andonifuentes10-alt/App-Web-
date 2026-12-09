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
        title={`Color de neón activo: ${activeTheme.name}. Haz clic para elegir otro color`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <span className="led-dot" aria-hidden="true" />
        <span className="led-pill-text">Neón {activeTheme.name}</span>
        <span className="led-pill-mode">{intenseMode ? 'Ultra' : 'Normal'}</span>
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
          aria-label="Selector de color de neón"
        >
          <div className="led-popover-head">
            <div>
              <strong>Color del Neón</strong>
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
