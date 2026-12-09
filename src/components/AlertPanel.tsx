import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, LogOut, Trash2, XCircle, type LucideIcon } from "lucide-react";
import { ios } from "@/lib/motion";

/**
 * Panel peringatan bergaya iOS dengan material Liquid Glass, pengganti `window.confirm/alert`.
 *
 *   const { confirm, alert, notify } = useAlert();
 *   if (await confirm({ title: "Hapus riwayat chat?", tone: "danger", confirmText: "Hapus" })) …
 *   notify({ title: "Riwayat chat dihapus", tone: "success" });
 */

export type AlertTone = "danger" | "warning" | "success" | "info";
export type AlertIcon = "trash" | "logout" | "warning" | "success" | "info" | "error";

type DialogOptions = {
  title: string;
  message?: string;
  tone?: AlertTone;
  icon?: AlertIcon;
  confirmText?: string;
  cancelText?: string;
};

type NotifyOptions = { title: string; message?: string; tone?: AlertTone | "error"; duration?: number };

type DialogState = DialogOptions & { kind: "confirm" | "alert"; resolve: (v: boolean) => void };
type Toast = NotifyOptions & { id: number };

type AlertApi = {
  confirm: (o: DialogOptions) => Promise<boolean>;
  alert: (o: DialogOptions) => Promise<void>;
  notify: (o: NotifyOptions) => void;
};

const AlertContext = createContext<AlertApi | null>(null);

const ICONS: Record<AlertIcon, LucideIcon> = {
  trash: Trash2,
  logout: LogOut,
  warning: AlertTriangle,
  success: CheckCircle2,
  info: Info,
  error: XCircle,
};

const TONE: Record<AlertTone | "error", { icon: AlertIcon; badge: string; button: string }> = {
  danger: {
    icon: "trash",
    badge: "bg-red-500/12 text-red-500 ring-red-500/20",
    button: "bg-red-500 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_-8px_rgba(239,68,68,0.7)]",
  },
  error: {
    icon: "error",
    badge: "bg-red-500/12 text-red-500 ring-red-500/20",
    button: "bg-red-500 text-white",
  },
  warning: {
    icon: "warning",
    badge: "bg-amber-500/15 text-amber-500 ring-amber-500/25",
    button: "bg-amber-500 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_-8px_rgba(245,158,11,0.7)]",
  },
  success: {
    icon: "success",
    badge: "bg-[#076653]/12 text-[#076653] dark:text-[#B9D36A] ring-[#076653]/20",
    button: "bg-gradient-to-r from-[#076653] to-[#9DB51E] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_-8px_rgba(7,102,83,0.7)]",
  },
  info: {
    icon: "info",
    badge: "bg-[#076653]/12 text-[#076653] dark:text-[#B9D36A] ring-[#076653]/20",
    button: "bg-gradient-to-r from-[#076653] to-[#9DB51E] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_-8px_rgba(7,102,83,0.7)]",
  },
};

export function AlertProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const confirm = useCallback(
    (o: DialogOptions) => new Promise<boolean>((resolve) => setDialog({ ...o, kind: "confirm", resolve })),
    [],
  );
  const alert = useCallback(
    (o: DialogOptions) => new Promise<void>((resolve) => setDialog({ ...o, kind: "alert", resolve: () => resolve() })),
    [],
  );
  const notify = useCallback((o: NotifyOptions) => {
    const id = ++nextId.current;
    setToasts((t) => [...t.slice(-2), { ...o, id }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), o.duration ?? 2800);
  }, []);

  const close = (value: boolean) => {
    if (!dialog) return;
    dialog.resolve(value);
    setDialog(null);
  };

  return (
    <AlertContext.Provider value={{ confirm, alert, notify }}>
      {children}
      <AnimatePresence>{dialog && <AlertDialogView key="dialog" dialog={dialog} onClose={close} />}</AnimatePresence>
      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
    </AlertContext.Provider>
  );
}

export function useAlert(): AlertApi {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error("useAlert harus dipakai di dalam <AlertProvider>");
  return ctx;
}

function AlertDialogView({ dialog, onClose }: { dialog: DialogState; onClose: (v: boolean) => void }) {
  const tone = dialog.tone ?? "info";
  const t = TONE[tone];
  const Icon = ICONS[dialog.icon ?? t.icon];
  const isConfirm = dialog.kind === "confirm";
  const safeRef = useRef<HTMLButtonElement>(null);

  // Fokus ke tombol aman (Batal) untuk aksi berbahaya; Esc = batal, Enter = tombol yang difokus
  useEffect(() => {
    safeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div className="fixed inset-0 z-[200] flex items-center justify-center p-6" initial={{ opacity: 1 }} exit={{ opacity: 1 }}>
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-black/25 dark:bg-black/50 backdrop-blur-[6px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.2 } }}
        transition={ios.ease}
        onClick={() => onClose(false)}
      />
      <motion.div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alert-title"
        aria-describedby={dialog.message ? "alert-message" : undefined}
        className="liquid-glass-thick relative w-full max-w-[320px] rounded-[30px] px-6 pt-7 pb-5 text-center text-foreground"
        initial={{ opacity: 0, scale: 1.12 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] } }}
        transition={ios.bouncy}
      >
        <motion.div
          className={`relative z-10 mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ring-1 ${t.badge}`}
          initial={{ scale: 0.4, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ ...ios.bouncy, delay: 0.05 }}
        >
          <Icon className="h-7 w-7" strokeWidth={2.2} />
        </motion.div>
        <h2 id="alert-title" className="relative z-10 text-[17px] font-bold leading-snug">
          {dialog.title}
        </h2>
        {dialog.message && (
          <p id="alert-message" className="relative z-10 mt-2 text-[13px] leading-relaxed text-muted-foreground">
            {dialog.message}
          </p>
        )}
        <div className={`relative z-10 mt-6 grid gap-2 ${isConfirm ? "grid-cols-2" : "grid-cols-1"}`}>
          {isConfirm && (
            <motion.button
              ref={safeRef}
              whileTap={{ scale: 0.95 }}
              transition={ios.snappy}
              onClick={() => onClose(false)}
              className="rounded-2xl bg-foreground/[0.07] py-3 text-sm font-semibold text-foreground outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-[#076653]/50"
            >
              {dialog.cancelText ?? "Batal"}
            </motion.button>
          )}
          <motion.button
            ref={isConfirm ? undefined : safeRef}
            whileTap={{ scale: 0.95 }}
            transition={ios.snappy}
            onClick={() => onClose(true)}
            className={`rounded-2xl py-3 text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#076653]/50 ${t.button}`}
          >
            {dialog.confirmText ?? (isConfirm ? "Lanjutkan" : "Oke")}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ToastStack({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[210] flex flex-col items-center gap-2 px-4"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const t = TONE[toast.tone ?? "success"];
          const Icon = ICONS[t.icon];
          return (
            <motion.button
              key={toast.id}
              layout
              type="button"
              onClick={() => onDismiss(toast.id)}
              initial={{ opacity: 0, y: -28, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.92 }}
              transition={ios.bouncy}
              className="liquid-glass-thick pointer-events-auto flex max-w-sm items-center gap-3 rounded-full py-2 pl-2 pr-5 text-left text-foreground"
            >
              <span className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ${t.badge}`}>
                <Icon className="h-[18px] w-[18px]" strokeWidth={2.3} />
              </span>
              <span className="relative z-10 min-w-0">
                <span className="block text-sm font-semibold leading-tight">{toast.title}</span>
                {toast.message && <span className="block text-xs text-muted-foreground mt-0.5">{toast.message}</span>}
              </span>
            </motion.button>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
