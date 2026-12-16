import { AlertTriangle, Check, X } from 'lucide-react';
import Modal from './Modal';

export default function ConfirmModal({
    open,
    title = 'Confirmation',
    message,
    confirmLabel = 'Confirmer',
    cancelLabel = 'Annuler',
    variant = 'primary', // 'primary' | 'danger'
    onConfirm,
    onCancel,
    aPositionner = false
}) {
    if (!open) return null;

    const isDanger = variant === 'danger';

    return (
        <Modal onClose={onCancel} zIndex={10050} aPositionner={aPositionner}>
            <div className="mask-modal bg-[#14151B]/95 backdrop-blur-2xl border border-white/[0.14] rounded-lg max-w-md w-full p-6 space-y-4 shadow-[0_28px_72px_rgba(0,0,0,0.85)]">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center border ${isDanger
                                ? 'bg-rose-500/20 border-rose-400/35 text-rose-300'
                                : 'bg-[#975bef]/20 border-[#975bef]/35 text-purple-300'
                                }`}
                        >
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                        <h3 className="text-lg font-bold text-white">{title}</h3>
                    </div>

                    <button
                        type="button"
                        onClick={onCancel}
                        className="elastic-btn w-9 h-9 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <p className="text-sm text-zinc-300 leading-relaxed">{message}</p>

                <div className="flex justify-end gap-2.5 pt-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="elastic-btn min-h-[40px] px-5 py-2 text-xs font-bold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] hover:text-white rounded-md cursor-pointer"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={`elastic-btn min-h-[40px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold border border-white/25 text-white rounded-md cursor-pointer ${isDanger ? 'bg-rose-600 hover:bg-rose-500' : 'bg-[#975bef] hover:bg-[#8647e6]'
                            }`}
                    >
                        <Check className="w-4 h-4" />
                        <span>{confirmLabel}</span>
                    </button>
                </div>
            </div>
        </Modal>
    );
}
