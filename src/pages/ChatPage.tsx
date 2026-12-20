import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Loader2, Trash2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAlert } from "@/components/AlertPanel";
import { clearChat, fetchChat, fetchMoods, fetchVoiceHistory, saveChatMessage } from "@/lib/history";
import { dateKey, EMOTION_VALENCE, latestVoiceWithin, MOODS, type VoiceRecord } from "@/lib/insights";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import AppLayout from "@/components/AppLayout";
import { useNavigate } from "react-router-dom";
import { ios } from "@/lib/motion";
import { ChevronLeft } from "lucide-react";
import { morphStyle, withViewTransition } from "@/lib/viewTransition";

type Message = { role: "user" | "assistant"; content: string };

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/amarta-chat`;
const MAX_CONTEXT_MESSAGES = 20;

const DEFAULT_GREETING: Message = {
  role: "assistant",
  content:
    "Halo, aku AMARTA. Senang sekali kamu ada di sini hari ini. Kadang hidup membawa kita ke hari-hari yang tak terduga, ya? Mari kita belajar nrimo ing pandum bersama—menerima setiap rasa yang hadir hari ini dengan ikhlas. Ceritakan apa pun yang sedang membebani hatimu, aku di sini menemanimu.",
};

/** Sapaan yang menyesuaikan hasil analisis suara terakhir */
function voiceGreeting(v: VoiceRecord): string {
  const kesan = (v.mood_label ?? v.emotion_label ?? "").toLowerCase();
  const positive = v.emotion_label ? (EMOTION_VALENCE[v.emotion_label] ?? 0.5) >= 0.7 : false;
  if (!kesan) return "Aku lihat kamu baru saja merekam suaramu. Bagaimana perasaanmu sekarang?";
  return positive
    ? `Tadi suaramu terdengar ${kesan}. Senang mendengarnya! Ada cerita yang ingin kamu bagi hari ini?`
    : `Tadi suaramu terdengar ${kesan}. Mau cerita apa yang sedang kamu rasakan? Aku di sini mendengarkan, pelan-pelan saja.`;
}

/** Konteks tersembunyi untuk AMARTA: hasil analisis suara terakhir & mood hari ini */
function buildContext(v: VoiceRecord | null, todayMood: number | null): string | null {
  const parts: string[] = [];
  if (v) {
    const when = new Date(v.created_at).toLocaleString("id-ID", { weekday: "long", hour: "2-digit", minute: "2-digit" });
    parts.push(
      `Analisis suara terakhir pengguna (${when}): kesan "${v.mood_label ?? "-"}", emosi nada suara dominan "${v.emotion_label ?? "-"}".` +
        (v.summary ? ` Ringkasan: ${v.summary}` : ""),
    );
  }
  if (todayMood !== null) parts.push(`Mood yang dicatat pengguna hari ini: ${MOODS[todayMood].label}.`);
  if (!parts.length) return null;
  return `[Catatan untuk AMARTA, jangan dikutip mentah-mentah] ${parts.join(" ")} Gunakan ini untuk memahami kondisi pengguna dengan empati, tanpa menyebut angka atau istilah teknis.`;
}

const ChatPage = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  
  const [messages, setMessages] = useState<Message[]>([DEFAULT_GREETING]);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  const chatQ = useQuery({ queryKey: ["chat"], queryFn: () => fetchChat(100), staleTime: Infinity });
  const voicesQ = useQuery({ queryKey: ["voice-history"], queryFn: () => fetchVoiceHistory(70) });
  const moodsQ = useQuery({ queryKey: ["moods"], queryFn: () => fetchMoods(120) });
  const latestVoice = latestVoiceWithin(voicesQ.data?.data ?? [], 24);
  const todayMood = moodsQ.data?.data.find((m) => m.entry_date === dateKey(new Date()))?.mood ?? null;

  // Muat riwayat chat sekali, lalu tambahkan sapaan jika ada analisis suara baru sejak chat terakhir
  useEffect(() => {
    if (historyLoaded || !chatQ.data || voicesQ.isLoading) return;
    const history: Message[] = chatQ.data.data.map(({ role, content }) => ({ role, content }));
    const lastChatAt = chatQ.data.data.at(-1)?.created_at ?? "";
    const base = history.length ? history : [DEFAULT_GREETING];
    if (latestVoice && latestVoice.created_at > lastChatAt) {
      const greeting: Message = { role: "assistant", content: voiceGreeting(latestVoice) };
      setMessages([...base, greeting]);
      saveChatMessage("assistant", greeting.content);
    } else {
      setMessages(base);
    }
    setHistoryLoaded(true);
  }, [chatQ.data, voicesQ.isLoading, latestVoice, historyLoaded]);

  const { confirm: confirmDialog, alert: alertDialog, notify } = useAlert();
  const handleClear = async () => {
    const ok = await confirmDialog({
      title: "Hapus riwayat chat?",
      message: "Semua percakapanmu dengan AMARTA akan dihapus permanen dan tidak bisa dikembalikan.",
      tone: "danger",
      icon: "trash",
      confirmText: "Hapus",
    });
    if (!ok) return;
    try {
      await clearChat();
      setMessages([DEFAULT_GREETING]);
      notify({ title: "Riwayat chat dihapus", message: "Mulai lembaran baru bersama AMARTA." });
    } catch (e) {
      console.error("Gagal menghapus riwayat chat", e);
      alertDialog({
        title: "Gagal menghapus",
        message: "Riwayat chat belum bisa dihapus. Periksa koneksi internetmu lalu coba lagi.",
        tone: "danger",
        icon: "error",
        confirmText: "Mengerti",
      });
    }
  };

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fungsi scroll otomatis yang fokus pada kontainer pesan
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isLoading]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { role: "user", content: input.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);
    saveChatMessage("user", userMsg.content);

    // Kirim pesan terakhir + konteks tersembunyi (tidak tampil & tidak disimpan)
    const context = buildContext(latestVoice, todayMood);
    const payload: Message[] = [
      ...(context
        ? ([
            { role: "user", content: context },
            { role: "assistant", content: "Baik, aku akan mengingatnya dengan penuh empati." },
          ] as Message[])
        : []),
      ...newMessages.slice(-MAX_CONTEXT_MESSAGES),
    ];

    try {
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: payload,
          language,
        }),
      });

      if (!resp.ok) throw new Error("Gagal mengambil respon dari server");

      const data = await resp.json();
      let aiText = "";
      
      if (data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        aiText = data.candidates[0].content.parts[0].text;
      } else if (Array.isArray(data) && data[0]?.candidates?.[0]?.content?.parts?.[0]?.text) {
        aiText = data[0].candidates[0].content.parts[0].text;
      } else if (data.response) {
        aiText = data.response;
      } else if (data.message) {
        aiText = data.message;
      }

      if (aiText) {
        setMessages((prev) => [...prev, { role: "assistant", content: aiText }]);
        saveChatMessage("assistant", aiText);
      } else {
        throw new Error("Data tidak terduga");
      }

    } catch (err) {
      console.error("Chat error", err);
      setMessages((prev) => [
        ...prev, 
        { role: "assistant", content: "Maaf, AMARTA sedang mengalami sedikit gangguan membaca sinyal. Mari tarik napas sejenak dan coba sapa lagi." }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AppLayout>
      {/* Wrapper utama menggunakan fixed h-screen untuk mengunci dimensi layar */}
      <div className="fixed inset-0 lg:left-72 z-40 flex justify-center overflow-hidden">
        <div className="w-full max-w-2xl h-full flex flex-col relative">
          
          {/* --- FIXED iOS STYLE HEADER --- */}
          <header className="shrink-0 pt-12 lg:pt-6 pb-2 px-3 flex items-center z-30">
            <div className="liquid-glass w-full rounded-[28px] p-2 flex items-center" style={morphStyle("/chat")}>
            <motion.button
              whileTap={{ scale: 0.86 }}
              transition={ios.snappy}
              onClick={() => withViewTransition(() => navigate(-1))}
              aria-label="Kembali"
              className="liquid-glass rounded-full text-foreground w-10 h-10 shrink-0 flex items-center justify-center"
            >
              <ChevronLeft className="w-5 h-5 relative z-10" strokeWidth={2.5} />
            </motion.button>
            <div className="flex flex-col items-center flex-1 text-center">
              <h1 className="text-base font-bold text-foreground tracking-tight">Chat AMARTA</h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                <p className="text-[10px] text-green-600 dark:text-green-500 font-medium uppercase tracking-widest">
                  {t("chat.title")}
                </p>
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.86 }}
              transition={ios.snappy}
              onClick={handleClear}
              aria-label="Hapus riwayat chat"
              className="liquid-glass rounded-full text-muted-foreground w-10 h-10 shrink-0 flex items-center justify-center"
            >
              <Trash2 className="w-4 h-4 relative z-10" />
            </motion.button>
            </div>
          </header>

          {/* --- SCROLLABLE AREA PESAN --- */}
          <main 
            ref={scrollRef} 
            className="flex-1 overflow-y-auto px-4 py-6 space-y-5 scrollbar-hide"
          >
            <AnimatePresence initial={false}>
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 14, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={ios.bouncy}
                  style={{ transformOrigin: msg.role === "user" ? "right bottom" : "left bottom" }}
                  className={`flex items-end gap-2.5 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" && (
                    <div className="liquid-glass-tint w-7 h-7 rounded-full flex items-center justify-center shrink-0 mb-1">
                      <span className="relative z-10 text-[10px] font-bold text-white italic">A</span>
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[75%] px-5 py-3.5 text-[14px] leading-relaxed break-words whitespace-pre-wrap shadow-sm ${
                      msg.role === "user"
                        ? "bg-gradient-to-br from-[#076653] to-[#0f8a6f] text-white rounded-[22px] rounded-br-md shadow-[0_8px_20px_-10px_rgba(7,102,83,0.6),inset_0_1px_1px_rgba(255,255,255,0.25)]"
                        : "liquid-glass-card text-card-foreground rounded-[22px] rounded-bl-md"
                    }`}
                  >
                    {msg.role === "assistant" ? (
                      <div className="relative z-10 prose prose-sm max-w-none text-current dark:prose-invert font-sans">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="font-sans">{msg.content}</p>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            
            {isLoading && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="flex justify-start items-center gap-2 pl-9"
              >
                <div className="liquid-glass-card rounded-[20px] rounded-bl-md px-4 py-2.5 flex items-center gap-2.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#076653] dark:text-[#E3EF26] relative z-10" />
                  <span className="relative z-10 text-[11px] text-muted-foreground italic">AMARTA sedang mengetik...</span>
                </div>
              </motion.div>
            )}
            {/* Spacer bawah untuk memastikan pesan terakhir tidak tertutup input bar saat di-scroll */}
            <div className="h-10" />
          </main>

          {/* --- FIXED iOS STYLE INPUT BAR --- */}
          <footer className="shrink-0 px-3 pt-2 pb-[calc(110px+env(safe-area-inset-bottom))] lg:pb-6 z-30">
            <div className="liquid-glass rounded-[28px] p-1.5 flex gap-2 items-end max-w-2xl mx-auto">
              <div className="flex-1 relative z-10">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder={t("chat.placeholder")}
                  rows={1}
                  className="w-full bg-transparent rounded-[22px] px-4 py-3 text-[14px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none resize-none min-h-[46px] max-h-[120px] scrollbar-hide font-sans"
                />
              </div>
              <Button
                variant="default"
                size="icon"
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className="relative z-10 rounded-full w-11 h-11 flex-shrink-0 active:scale-90 transition-transform bg-gradient-to-br from-[#076653] to-[#0f8a6f] hover:shadow-lg disabled:opacity-40 border-none shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]"
              >
                <Send className="w-5 h-5 ml-0.5 text-white" />
              </Button>
            </div>
          </footer>

        </div>
      </div>
    </AppLayout>
  );
};

export default ChatPage;