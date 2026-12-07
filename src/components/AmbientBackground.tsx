/**
 * Latar belakang ambient untuk semua halaman: gradien warna lembut (hijau AMARTA, lime,
 * terracotta) yang membuat efek liquid glass terlihat. Sengaja diam (tanpa animasi & tanpa
 * filter) agar elemen kaca tidak perlu menghitung ulang blur setiap frame.
 */
const AmbientBackground = () => (
  <div aria-hidden className="ambient-bg fixed inset-0 -z-10 pointer-events-none transition-colors duration-500" />
);

export default AmbientBackground;
