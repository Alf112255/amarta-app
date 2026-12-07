import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ios } from "@/lib/motion";

type Props = {
  title: string;
  subtitle?: string;
  /** Tampilkan tombol kembali (default: true) */
  back?: boolean;
  /** Elemen tambahan di sisi kanan, mis. tombol aksi */
  right?: ReactNode;
};

/** Header halaman yang seragam: tombol kembali berbahan kaca + judul + subjudul */
const PageHeader = ({ title, subtitle, back = true, right }: Props) => {
  const navigate = useNavigate();
  return (
    <header className="flex items-center gap-3 mb-6">
      {back && (
        <motion.button
          whileTap={{ scale: 0.86 }}
          transition={ios.snappy}
          onClick={() => navigate(-1)}
          aria-label="Kembali"
          className="liquid-glass w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-foreground"
        >
          <ChevronLeft className="w-5 h-5 relative z-10" strokeWidth={2.5} />
        </motion.button>
      )}
      <div className="flex-1 min-w-0">
        <h1 className="text-[22px] sm:text-3xl font-bold tracking-tight text-foreground leading-tight truncate">{title}</h1>
        {subtitle && <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 truncate">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
};

export default PageHeader;
