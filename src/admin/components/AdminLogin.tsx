import { useState, type FormEvent } from 'react';
import { adminError, type AdminError } from '../adminError';
import { ArrowLeft, Lock, Mail } from 'lucide-react';
import { BrandLogo } from '../../shared/BrandLogo';
import { auth, signInWithEmailAndPassword } from '../../shared/firebaseAdmin';

export function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AdminError>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Email ou mot de passe incorrect.');
      } else if (code === 'auth/too-many-requests') {
        setError('Trop de tentatives. Veuillez patienter quelques minutes avant de réessayer.');
      } else if (code === 'auth/network-request-failed') {
        setError('Impossible de se connecter. Vérifiez votre connexion et vos identifiants.');
      } else {
        setError(adminError(err, 'Impossible de se connecter.'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 bg-[#141211] flex flex-col justify-center px-4 py-6 sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="text-center mb-5 sm:mb-8">
          <a href="../" className="inline-block mb-3">
            <BrandLogo />
          </a>
          <h1 className="text-2xl font-black text-white">Espace Administrateur</h1>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-4"
        >
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="block text-xs font-bold uppercase text-stone-500 mb-1.5">
              Adresse email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="admin-email"
                type="email"
                required
                maxLength={120}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stone-300 pl-10 pr-4 py-2.5 text-sm focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-bold uppercase text-stone-500 mb-1.5">
              Mot de passe
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <input
                id="admin-password"
                type="password"
                required
                maxLength={128}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-stone-300 pl-10 pr-4 py-2.5 text-sm focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-red-600 py-3 text-sm font-bold text-white shadow-md hover:bg-red-700 disabled:opacity-60 transition"
          >
            {busy ? 'Connexion en cours…' : 'Se connecter'}
          </button>

          <div className="flex justify-end pt-2 text-xs">
            <a href="../" className="inline-flex items-center gap-1 font-semibold text-red-600 hover:text-red-700">
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour au site
            </a>
          </div>
        </form>
      </div>
    </div>
  );
}
