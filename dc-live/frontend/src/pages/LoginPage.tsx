import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, Radio, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const {
    signInWithEmail,
    registerWithEmail,
    signInWithGoogle,
    demoAutoLogin,
    supabaseConfigured,
    profile,
  } = useAuth();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (profile) {
    return (
      <div className="max-w-md mx-auto glass-panel p-8 text-center space-y-4">
        <Radio className="w-10 h-10 text-brand-live mx-auto" />
        <h2 className="text-xl font-bold">Signed in as {profile.displayName}</h2>
        <p className="text-xs text-slate-400">Role: {profile.role.toUpperCase()}</p>
        <button
          onClick={() =>
            navigate(
              profile.role === 'admin'
                ? '/admin'
                : profile.role === 'broadcaster'
                ? '/broadcaster'
                : '/'
            )
          }
          className="px-6 py-2.5 rounded-xl bg-brand-purple hover:bg-brand-violet font-bold text-sm"
        >
          Go to Workspace
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (isRegister) {
        await registerWithEmail(email, password);
        setInfo('Account created! Check your email to confirm if email verification is enabled.');
      } else {
        await signInWithEmail(email, password);
        navigate('/broadcaster');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto glass-panel p-8 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-purple to-brand-blue flex items-center justify-center mx-auto">
          <LogIn className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-2xl font-extrabold">DC Live Sign In</h2>
        <p className="text-xs text-slate-400">
          For authorised DC Live Broadcasters and Administrators (Supabase Auth)
        </p>
      </div>

      {!supabaseConfigured && (
        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <span>
            Supabase Client is not configured. Set <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> in <code>frontend/.env</code>.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {info && (
        <div className="p-3 rounded-xl bg-brand-live/15 border border-brand-live/40 text-brand-live text-xs">
          {info}
        </div>
      )}

      <button
        type="button"
        onClick={async () => {
          setError(null);
          setSubmitting(true);
          try {
            await demoAutoLogin();
            navigate('/broadcaster');
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Demo auto login failed');
          } finally {
            setSubmitting(false);
          }
        }}
        disabled={submitting || !supabaseConfigured}
        className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-live to-emerald-600 hover:opacity-95 text-navy-950 font-extrabold text-sm shadow-lg transition disabled:opacity-50"
      >
        {submitting ? 'Signing in...' : 'One-Click Demo Auto Login (Admin / Broadcaster)'}
      </button>

      <div className="relative flex py-1 items-center">
        <div className="flex-grow border-t border-white/10" />
        <span className="flex-shrink mx-3 text-[11px] text-slate-500 uppercase">or</span>
        <div className="flex-grow border-t border-white/10" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs text-slate-300 mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-300 mb-1">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950 border border-white/10 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={submitting || !supabaseConfigured}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-purple to-brand-blue font-bold text-sm disabled:opacity-50"
        >
          {submitting ? 'Signing in...' : isRegister ? 'Create Account' : 'Sign In'}
        </button>
      </form>

      <button
        onClick={() => void signInWithGoogle()}
        disabled={!supabaseConfigured}
        className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium disabled:opacity-50"
      >
        Continue with Google
      </button>

      <div className="text-center text-xs text-slate-400">
        <button onClick={() => setIsRegister(!isRegister)} className="hover:text-white underline">
          {isRegister ? 'Already have an account? Sign In' : 'Need an account? Register'}
        </button>
      </div>
    </div>
  );
}
