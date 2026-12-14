export type ElementCategory =
  | 'gedung_kelas'
  | 'kantor_guru'
  | 'lab_perpustakaan'
  | 'toilet_sanitasi'
  | 'mushola_uks'
  | 'pagar'
  | 'gerbang'
  | 'lapangan'
  | 'jalan_koridor'
  | 'taman'
  | 'label';

export type FacingDirection = 'Utara' | 'Selatan' | 'Timur' | 'Barat' | 'Hook' | '-';

export type RenovationStatus =
  | 'Belum Dimulai'
  | 'Dalam Pengerjaan'
  | 'Selesai'
  | 'Tidak Perlu';

export type BuildingCondition = 'Baik' | 'Rusak' | '-';

export type ColorMode = 'condition' | 'renovation' | 'category';

export interface SiteplanProject {
  id: string;
  ownerId: string;
  name: string;
  location: string;
  scaleMetersPerGrid: number;
  canvasWidthMeters: number;
  canvasHeightMeters: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SiteElement {
  id: string;
  projectId: string;
  ownerId: string;
  category: ElementCategory;
  code: string;
  label: string;
  block: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  landArea: number;
  buildingArea: number;
  unitType: string;
  facing: FacingDirection;
  status: RenovationStatus | string;
  buildingCondition: BuildingCondition;
  price: number; // Estimasi Anggaran / RAB (Rp)
  downPayment: number; // Realisasi Dana Terpakai (Rp)
  buyerName: string; // Penanggung Jawab / Pelaksana / Kontraktor
  buyerPhone: string; // Kontak Pelaksana
  notes: string;
  zIndex: number;
  updatedAt?: string;
}

export interface PaletteItemTemplate {
  id: string;
  category: ElementCategory;
  title: string;
  subtitle: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultUnitType: string;
  defaultPrice: number;
  defaultBuildingArea: number;
  defaultStatus: RenovationStatus;
  defaultCondition: BuildingCondition;
  defaultBlock: string;
  codePrefix: string;
}

export const FIELD_LIMITS = {
  projectNameMax: 120,
  projectLocationMax: 160,
  codeMax: 32,
  labelMax: 80,
  blockMax: 32,
  unitTypeMax: 40,
  buyerNameMax: 80,
  buyerPhoneMax: 32,
  notesMax: 300,
} as const;

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function isRenovationUnit(category: ElementCategory | string): boolean {
  return (
    category === 'gedung_kelas' ||
    category === 'kantor_guru' ||
    category === 'lab_perpustakaan' ||
    category === 'toilet_sanitasi' ||
    category === 'mushola_uks' ||
    category === 'pagar' ||
    category === 'gerbang' ||
    category === 'lapangan' ||
    category === 'kavling_standar' ||
    category === 'kavling_hook' ||
    category === 'kavling_komersial'
  );
}

export function getCategoryLabel(category: ElementCategory | string): string {
  switch (category) {
    case 'gedung_kelas':
      return 'Gedung Ruang Kelas';
    case 'kantor_guru':
      return 'Kantor & Ruang Guru';
    case 'lab_perpustakaan':
      return 'Perpustakaan / Lab';
    case 'toilet_sanitasi':
      return 'MCK / Sanitasi';
    case 'mushola_uks':
      return 'Mushola / UKS';
    case 'pagar':
      return 'Unit Pagar Sekolah';
    case 'gerbang':
      return 'Gerbang & Pos Satpam';
    case 'lapangan':
      return 'Lapangan Sekolah';
    case 'jalan_koridor':
      return 'Selasar / Jalan Akses';
    case 'taman':
      return 'Taman & Area Hijau';
    case 'label':
      return 'Label Zona';
    default:
      return 'Unit Bangunan';
  }
}

export function normalizeRenovationStatus(status: string): RenovationStatus {
  if (
    status === 'Belum Dimulai' ||
    status === 'Dalam Pengerjaan' ||
    status === 'Selesai' ||
    status === 'Tidak Perlu'
  ) {
    return status;
  }
  if (status === 'Booking') return 'Dalam Pengerjaan';
  if (status === 'Terjual') return 'Selesai';
  if (status === 'Fasum') return 'Tidak Perlu';
  return 'Belum Dimulai';
}

export const PALETTE_ITEMS: PaletteItemTemplate[] = [
  {
    id: 'tpl_gedung_kelas',
    category: 'gedung_kelas',
    title: 'Gedung Ruang Kelas',
    subtitle: '24 × 8 m · 3 Ruang Kelas',
    defaultWidth: 24,
    defaultHeight: 8,
    defaultUnitType: 'Rehab Atap & Plafon',
    defaultPrice: 185000000,
    defaultBuildingArea: 192,
    defaultStatus: 'Belum Dimulai',
    defaultCondition: 'Rusak',
    defaultBlock: 'Zona Belajar',
    codePrefix: 'GDG-',
  },
  {
    id: 'tpl_kantor_guru',
    category: 'kantor_guru',
    title: 'Kantor & Ruang Guru',
    subtitle: '14 × 9 m · 126 m²',
    defaultWidth: 14,
    defaultHeight: 9,
    defaultUnitType: 'Pengecatan & Lantai',
    defaultPrice: 110000000,
    defaultBuildingArea: 126,
    defaultStatus: 'Belum Dimulai',
    defaultCondition: 'Baik',
    defaultBlock: 'Zona Administrasi',
    codePrefix: 'KNT-',
  },
  {
    id: 'tpl_lab_perpus',
    category: 'lab_perpustakaan',
    title: 'Perpustakaan / Lab',
    subtitle: '14 × 10 m · 140 m²',
    defaultWidth: 14,
    defaultHeight: 10,
    defaultUnitType: 'Perbaikan Plafon & Instalasi',
    defaultPrice: 150000000,
    defaultBuildingArea: 140,
    defaultStatus: 'Belum Dimulai',
    defaultCondition: 'Rusak',
    defaultBlock: 'Zona Penunjang',
    codePrefix: 'LAB-',
  },
  {
    id: 'tpl_toilet',
    category: 'toilet_sanitasi',
    title: 'MCK / Toilet Siswa',
    subtitle: '8 × 5 m · 40 m²',
    defaultWidth: 8,
    defaultHeight: 5,
    defaultUnitType: 'Perbaikan Pipa & Keramik',
    defaultPrice: 65000000,
    defaultBuildingArea: 40,
    defaultStatus: 'Belum Dimulai',
    defaultCondition: 'Rusak',
    defaultBlock: 'Zona Sanitasi',
    codePrefix: 'MCK-',
  },
  {
    id: 'tpl_mushola_uks',
    category: 'mushola_uks',
    title: 'Mushola / UKS / Kantin',
    subtitle: '10 × 8 m · 80 m²',
    defaultWidth: 10,
    defaultHeight: 8,
    defaultUnitType: 'Perawatan Berkala',
    defaultPrice: 55000000,
    defaultBuildingArea: 80,
    defaultStatus: 'Tidak Perlu',
    defaultCondition: 'Baik',
    defaultBlock: 'Zona Penunjang',
    codePrefix: 'MSH-',
  },
  {
    id: 'tpl_pagar_horizontal',
    category: 'pagar',
    title: 'Pagar Sekolah (Mendatar)',
    subtitle: '24 × 1.5 m · Pagar Keliling',
    defaultWidth: 24,
    defaultHeight: 1.5,
    defaultUnitType: 'Pagar Besi Hollow & Bata',
    defaultPrice: 48000000,
    defaultBuildingArea: 24,
    defaultStatus: 'Belum Dimulai',
    defaultCondition: 'Rusak',
    defaultBlock: 'Batas Keliling',
    codePrefix: 'PGR-',
  },
  {
    id: 'tpl_pagar_vertikal',
    category: 'pagar',
    title: 'Pagar Sekolah (Menurun)',
    subtitle: '1.5 × 24 m · Pagar Samping',
    defaultWidth: 1.5,
    defaultHeight: 24,
    defaultUnitType: 'Pagar Tembok & Plester',
    defaultPrice: 45000000,
    defaultBuildingArea: 24,
    defaultStatus: 'Belum Dimulai',
    defaultCondition: 'Rusak',
    defaultBlock: 'Batas Keliling',
    codePrefix: 'PGR-',
  },
  {
    id: 'tpl_gerbang',
    category: 'gerbang',
    title: 'Gerbang & Pos Satpam',
    subtitle: '8 × 3 m · Akses Utama',
    defaultWidth: 8,
    defaultHeight: 3,
    defaultUnitType: 'Pintu Gerbang Besi & Pos',
    defaultPrice: 38000000,
    defaultBuildingArea: 12,
    defaultStatus: 'Tidak Perlu',
    defaultCondition: 'Baik',
    defaultBlock: 'Area Depan',
    codePrefix: 'GRB-',
  },
  {
    id: 'tpl_lapangan',
    category: 'lapangan',
    title: 'Lapangan Upacara / Basket',
    subtitle: '26 × 16 m · 416 m²',
    defaultWidth: 26,
    defaultHeight: 16,
    defaultUnitType: 'Pelapisan Aspal & Cat Garis',
    defaultPrice: 95000000,
    defaultBuildingArea: 416,
    defaultStatus: 'Belum Dimulai',
    defaultCondition: 'Rusak',
    defaultBlock: 'Area Tengah',
    codePrefix: 'LPG-',
  },
  {
    id: 'tpl_jalan_koridor',
    category: 'jalan_koridor',
    title: 'Selasar / Jalan Akses',
    subtitle: '28 × 3.5 m · Sirkulasi',
    defaultWidth: 28,
    defaultHeight: 3.5,
    defaultUnitType: 'Paving & Kanopi Selasar',
    defaultPrice: 0,
    defaultBuildingArea: 0,
    defaultStatus: 'Tidak Perlu',
    defaultCondition: 'Baik',
    defaultBlock: 'Sirkulasi',
    codePrefix: 'JLN-',
  },
  {
    id: 'tpl_taman',
    category: 'taman',
    title: 'Taman & Area Hijau',
    subtitle: '12 × 8 m · Penghijauan',
    defaultWidth: 12,
    defaultHeight: 8,
    defaultUnitType: 'Taman Sekolah',
    defaultPrice: 0,
    defaultBuildingArea: 0,
    defaultStatus: 'Tidak Perlu',
    defaultCondition: 'Baik',
    defaultBlock: 'Lingkungan',
    codePrefix: 'TMN-',
  },
  {
    id: 'tpl_label',
    category: 'label',
    title: 'Label Zona / Keterangan',
    subtitle: '10 × 4 m · Penanda',
    defaultWidth: 10,
    defaultHeight: 4,
    defaultUnitType: '-',
    defaultPrice: 0,
    defaultBuildingArea: 0,
    defaultStatus: 'Tidak Perlu',
    defaultCondition: '-',
    defaultBlock: '-',
    codePrefix: 'LBL-',
  },
];

export function formatRupiah(value: number): string {
  if (!Number.isFinite(value)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCompactRupiah(value: number): string {
  if (value >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (value >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(0)} Jt`;
  }
  return formatRupiah(value);
}

export function createStarterTemplate(
  projectId = 'demo_renovasi_smpn1',
  ownerId = 'local_guest'
): { project: SiteplanProject; elements: SiteElement[] } {
  const project: SiteplanProject = {
    id: projectId,
    ownerId,
    name: 'Masterplan Renovasi SMPN 1 Harapan',
    location: 'Kec. Mlati, Kab. Sleman',
    scaleMetersPerGrid: 1,
    canvasWidthMeters: 94,
    canvasHeightMeters: 64,
  };

  const makeEl = (
    id: string,
    partial: Omit<SiteElement, 'id' | 'projectId' | 'ownerId'>
  ): SiteElement => ({
    id,
    projectId,
    ownerId,
    ...partial,
  });

  const elements: SiteElement[] = [
    // Pagar Keliling Sekolah (4 sisi + gerbang)
    makeEl('el_pagar_utara', {
      category: 'pagar',
      code: 'PGR-U',
      label: 'Pagar Sisi Utara (82 m)',
      block: 'Batas Keliling',
      x: 6,
      y: 4,
      width: 82,
      height: 1.5,
      rotation: 0,
      landArea: 123,
      buildingArea: 82,
      unitType: 'Pagar Bata & Plester Ulang',
      facing: 'Utara',
      status: 'Selesai',
      buildingCondition: 'Baik',
      price: 68000000,
      downPayment: 68000000,
      buyerName: 'CV Karya Mandiri',
      buyerPhone: '0812-2700-4410',
      notes: 'Pengecatan dan plester sisi utara sudah tuntas',
      zIndex: 6,
    }),
    makeEl('el_pagar_barat', {
      category: 'pagar',
      code: 'PGR-B',
      label: 'Pagar Sisi Barat (54 m)',
      block: 'Batas Keliling',
      x: 6,
      y: 5.5,
      width: 1.5,
      height: 54,
      rotation: 0,
      landArea: 81,
      buildingArea: 54,
      unitType: 'Perbaikan Pondasi Miring',
      facing: 'Barat',
      status: 'Belum Dimulai',
      buildingCondition: 'Rusak',
      price: 82000000,
      downPayment: 0,
      buyerName: 'Belum ditunjuk',
      buyerPhone: '',
      notes: 'Dinding retak sepanjang 18m akibat akar pohon',
      zIndex: 6,
    }),
    makeEl('el_pagar_timur', {
      category: 'pagar',
      code: 'PGR-T',
      label: 'Pagar Sisi Timur (54 m)',
      block: 'Batas Keliling',
      x: 86.5,
      y: 5.5,
      width: 1.5,
      height: 54,
      rotation: 0,
      landArea: 81,
      buildingArea: 54,
      unitType: 'Pagar Keliling Eksisting',
      facing: 'Timur',
      status: 'Tidak Perlu',
      buildingCondition: 'Baik',
      price: 0,
      downPayment: 0,
      buyerName: '-',
      buyerPhone: '',
      notes: 'Kondisi kokoh, hanya butuh pembersihan lumut rutin',
      zIndex: 6,
    }),
    makeEl('el_pagar_depan_kiri', {
      category: 'pagar',
      code: 'PGR-D1',
      label: 'Pagar Depan Barat (36 m)',
      block: 'Area Depan',
      x: 6,
      y: 58,
      width: 36,
      height: 1.5,
      rotation: 0,
      landArea: 54,
      buildingArea: 36,
      unitType: 'Ganti Besi Hollow & Pilar',
      facing: 'Selatan',
      status: 'Dalam Pengerjaan',
      buildingCondition: 'Rusak',
      price: 54000000,
      downPayment: 27000000,
      buyerName: 'CV Bengkel Jaya',
      buyerPhone: '0813-9100-5581',
      notes: 'Pagar besi berkarat, progres pemasangan teralis baru 50%',
      zIndex: 6,
    }),
    makeEl('el_pagar_depan_kanan', {
      category: 'pagar',
      code: 'PGR-D2',
      label: 'Pagar Depan Timur (36 m)',
      block: 'Area Depan',
      x: 52,
      y: 58,
      width: 36,
      height: 1.5,
      rotation: 0,
      landArea: 54,
      buildingArea: 36,
      unitType: 'Ganti Besi Hollow & Pilar',
      facing: 'Selatan',
      status: 'Dalam Pengerjaan',
      buildingCondition: 'Rusak',
      price: 54000000,
      downPayment: 27000000,
      buyerName: 'CV Bengkel Jaya',
      buyerPhone: '0813-9100-5581',
      notes: 'Pengecoran sloof dan pemasangan pilar batu alam',
      zIndex: 6,
    }),
    makeEl('el_gerbang_utama', {
      category: 'gerbang',
      code: 'GRB-01',
      label: 'Gerbang Utama & Pos',
      block: 'Area Depan',
      x: 42,
      y: 56.5,
      width: 10,
      height: 3.5,
      rotation: 0,
      landArea: 35,
      buildingArea: 16,
      unitType: 'Gerbang Dorong & Pos Jaga',
      facing: 'Selatan',
      status: 'Selesai',
      buildingCondition: 'Baik',
      price: 42000000,
      downPayment: 42000000,
      buyerName: 'CV Bengkel Jaya',
      buyerPhone: '0813-9100-5581',
      notes: 'Sudah dilengkapi kanopi pos satpam dan rel geser baru',
      zIndex: 7,
    }),

    // Selasar / Jalan Akses Dalam Sekolah
    makeEl('el_selasar_utama', {
      category: 'jalan_koridor',
      code: 'JLN-01',
      label: 'Jalan Masuk & Parkir Depan',
      block: 'Sirkulasi',
      x: 10,
      y: 50,
      width: 74,
      height: 5,
      rotation: 0,
      landArea: 370,
      buildingArea: 0,
      unitType: 'Paving Blok K300',
      facing: '-',
      status: 'Tidak Perlu',
      buildingCondition: 'Baik',
      price: 0,
      downPayment: 0,
      buyerName: '-',
      buyerPhone: '',
      notes: 'Akses kendaraan guru dan tamu',
      zIndex: 1,
    }),
    makeEl('el_selasar_utara', {
      category: 'jalan_koridor',
      code: 'JLN-02',
      label: 'Selasar Koridor Kelas',
      block: 'Sirkulasi',
      x: 10,
      y: 17,
      width: 74,
      height: 3,
      rotation: 0,
      landArea: 222,
      buildingArea: 0,
      unitType: 'Keramik Anti Slip',
      facing: '-',
      status: 'Tidak Perlu',
      buildingCondition: 'Baik',
      price: 0,
      downPayment: 0,
      buyerName: '-',
      buyerPhone: '',
      notes: 'Menghubungkan gedung kelas, lab, dan perpustakaan',
      zIndex: 1,
    }),

    // Gedung Ruang Kelas VII (Sayap Utara Barat)
    makeEl('el_gdg_a', {
      category: 'gedung_kelas',
      code: 'GDG-A',
      label: 'Gedung Kelas VII (3 Ruang)',
      block: 'Zona Belajar',
      x: 10,
      y: 8,
      width: 26,
      height: 8.5,
      rotation: 0,
      landArea: 221,
      buildingArea: 221,
      unitType: 'Rehab Atap Baja Ringan & Plafon',
      facing: 'Selatan',
      status: 'Belum Dimulai',
      buildingCondition: 'Rusak',
      price: 245000000,
      downPayment: 0,
      buyerName: 'Tim Sarpras Sekolah',
      buyerPhone: '0812-8801-1200',
      notes: 'Rangka kayu atap lapuk, plafon gypsum bocor di 2 ruang',
      zIndex: 4,
    }),
    // Gedung Ruang Kelas VIII (Sayap Utara Tengah)
    makeEl('el_gdg_b', {
      category: 'gedung_kelas',
      code: 'GDG-B',
      label: 'Gedung Kelas VIII (3 Ruang)',
      block: 'Zona Belajar',
      x: 38,
      y: 8,
      width: 26,
      height: 8.5,
      rotation: 0,
      landArea: 221,
      buildingArea: 221,
      unitType: 'Ganti Kusen Aluminium & Keramik',
      facing: 'Selatan',
      status: 'Dalam Pengerjaan',
      buildingCondition: 'Rusak',
      price: 195000000,
      downPayment: 117000000,
      buyerName: 'PT Bangun Edukasi',
      buyerPhone: '0815-7721-9034',
      notes: 'Progres bongkar lantai dan pemasangan kusen mencapai 60%',
      zIndex: 4,
    }),
    // MCK / Toilet Siswa (Pojok Timur Laut)
    makeEl('el_mck_1', {
      category: 'toilet_sanitasi',
      code: 'MCK-01',
      label: 'Toilet & Sanitasi Siswa',
      block: 'Zona Sanitasi',
      x: 68,
      y: 8,
      width: 14,
      height: 7,
      rotation: 0,
      landArea: 98,
      buildingArea: 98,
      unitType: 'Perbaikan Pipa, Kloset & Tandon',
      facing: 'Selatan',
      status: 'Dalam Pengerjaan',
      buildingCondition: 'Rusak',
      price: 78000000,
      downPayment: 39000000,
      buyerName: 'CV Tirta Abadi',
      buyerPhone: '0819-4432-7761',
      notes: 'Instalasi saluran air bersih dan keramik dinding baru',
      zIndex: 4,
    }),
    // Gedung Ruang Kelas IX (Sayap Barat)
    makeEl('el_gdg_c', {
      category: 'gedung_kelas',
      code: 'GDG-C',
      label: 'Gedung Kelas IX (3 Ruang)',
      block: 'Zona Belajar',
      x: 10,
      y: 22,
      width: 10,
      height: 25,
      rotation: 0,
      landArea: 250,
      buildingArea: 250,
      unitType: 'Pengecatan & Instalasi Listrik',
      facing: 'Timur',
      status: 'Selesai',
      buildingCondition: 'Baik',
      price: 88000000,
      downPayment: 88000000,
      buyerName: 'CV Karya Mandiri',
      buyerPhone: '0812-2700-4410',
      notes: 'Serah terima pekerjaan selesai 100%, siap pakai',
      zIndex: 4,
    }),
    // Perpustakaan & Lab IPA (Sayap Timur)
    makeEl('el_lab_1', {
      category: 'lab_perpustakaan',
      code: 'LAB-01',
      label: 'Lab IPA & Perpustakaan',
      block: 'Zona Penunjang',
      x: 68,
      y: 22,
      width: 14,
      height: 15,
      rotation: 0,
      landArea: 210,
      buildingArea: 210,
      unitType: 'Rehab Meja Praktikum & Plafon',
      facing: 'Barat',
      status: 'Belum Dimulai',
      buildingCondition: 'Rusak',
      price: 165000000,
      downPayment: 0,
      buyerName: 'Tim Sarpras Sekolah',
      buyerPhone: '0812-8801-1200',
      notes: 'Menunggu pencairan DAK Fisik tahap II',
      zIndex: 4,
    }),
    // Kantor Guru & Kepala Sekolah (Sayap Tenggara)
    makeEl('el_kantor_1', {
      category: 'kantor_guru',
      code: 'KNT-01',
      label: 'Kantor Guru & TU',
      block: 'Zona Administrasi',
      x: 68,
      y: 39,
      width: 14,
      height: 9.5,
      rotation: 0,
      landArea: 133,
      buildingArea: 133,
      unitType: 'Perbaikan Partisi & AC',
      facing: 'Barat',
      status: 'Selesai',
      buildingCondition: 'Baik',
      price: 92000000,
      downPayment: 92000000,
      buyerName: 'CV Karya Mandiri',
      buyerPhone: '0812-2700-4410',
      notes: 'Renovasi ruang rapat dan ruang kepala sekolah rampung',
      zIndex: 4,
    }),
    // Mushola & UKS (Bawah Kiri)
    makeEl('el_mushola_1', {
      category: 'mushola_uks',
      code: 'MSH-01',
      label: 'Mushola & Ruang UKS',
      block: 'Zona Penunjang',
      x: 24,
      y: 41,
      width: 14,
      height: 7.5,
      rotation: 0,
      landArea: 105,
      buildingArea: 105,
      unitType: 'Perawatan Ringan',
      facing: 'Utara',
      status: 'Tidak Perlu',
      buildingCondition: 'Baik',
      price: 0,
      downPayment: 0,
      buyerName: '-',
      buyerPhone: '',
      notes: 'Kondisi bangunan terawat dengan baik',
      zIndex: 4,
    }),
    // Lapangan Upacara & Basket (Tengah)
    makeEl('el_lapangan_1', {
      category: 'lapangan',
      code: 'LPG-01',
      label: 'Lapangan Upacara & Basket',
      block: 'Area Tengah',
      x: 24,
      y: 22,
      width: 40,
      height: 17,
      rotation: 0,
      landArea: 680,
      buildingArea: 680,
      unitType: 'Tambal Aspal & Cat Marka Lapangan',
      facing: '-',
      status: 'Belum Dimulai',
      buildingCondition: 'Rusak',
      price: 96000000,
      downPayment: 0,
      buyerName: 'Belum ditunjuk',
      buyerPhone: '',
      notes: 'Permukaan lapangan terkelupas dan tergenang saat hujan',
      zIndex: 2,
    }),
    // Taman & Area Hijau
    makeEl('el_taman_1', {
      category: 'taman',
      code: 'TMN-01',
      label: 'Taman Literasi Sekolah',
      block: 'Lingkungan',
      x: 40,
      y: 41,
      width: 24,
      height: 7.5,
      rotation: 0,
      landArea: 180,
      buildingArea: 0,
      unitType: 'Gazebo & Penghijauan',
      facing: '-',
      status: 'Tidak Perlu',
      buildingCondition: 'Baik',
      price: 0,
      downPayment: 0,
      buyerName: '-',
      buyerPhone: '',
      notes: 'Area baca siswa di bawah pohon rindang',
      zIndex: 2,
    }),
  ];

  return { project, elements };
}
