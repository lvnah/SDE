import { useState } from 'react';
import { Loader2, ArrowRight, Check } from 'lucide-react';
import { api } from '../services/api';

export default function LoginView({ onLoginSuccess }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [status, setStatus] = useState('idle'); // idle | loading | success
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatus('loading');
        setError('');
        try {
            const res = await api.login({ username, password });
            localStorage.setItem('sde_token', res.token);
            setStatus('success');
            setTimeout(() => {
                onLoginSuccess(res.user);
            }, 240); // Seuil de Doherty (< 400ms)
        } catch (err) {
            setError(err.message || 'Identifiants invalides.');
            setStatus('idle');
        }
    };

    return (
        <div className="min-h-screen bg-[#0B0B0F] flex items-center justify-center p-4">
            <form
                onSubmit={handleSubmit}
                className="mask-modal bg-[#14151B]/95 backdrop-blur-2xl border border-white/[0.1] rounded-lg max-w-sm w-full p-7 space-y-5 shadow-[0_24px_64px_rgba(0,0,0,0.75),inset_0_1px_0_0_rgba(255,255,255,0.08)]"
            >
                <div className="flex items-center gap-3.5">
                    <div>
                        <h1 className="font-bold text-lg text-white">Suivi désignations ESIOC</h1>
                        <p className="text-xs font-medium text-zinc-400">Se connecter</p>
                    </div>
                </div>

                <div className="space-y-3.5">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300 mb-1.5">
                            Identifiant
                        </label>
                        <input
                            type="text"
                            required
                            autoFocus
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full min-h-[44px] rounded-md px-4 py-2.5 text-sm font-medium text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300 mb-1.5">
                            Mot de passe
                        </label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full min-h-[44px] rounded-md px-4 py-2.5 text-sm font-medium text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                        />
                    </div>
                </div>

                {error && (
                    <p className="mask-reveal text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/30 px-4 py-3 rounded-md">
                        {error}
                    </p>
                )}

                {/* Point focal unique + Pulsation + Morphing d'icône flouté */}
                <button
                    type="submit"
                    disabled={status !== 'idle'}
                    className={`elastic-btn relative w-full min-h-[46px] flex items-center justify-center gap-2 border border-white/20 text-white text-sm font-bold py-3 rounded-md select-none focus:outline-none cursor-pointer ${status === 'success'
                        ? 'bg-emerald-600'
                        : 'bg-[#975bef] hover:bg-[#8647e6]'
                        }`}
                >
                    {status === 'success' && (
                        <span className="pulse-ring absolute inset-0 rounded-[inherit] bg-emerald-400/40 pointer-events-none" />
                    )}
                    {status === 'loading' ? (
                        <Loader2 key="spin" className="icon-morph w-4 h-4 animate-spin" />
                    ) : status === 'success' ? (
                        <Check key="ok" className="icon-morph w-4 h-4 stroke-[2.75]" />
                    ) : (
                        <ArrowRight key="idle" className="icon-morph w-4 h-4" />
                    )}
                    <span>{status === 'success' ? 'Accès autorisé' : 'Se connecter'}</span>
                </button>
            </form>
        </div>
    );
}