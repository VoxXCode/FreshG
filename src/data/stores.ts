export interface StoreLocation {
  id: string;
  nama: string;
  alamat: string;
  lat: number;
  lng: number;
  jamBuka: string;
  telepon: string;
  hasBarcode: boolean;
}

export interface MalangKecamatanOption {
  id: string;
  nama: string;
  keterangan: string;
  lat: number;
  lng: number;
}

export const MALANG_BOUNDS = {
  minLat: -8.15,
  maxLat: -7.85,
  minLng: 112.50,
  maxLng: 112.80,
} as const;

export function isWithinMalangBounds(lat: number, lng: number): boolean {
  return (
    lat >= MALANG_BOUNDS.minLat &&
    lat <= MALANG_BOUNDS.maxLat &&
    lng >= MALANG_BOUNDS.minLng &&
    lng <= MALANG_BOUNDS.maxLng
  );
}

/**
 * Daftar kecamatan di Kota Malang (koordinat pusat wilayah dari Nominatim OSM)
 * digunakan untuk opsi "Pilih Lokasi Manual" saat izin lokasi ditolak atau GPS gagal.
 */
export const MALANG_KECAMATAN_OPTIONS: MalangKecamatanOption[] = [
  {
    id: 'kec-blimbing',
    nama: 'Blimbing',
    keterangan: 'Kota Malang Bagian Utara & Timur',
    lat: -7.9399415,
    lng: 112.6448626,
  },
  {
    id: 'kec-lowokwaru',
    nama: 'Lowokwaru',
    keterangan: 'Area Dinoyo, Tlogomas, Soekarno-Hatta',
    lat: -7.9563131,
    lng: 112.6324137,
  },
  {
    id: 'kec-klojen',
    nama: 'Klojen',
    keterangan: 'Pusat Kota Malang, Veteran, Ijen',
    lat: -7.9771308,
    lng: 112.6340265,
  },
  {
    id: 'kec-sukun',
    nama: 'Sukun',
    keterangan: 'Kota Malang Bagian Selatan & Barat',
    lat: -7.993407,
    lng: 112.6198562,
  },
  {
    id: 'kec-kedungkandang',
    nama: 'Kedungkandang',
    keterangan: 'Area Sawojajar & Malang Timur',
    lat: -7.9987115,
    lng: 112.6583394,
  },
];

/**
 * Data toko mitra Scan Barcode khusus wilayah Malang.
 * Catatan: "Super Indo Dinoyo" tidak dicantumkan karena setelah verifikasi resmi di
 * situs Super Indo (superindo.co.id), Nominatim OSM, dan Photon API, cabang tersebut
 * tidak tersedia (cabang Super Indo terdekat dari Dinoyo adalah Super Indo Tlogomas).
 */
export const MALANG_STORES: StoreLocation[] = [
  {
    id: 'superindo-blimbing',
    nama: 'Superindo Blimbing',
    alamat: 'Jl. Ahmad Yani No.2, Blimbing, Kec. Blimbing, Kota Malang',
    lat: -7.94446,
    lng: 112.64123,
    jamBuka: '07.00-22.00',
    telepon: '0800-140-3210',
    hasBarcode: true,
  },
  {
    id: 'superindo-sutami',
    nama: 'Super Indo Bendungan Sutami',
    alamat: 'Jl. Bendungan Sutami No.4, Sumbersari, Kec. Lowokwaru, Kota Malang',
    lat: -7.96340,
    lng: 112.61386,
    jamBuka: '07.00-22.00',
    telepon: '(0341) 5086465',
    hasBarcode: true,
  },
  {
    id: 'superindo-sukun',
    nama: 'Super Indo Sukun',
    alamat: 'Jl. Kebonsari No.45, Kebonsari, Kec. Sukun, Kota Malang',
    lat: -8.01414,
    lng: 112.62062,
    jamBuka: '07.00-22.00',
    telepon: '(0341) 801081',
    hasBarcode: true,
  },
  {
    id: 'superindo-tlogomas',
    nama: 'Super Indo Tlogomas',
    alamat: 'Jl. Raya Tlogomas No.5A, Tlogomas, Kec. Lowokwaru, Kota Malang',
    lat: -7.93459,
    lng: 112.60470,
    jamBuka: '07.00-22.00',
    telepon: '(0341) 5083738',
    hasBarcode: true,
  },
  {
    id: 'superindo-sawojajar',
    nama: 'Super Indo Sawojajar',
    alamat: 'Jl. Raya Sawojajar, Sawojajar, Kec. Kedungkandang, Kota Malang',
    lat: -7.97949,
    lng: 112.65446,
    jamBuka: '07.00-22.00',
    telepon: '(0341) 3024333',
    hasBarcode: true,
  },
  {
    id: 'hypermart-matos',
    nama: 'Hypermart Malang Town Square',
    alamat: 'Jl. Veteran No.2, Penanggungan, Kec. Klojen, Kota Malang',
    lat: -7.95712,
    lng: 112.61865,
    jamBuka: '10.00-22.00',
    telepon: '1500216',
    hasBarcode: true,
  },
  {
    id: 'transmart-mx',
    nama: 'Transmart MX Malang',
    alamat: 'Jl. Veteran No.8, Penanggungan, Kec. Klojen, Kota Malang',
    lat: -7.95681,
    lng: 112.61786,
    jamBuka: '09.00-22.00',
    telepon: '+62 821-1017-1359',
    hasBarcode: true,
  },
];

export function calculateHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export function formatDistanceLabel(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

function parseClockToMinutes(clock: string): number | null {
  const cleaned = clock.trim().replace(':', '.');
  const parts = cleaned.split('.');
  if (parts.length !== 2) return null;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
}

export function isStoreOpenAt(jamBuka: string, date: Date = new Date()): boolean {
  const segments = jamBuka.split('-');
  if (segments.length !== 2) return false;
  const openMins = parseClockToMinutes(segments[0]);
  const closeMins = parseClockToMinutes(segments[1]);
  if (openMins === null || closeMins === null) return false;

  const nowMins = date.getHours() * 60 + date.getMinutes();
  if (closeMins >= openMins) {
    return nowMins >= openMins && nowMins < closeMins;
  }
  return nowMins >= openMins || nowMins < closeMins;
}
