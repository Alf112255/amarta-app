import { Info } from "lucide-react";

/** Ditampilkan jika tabel riwayat belum dibuat di Supabase (migrasi belum dijalankan). */
const HistoryNotice = ({ missingTables }: { missingTables: boolean }) =>
  missingTables ? (
    <div className="liquid-glass-card rounded-[24px] p-4 flex gap-3 mb-4">
      <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
      <p className="text-xs text-muted-foreground leading-relaxed">
        Penyimpanan riwayat belum diaktifkan, jadi data belum bisa disimpan. (Admin: jalankan file migrasi di
        <code className="mx-1">supabase/migrations</code>lewat SQL Editor Supabase.)
      </p>
    </div>
  ) : null;

export default HistoryNotice;
