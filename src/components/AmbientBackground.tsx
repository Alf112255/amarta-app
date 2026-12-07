/**
 * Latar belakang ambient untuk semua halaman: beberapa gumpalan warna lembut
 * (hijau AMARTA, lime, terracotta) yang bergerak pelan. Inilah yang membuat
 * efek liquid glass terlihat, karena kaca butuh sesuatu di belakangnya.
 */
const AmbientBackground = () => (
  <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden pointer-events-none bg-background transition-colors duration-500">
    <div className="ambient-blob ambient-a w-[70vw] h-[70vw] max-w-[620px] max-h-[620px] -top-[12%] -left-[18%] bg-[#076653]/25 dark:bg-[#076653]/35" />
    <div className="ambient-blob ambient-b w-[60vw] h-[60vw] max-w-[540px] max-h-[540px] top-[28%] -right-[20%] bg-[#E3EF26]/30 dark:bg-[#9DB51E]/20" />
    <div className="ambient-blob ambient-c w-[55vw] h-[55vw] max-w-[500px] max-h-[500px] -bottom-[14%] left-[8%] bg-[#cc5833]/15 dark:bg-[#cc5833]/15" />
  </div>
);

export default AmbientBackground;
