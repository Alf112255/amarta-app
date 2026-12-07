import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Clock, FileText, ShieldCheck, CheckCircle2, AlertCircle, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import { ios } from "@/lib/motion";

const generateUpcomingDays = () => {
  const days = [];
  const dayNames = ["Ming", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    days.push({
      id: i,
      dayName: dayNames[d.getDay()],
      date: d.getDate(),
      fullDate: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    });
  }
  return days;
};

const AVAILABLE_TIMES = ["09:00", "10:30", "13:00", "14:30", "16:00", "19:00"];
const UPCOMING_DAYS = generateUpcomingDays();

const BookingPage = () => {
  const navigate = useNavigate();
  const [selectedDay, setSelectedDay] = useState<number | null>(0);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [complaint, setComplaint] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [isBookingCancelled, setIsBookingCancelled] = useState(false);
  const [showCancelConfirmation, setShowCancelConfirmation] = useState(false);

  const handleBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDay === null || !selectedTime || !complaint.trim()) return;
    
    setIsSuccess(true);
    
    const bookingData = {
      isBooked: true,
      dayName: UPCOMING_DAYS[selectedDay].dayName,
      date: UPCOMING_DAYS[selectedDay].date,
      time: selectedTime,
      complaint: complaint,
      queueNumber: "A-" + Math.floor(100 + Math.random() * 900) 
    };

    localStorage.setItem("booking_details", JSON.stringify(bookingData));
    localStorage.setItem("sarah_booked", "true");
    localStorage.setItem("sarah_confirmed", "false"); 
    
    window.dispatchEvent(new Event("booking_status_changed"));

    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("open-consultation", { 
        detail: { tab: "chat" }
      }));
      navigate(-1);
    }, 2000);
  };

  const handleCancelBooking = () => {
    setShowCancelConfirmation(false);
    setIsBookingCancelled(true);

    // Proses pembersihan data dilakukan di sini
    localStorage.removeItem("booking_details");
    localStorage.setItem("sarah_booked", "false");
    window.dispatchEvent(new Event("booking_status_changed"));

    // Navigasi otomatis keluar setelah animasi sukses muncul
    setTimeout(() => {
      setIsBookingCancelled(false);
      navigate(-1);
    }, 2000);
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto w-full flex flex-col pb-24 relative overflow-x-hidden">
        <div className="px-4">
          <PageHeader
            title="Jadwal Sesi"
            subtitle="dr. Sarah Chen · Psikolog Klinis"
            right={
              <motion.button
                whileTap={{ scale: 0.92 }}
                transition={ios.snappy}
                type="button"
                onClick={() => setShowCancelConfirmation(true)}
                className="px-4 py-2.5 bg-red-500/10 text-red-500 rounded-full text-xs font-semibold"
              >
                Batal
              </motion.button>
            }
          />
        </div>

        <form onSubmit={handleBooking} className="space-y-6 flex-1">
          <div className="space-y-3 px-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#076653]" />
              <h2 className="text-sm font-bold tracking-tight text-foreground">Pilih Tanggal</h2>
            </div>
            <div className="flex overflow-x-auto gap-2.5 py-1 -mx-4 px-4 scrollbar-hide snap-x relative">
              {UPCOMING_DAYS.map((day, idx) => {
                const isSelected = selectedDay === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedDay(idx)}
                    className="liquid-glass relative snap-start shrink-0 flex flex-col items-center justify-center w-16 h-20 rounded-[20px] active:scale-95 transition-transform"
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="active-date-bg"
                        className="absolute inset-0 z-[1] bg-gradient-to-br from-[#076653] to-[#9DB51E] rounded-[20px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_-8px_rgba(7,102,83,0.6)]"
                        transition={ios.bouncy}
                      />
                    )}
                    <span className={`relative z-10 text-[10px] font-bold uppercase mb-1 ${isSelected ? 'text-white/80' : 'opacity-80 text-foreground'}`}>
                      {day.dayName}
                    </span>
                    <span className={`relative z-10 text-xl font-bold ${isSelected ? 'text-white' : 'text-foreground'}`}>
                      {day.date}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 px-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#cc5833]" />
              <h2 className="text-sm font-bold tracking-tight text-foreground">Pilih Waktu Sesi</h2>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {AVAILABLE_TIMES.map((time, idx) => {
                const isSelected = selectedTime === time;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedTime(time)}
                    className="liquid-glass relative py-3 rounded-full text-xs font-semibold active:scale-95 transition-transform"
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="active-time-bg"
                        className="absolute inset-0 z-[1] bg-gradient-to-br from-[#cc5833] to-[#e8813a] rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_20px_-8px_rgba(204,88,51,0.6)]"
                        transition={ios.bouncy}
                      />
                    )}
                    <span className={`relative z-10 ${isSelected ? 'text-white' : 'text-foreground'}`}>
                      {time} WIB
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 px-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#076653]" />
              <h2 className="text-sm font-bold tracking-tight text-foreground">Keluhan Utama</h2>
            </div>
            <textarea
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              placeholder="Ceritakan sedikit apa yang sedang membebani pikiranmu..."
              rows={4}
              className="liquid-glass-card w-full rounded-[24px] p-5 text-sm focus:outline-none focus:ring-2 focus:ring-[#076653]/40 transition-shadow resize-none text-foreground placeholder:text-muted-foreground/60"
            />
          </div>

          <div className="px-4">
            <div className="liquid-glass-card flex items-start gap-3 p-4 rounded-[20px]">
              <ShieldCheck className="w-5 h-5 text-[#076653] shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Sesi ini 100% rahasia dan aman. Informasi hanya akan dibaca oleh tenaga ahli bersertifikat.
              </p>
            </div>
          </div>

          <div className="px-4 pt-4 mt-auto">
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="submit"
              disabled={selectedDay === null || !selectedTime || !complaint.trim() || isSuccess}
              className="liquid-glass-tint w-full py-4 rounded-full font-semibold text-[15px] text-white disabled:opacity-50 transition-opacity"
            >
              <span className="relative z-10">{isSuccess ? "Memproses..." : "Konfirmasi Sesi"}</span>
            </motion.button>
          </div>

        </form>

        <AnimatePresence>
          {isSuccess && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[10002] flex flex-col items-center justify-center bg-black/40 backdrop-blur-md px-6"
            >
              <motion.div
                initial={{ scale: 0.8, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ ...ios.bouncy, delay: 0.1 }}
                className="liquid-glass-thick p-8 rounded-[36px] flex flex-col items-center justify-center text-center w-full max-w-sm"
              >
                <div className="w-20 h-20 bg-gradient-to-br from-[#076653] to-[#E3EF26] rounded-full flex items-center justify-center mb-6 shadow-xl shadow-[#076653]/30">
                  <CheckCircle2 className="w-10 h-10 text-white" strokeWidth={2.5} />
                </div>
                <h3 className="text-xl font-bold tracking-tight mb-2 text-foreground">Booking Berhasil</h3>
                <p className="text-[11px] text-muted-foreground leading-relaxed mb-6 px-4">
                  Mengalihkan kamu ke asisten konsultasi untuk konfirmasi akhir. Harap tunggu...
                </p>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 1.8, ease: "easeInOut" }}
                  className="h-1 bg-gradient-to-r from-[#076653] to-[#E3EF26] rounded-full"
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showCancelConfirmation && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/40 backdrop-blur-md px-6"
            >
              <motion.div
                initial={{ scale: 0.85, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                transition={ios.bouncy}
                className="liquid-glass-thick p-7 rounded-[32px] flex flex-col items-center text-center w-full max-w-xs"
              >
                <AlertCircle className="w-10 h-10 text-red-500 mb-6" strokeWidth={1.5} />
                <h3 className="text-sm font-bold mb-2 text-foreground">Batalkan Pendaftaran?</h3>
                <p className="text-[10px] text-muted-foreground leading-relaxed mb-8 px-2">
                  Apakah kamu yakin ingin membatalkan sesi konsultasi ini? Data yang sudah diisi akan terhapus.
                </p>
                <div className="flex gap-3 w-full">
                  <button 
                    onClick={() => setShowCancelConfirmation(false)}
                    className="liquid-glass flex-1 py-3 text-foreground rounded-full text-xs font-semibold active:scale-95 transition-transform"
                  >
                    <span className="relative z-10">Tidak</span>
                  </button>
                  <button 
                    onClick={handleCancelBooking}
                    className="flex-1 py-3 bg-red-500 text-white rounded-full text-xs font-semibold shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] active:scale-95 transition-transform"
                  >
                    Ya, Batal
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isBookingCancelled && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/70 backdrop-blur-xl px-6"
            >
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="flex flex-col items-center text-center"
              >
                <motion.div 
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                  className="w-24 h-24 bg-red-500/10 border border-red-500/30 rounded-full flex items-center justify-center mb-6"
                >
                  <X className="w-12 h-12 text-red-500" strokeWidth={1.5} />
                </motion.div>
                <h2 className="text-xl font-bold tracking-tight text-white mb-1.5">Pembatalan Berhasil</h2>
                <p className="text-[11px] font-medium text-white/70 uppercase tracking-widest">Sesi konsultasi telah dihapus dari sistem.</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </AppLayout>
  );
};

export default BookingPage;