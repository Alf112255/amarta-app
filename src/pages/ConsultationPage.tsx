import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Star, CalendarCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import PageHeader from "@/components/PageHeader";
import { ios } from "@/lib/motion";
import { useLanguage } from "@/contexts/LanguageContext";

const ConsultationPage = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [experts, setExperts] = useState([
    {
      id: 1,
      name: "Dr. Sarah Chen",
      role: "CLINICAL PSYCHOLOGIST",
      rating: "4.9",
      image: "https://i.pravatar.cc/150?u=sarah",
      available: true,
      isBooked: localStorage.getItem("sarah_booked") === "true",
    },
    {
      id: 2,
      name: "Dr. Budi Santoso",
      role: "PSYCHIATRIST",
      rating: "4.8",
      image: "https://i.pravatar.cc/150?u=budi",
      available: true,
      isBooked: false,
    },
    {
      id: 3,
      name: "Ayu Pertiwi, M.Psi",
      role: "COUNSELING PSYCHOLOGIST",
      rating: "4.7",
      image: "https://i.pravatar.cc/150?u=ayu",
      available: false,
      isBooked: false,
    },
  ]);

  useEffect(() => {
    const perbaruiStatusBooking = () => {
      const statusSarah = localStorage.getItem("sarah_booked") === "true";
      setExperts((dataLama) =>
        dataLama.map((dokter) =>
          dokter.id === 1 ? { ...dokter, isBooked: statusSarah } : dokter
        )
      );
    };

    window.addEventListener("booking_status_changed", perbaruiStatusBooking);
    window.addEventListener("focus", perbaruiStatusBooking);

    return () => {
      window.removeEventListener("booking_status_changed", perbaruiStatusBooking);
      window.removeEventListener("focus", perbaruiStatusBooking);
    };
  }, []);

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto w-full flex flex-col px-4 pb-16">
        <PageHeader title="Konsultasi" subtitle="Tenaga ahli yang siap mendampingimu" />

        <div className="space-y-3">
          {experts.map((expert, index) => (
            <motion.div
              key={expert.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...ios.smooth, delay: index * 0.07 }}
              className={`liquid-glass-card p-4 rounded-[28px] flex items-center justify-between ${
                expert.isBooked ? "ring-1 ring-[#076653]/30 dark:ring-[#E3EF26]/25" : ""
              }`}
            >
              
              <div className="flex items-center gap-4 min-w-0 pr-2">
                <div className="relative shrink-0">
                  <img
                    src={expert.image}
                    alt={expert.name}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-[20px] object-cover shadow-inner border border-white/20"
                  />
                  <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-gray-900 ${
                    expert.isBooked ? 'bg-[#076653]' : (expert.available ? 'bg-green-500' : 'bg-gray-400')
                  }`} />
                </div>
                
                <div className="flex flex-col min-w-0">
                  <h3 className="font-semibold text-[15px] sm:text-base truncate text-foreground tracking-tight">
                    {expert.name}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-muted-foreground font-semibold uppercase tracking-wider truncate mt-0.5">
                    {expert.role}
                  </p>
                  <div className="flex items-center gap-1 mt-1.5">
                    <Star className="w-3.5 h-3.5 text-orange-400 fill-orange-400" />
                    <span className="text-xs font-bold text-foreground/80">{expert.rating}</span>
                  </div>
                </div>
              </div>

              {expert.isBooked ? (
                <button
                  disabled
                  className="shrink-0 px-4 py-2.5 rounded-full text-[11px] font-semibold font-sans bg-[#076653]/10 text-[#076653] dark:bg-white/10 dark:text-white/70 cursor-default"
                >
                  Telah Dibooking
                </button>
              ) : (
                <button
                  disabled={!expert.available}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate('/booking'); 
                  }} 
                  className={`shrink-0 px-4 py-2.5 rounded-full text-[11px] font-semibold transition-transform active:scale-95 font-sans ${
                    expert.available
                      ? "liquid-glass-tint text-white"
                      : "bg-foreground/10 text-muted-foreground cursor-not-allowed"
                  }`}
                >
                  <span className="relative z-10">{expert.available ? "Booking Sesi" : "Penuh"}</span>
                </button>
              )}

            </motion.div>
          ))}
        </div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-6"
        >
          <div className="liquid-glass-card p-5 rounded-[28px] flex gap-4 items-start">
            <div className="liquid-glass p-3 rounded-2xl shrink-0">
              <CalendarCheck className="w-5 h-5 text-[#076653] dark:text-[#E3EF26] relative z-10" />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground font-sans mt-0.5">
              Sesi konsultasi AMARTA dirancang untuk privasi penuh. Semua data percakapan dienkripsi ujung-ke-ujung dan ditangani langsung oleh tenaga ahli bersertifikat.
            </p>
          </div>
        </motion.div>

      </div>
    </AppLayout>
  );
};

export default ConsultationPage;