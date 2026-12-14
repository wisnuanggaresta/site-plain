import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Download,
  ExternalLink,
  Grid2x2Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BuildingCondition,
  formatCompactRupiah,
  formatRupiah,
  getCategoryLabel,
  isRenovationUnit,
  normalizeRenovationStatus,
  RenovationStatus,
  SiteElement,
  SiteplanProject,
} from '../types/siteplan';

interface KavlingTableViewProps {
  project: SiteplanProject;
  elements: SiteElement[];
  onUpdateElement: (id: string, updates: Partial<SiteElement>) => void;
  onDeleteElement: (id: string) => void;
  onInspectOnCanvas: (id: string) => void;
  onOpenBatchModal: () => void;
}

type SortKey = 'code' | 'block' | 'landArea' | 'price' | 'status';

export function KavlingTableView({
  project,
  elements,
  onUpdateElement,
  onDeleteElement,
  onInspectOnCanvas,
  onOpenBatchModal,
}: KavlingTableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [conditionFilter, setConditionFilter] = useState<'Semua' | 'Baik' | 'Rusak'>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | RenovationStatus>('Semua');
  const [blockFilter, setBlockFilter] = useState<string>('Semua');
  const [sortKey, setSortKey] = useState<SortKey>('code');
  const [sortAsc, setSortAsc] = useState(true);

  const units = useMemo(
    () => elements.filter((el) => isRenovationUnit(el.category)),
    [elements]
  );

  const zones = useMemo(() => {
    const set = new Set<string>();
    units.forEach((u) => {
      if (u.block && u.block !== '-') set.add(u.block);
    });
    return Array.from(set).sort();
  }, [units]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units
      .filter((u) => {
        const cond = u.buildingCondition === 'Rusak' ? 'Rusak' : 'Baik';
        const renStatus = normalizeRenovationStatus(String(u.status));
        if (conditionFilter !== 'Semua' && cond !== conditionFilter) return false;
        if (statusFilter !== 'Semua' && renStatus !== statusFilter) return false;
        if (blockFilter !== 'Semua' && u.block !== blockFilter) return false;
        if (!q) return true;
        return (
          u.code.toLowerCase().includes(q) ||
          u.label.toLowerCase().includes(q) ||
          u.block.toLowerCase().includes(q) ||
          u.unitType.toLowerCase().includes(q) ||
          u.buyerName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'landArea' || sortKey === 'price') {
          cmp = a[sortKey] - b[sortKey];
        } else {
          cmp = String(a[sortKey]).localeCompare(String(b[sortKey]), 'id');
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [units, searchQuery, conditionFilter, statusFilter, blockFilter, sortKey, sortAsc]);

  const stats = useMemo(() => {
    const total = units.length;
    const goodCount = units.filter((u) => u.buildingCondition === 'Baik').length;
    const damagedCount = units.filter((u) => u.buildingCondition === 'Rusak').length;
    const notStartedCount = units.filter(
      (u) => normalizeRenovationStatus(String(u.status)) === 'Belum Dimulai'
    ).length;
    const inProgressCount = units.filter(
      (u) => normalizeRenovationStatus(String(u.status)) === 'Dalam Pengerjaan'
    ).length;
    const doneCount = units.filter(
      (u) => normalizeRenovationStatus(String(u.status)) === 'Selesai'
    ).length;
    const totalFenceMeters = Math.round(
      units
        .filter((u) => u.category === 'pagar')
        .reduce((s, f) => s + Math.max(f.width, f.height), 0) * 10
    ) / 10;
    const totalBuildingArea = units
      .filter((u) => u.category !== 'pagar')
      .reduce((s, u) => s + u.landArea, 0);
    const totalBudget = units.reduce((s, u) => s + u.price, 0);
    const totalRealized = units.reduce((s, u) => s + u.downPayment, 0);
    return {
      total,
      goodCount,
      damagedCount,
      notStartedCount,
      inProgressCount,
      doneCount,
      totalFenceMeters,
      totalBuildingArea,
      totalBudget,
      totalRealized,
    };
  }, [units]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Kode',
      'Nama Unit',
      'Kategori',
      'Zona',
      'Lingkup Pekerjaan',
      'Lebar (m)',
      'Panjang (m)',
      'Luas Tapak (m2)',
      'Kondisi Bangunan',
      'Status Renovasi',
      'Anggaran RAB (Rp)',
      'Realisasi Dana (Rp)',
      'Pelaksana / Kontraktor',
      'Telepon',
      'Catatan',
    ];
    const rows = filtered.map((u) => [
      u.code,
      u.label,
      getCategoryLabel(u.category),
      u.block,
      u.unitType,
      u.width,
      u.height,
      u.landArea,
      u.buildingCondition || 'Baik',
      normalizeRenovationStatus(String(u.status)),
      u.price,
      u.downPayment,
      u.buyerName,
      u.buyerPhone,
      u.notes.replace(/[\r\n]+/g, ' '),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}-rencana-renovasi.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 font-display">
              Data Bangunan, Pagar & Progres Renovasi
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {project.name}
              {project.location ? ` · ${project.location}` : ''}
              {' · '}
              <span className="font-mono tabular-nums">{stats.totalBuildingArea} m²</span> bangunan &{' '}
              <span className="font-mono tabular-nums">{stats.totalFenceMeters} m</span> pagar
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenBatchModal}
              className="px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Grid2x2Plus className="w-4 h-4" />
              Buat Deret Unit / Pagar
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Ekspor CSV
            </button>
          </div>
        </div>

        {/* 4-Column KPI Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-4">
            <div className="text-xs text-slate-500">Total Unit & Pagar</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {stats.total}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {stats.totalFenceMeters} m panjang pagar keliling
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500">Kondisi Fisik Rusak</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700">
              {stats.damagedCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {stats.goodCount} unit kondisi baik
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500">Progres Renovasi</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-sky-700">
              {stats.inProgressCount + stats.doneCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {stats.doneCount} Selesai · {stats.notStartedCount} Belum Mulai
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-slate-500">Total Anggaran RAB</div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatCompactRupiah(stats.totalBudget)}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Realisasi {formatCompactRupiah(stats.totalRealized)}
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode, gedung, pagar, atau pelaksana..."
                  className="h-9 pl-9 pr-3 w-64 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>

              {/* Condition Segmented Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['Semua', 'Baik', 'Rusak'] as const).map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setConditionFilter(cond)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      conditionFilter === cond
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cond}
                  </button>
                ))}
              </div>

              {/* Renovation Status Filter */}
              <select
                aria-label="Filter Status Renovasi"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'Semua' | RenovationStatus)
                }
                className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-600"
              >
                <option value="Semua">Semua Status Renovasi</option>
                <option value="Belum Dimulai">Belum Dimulai</option>
                <option value="Dalam Pengerjaan">Dalam Pengerjaan</option>
                <option value="Selesai">Selesai</option>
                <option value="Tidak Perlu">Tidak Perlu</option>
              </select>

              {/* Zone Filter */}
              <select
                aria-label="Filter Zona"
                value={blockFilter}
                onChange={(e) => setBlockFilter(e.target.value)}
                className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-600"
              >
                <option value="Semua">Semua Zona</option>
                {zones.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs text-slate-500 font-mono tabular-nums">
              Menampilkan {filtered.length} dari {units.length} unit
            </div>
          </div>

          {/* Data Table */}
          {units.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800">
                Belum ada unit bangunan atau pagar pada proyek ini.
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Tambahkan bangunan kelas, pagar, MCK, atau lapangan melalui Kanvas Siteplan atau gunakan generator deret otomatis.
              </p>
              <button
                type="button"
                onClick={onOpenBatchModal}
                className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-2 transition-colors"
              >
                <Grid2x2Plus className="w-4 h-4" />
                Buat Deret Unit Pertama
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 px-6 text-center text-xs text-slate-500">
              Tidak ada unit bangunan atau pagar yang sesuai dengan filter pencarian.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('code')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Kode <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Nama Unit</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('block')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Zona <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('landArea')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Ukuran / Panjang <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Kondisi</th>
                    <th className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        Status Renovasi <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('price')}
                        className="inline-flex items-center gap-1 hover:text-slate-900"
                      >
                        RAB (Rp) <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Pelaksana</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filtered.map((u) => {
                    const renStatus = normalizeRenovationStatus(String(u.status));
                    const isFence = u.category === 'pagar';
                    const fenceLength = Math.round(Math.max(u.width, u.height) * 10) / 10;

                    return (
                      <tr
                        key={u.id}
                        className="h-10 hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2 px-4 font-semibold font-mono text-slate-900 whitespace-nowrap">
                          {u.code}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900 max-w-[190px] truncate">
                          {u.label || '-'}
                        </td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                          {getCategoryLabel(u.category)}
                        </td>
                        <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                          {u.block || '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {isFence ? `${fenceLength} m` : `${u.landArea} m²`}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Kondisi Bangunan ${u.code}`}
                            value={u.buildingCondition === 'Rusak' ? 'Rusak' : 'Baik'}
                            onChange={(e) =>
                              onUpdateElement(u.id, {
                                buildingCondition: e.target.value as BuildingCondition,
                              })
                            }
                            className={`h-7 px-2 text-xs font-semibold rounded border focus:outline-none ${
                              u.buildingCondition === 'Rusak'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            <option value="Baik">Baik</option>
                            <option value="Rusak">Rusak</option>
                          </select>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Status Renovasi ${u.code}`}
                            value={renStatus}
                            onChange={(e) =>
                              onUpdateElement(u.id, {
                                status: e.target.value as RenovationStatus,
                              })
                            }
                            className={`h-7 px-2 text-xs font-semibold rounded border focus:outline-none ${
                              renStatus === 'Belum Dimulai'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : renStatus === 'Dalam Pengerjaan'
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : renStatus === 'Selesai'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            <option value="Belum Dimulai">Belum Dimulai</option>
                            <option value="Dalam Pengerjaan">Dalam Pengerjaan</option>
                            <option value="Selesai">Selesai</option>
                            <option value="Tidak Perlu">Tidak Perlu</option>
                          </select>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatRupiah(u.price)}
                        </td>
                        <td className="py-2 px-3 text-slate-700 max-w-[160px] truncate">
                          {u.buyerName || <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onInspectOnCanvas(u.id)}
                              title="Pilih & Edit di Kanvas"
                              className="p-1.5 rounded text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteElement(u.id)}
                              title="Hapus Unit"
                              className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
