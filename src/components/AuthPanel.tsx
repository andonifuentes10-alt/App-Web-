import { useState, type FormEvent } from 'react';
import { Lock, LogIn, Mail, UserPlus } from 'lucide-react';
import {
  mapFirebaseAuthError,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../utils/firebaseService';

interface AuthPanelProps {
  onAuthSuccess?: (message: string) => void;
  compact?: boolean;
}

export function AuthPanel({ onAuthSuccess, compact = false }: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleEmailSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (mode === 'register' && !name.trim()) {
      setError('Introduce tu nombre para crear la cuenta.');
      return;
    }
    if (!email.trim()) {
      setError('Introduce tu correo electrónico.');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await signInWithEmail(email, password);
        onAuthSuccess?.(`Sesión iniciada como ${user.email ?? 'usuario'}`);
      } else {
        const user = await signUpWithEmail(name, email, password);
        onAuthSuccess?.(`Cuenta creada para ${user.email ?? name.trim()}`);
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleClick() {
    setError(null);
    setLoading(true);
    try {
      const user = await signInWithGoogle();
      onAuthSuccess?.(
        `Conectado con Google: ${user.displayName || user.email || 'Usuario'}`,
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`auth-panel ${compact ? 'is-compact' : ''}`}>
      <div className="auth-panel-head">
        <div>
          <span className="eyebrow">Firebase Authentication · Acceso Seguro</span>
          <h2>
            {mode === 'login' ? 'Inicia sesión en tu cuenta' : 'Crea tu cuenta K&T'}
          </h2>
          <p>
            Sincroniza tu carro, pedidos, favoritos, stock y preferencias en
            tiempo real con Cloud Firestore.
          </p>
        </div>

        <div className="auth-mode-switch" role="tablist" aria-label="Modo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`filter-pill ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`filter-pill ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            Crear cuenta
          </button>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-google btn-full"
        onClick={handleGoogleClick}
        disabled={loading}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
          />
          <path
            fill="#34A853"
            d="M3.7 7.3l3.2 2.3C7.8 7.5 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.6 12 2.6 8.3 2.6 5.2 4.7 3.7 7.3z"
          />
          <path
            fill="#FBBC05"
            d="M12 21.4c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.2 4.8 5.5 8.8 5.5z"
          />
          <path
            fill="#4285F4"
            d="M21 12.3c0-.7-.1-1.3-.2-2H12v3.9h5.5c-.3 1.3-1 2.3-2.1 3l3 2.5c1.8-1.6 2.6-4 2.6-7.4z"
          />
        </svg>
        <span>Continuar con Google</span>
      </button>

      <div className="auth-divider">
        <span>o con correo y contraseña</span>
      </div>

      <form className="auth-form" onSubmit={handleEmailSubmit}>
        {mode === 'register' && (
          <label className="field">
            <span>Nombre completo</span>
            <input
              type="text"
              placeholder="Ej. Andoni Fuentes"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading}
              required
            />
          </label>
        )}

        <label className="field">
          <span>
            <Mail size={13} /> Correo electrónico
          </span>
          <input
            type="email"
            placeholder="tu@correo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            required
          />
        </label>

        <label className="field">
          <span>
            <Lock size={13} /> Contraseña
          </span>
          <input
            type="password"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
            required
            minLength={6}
          />
        </label>

        {error && <p className="form-error">{error}</p>}

        <button
          type="submit"
          className="btn btn-primary btn-full"
          disabled={loading}
        >
          {mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
          <span>
            {loading
              ? 'Conectando...'
              : mode === 'login'
                ? 'Iniciar sesión con correo'
                : 'Crear cuenta y entrar'}
          </span>
        </button>
      </form>
    </div>
  );
}
