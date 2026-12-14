import {
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  BuildingCondition,
  FacingDirection,
  FIELD_LIMITS,
  formatCompactRupiah,
  getCategoryLabel,
  isRenovationUnit,
  normalizeRenovationStatus,
  RenovationStatus,
  SiteElement,
  SiteplanProject,
} from '../types/siteplan';

interface InspectorPanelProps {
  project: SiteplanProject;
  elements: SiteElement[];
  selectedElement: SiteElement | null;
  onUpdateElement: (id: string, updates: Partial<SiteElement>) => void;
  onUpdateProject: (
    updates: Partial<
      Pick<
        SiteplanProject,
        'name' | 'location' | 'scaleMetersPerGrid' | 'canvasWidthMeters' | 'canvasHeightMeters'
      >
    >
  ) => void;
  onDuplicateElement: (id: string) => void;
  onDeleteElement: (id: string) => void;
  onBringForward: (id: string) => void;
  onSendBackward: (id: string) => void;
}

export function InspectorPanel({
  project,
  elements,
  selectedElement,
  onUpdateElement,
  onUpdateProject,
  onDuplicateElement,
  onDeleteElement,
  onBringForward,
  onSendBackward,
}: InspectorPanelProps) {
  const units = elements.filter((e) => isRenovationUnit(e.category));
  const goodCount = units.filter((u) => u.buildingCondition === 'Baik').length;
  const damagedCount = units.filter((u) => u.buildingCondition === 'Rusak').length;
  const inProgressCount = units.filter(
    (u) => normalizeRenovationStatus(String(u.status)) === 'Dalam Pengerjaan'
  ).length;
  const doneCount = units.filter(
    (u) => normalizeRenovationStatus(String(u.status)) === 'Selesai'
  ).length;
  const totalFenceMeters = Math.round(
    units
      .filter((u) => u.category === 'pagar')
      .reduce((acc, f) => acc + Math.max(f.width, f.height), 0) * 10
  ) / 10;
  const totalBudget = units.reduce((acc, u) => acc + (u.price || 0), 0);

  if (!selectedElement) {
    return (
      <aside className="w-80 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900 font-display">
            Pengaturan Siteplan Sekolah
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Pilih unit gedung, pagar, atau fasilitas di kanvas untuk mengubah data kondisi dan rencana renovasi.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-700">
              Identitas Sekolah & Ukuran Lahan
            </h3>

            <div className="space-y-1">
              <label className="block text-xs text-slate-600">Nama Sekolah / Proyek</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.projectNameMax}
                value={project.name}
                onChange={(e) => onUpdateProject({ name: e.target.value })}
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-600">Alamat / Kecamatan</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.projectLocationMax}
                value={project.location}
                onChange={(e) => onUpdateProject({ location: e.target.value })}
                placeholder="Contoh: Kec. Mlati, Kab. Sleman"
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">Lebar Area (m)</label>
                <input
                  type="number"
                  min={20}
                  max={500}
                  value={project.canvasWidthMeters}
                  onChange={(e) =>
                    onUpdateProject({
                      canvasWidthMeters: Math.max(20, Math.min(500, Number(e.target.value) || 20)),
                    })
                  }
                  className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-600">Panjang Area (m)</label>
                <input
                  type="number"
                  min={20}
                  max={500}
                  value={project.canvasHeightMeters}
                  onChange={(e) =>
                    onUpdateProject({
                      canvasHeightMeters: Math.max(20, Math.min(500, Number(e.target.value) || 20)),
                    })
                  }
                  className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-600">Skala Grid (meter/kotak)</label>
              <select
                value={project.scaleMetersPerGrid}
                onChange={(e) =>
                  onUpdateProject({ scaleMetersPerGrid: Number(e.target.value) || 1 })
                }
                className="w-full h-8 px-2.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-teal-600"
              >
                <option value={0.5}>0.5 m</option>
                <option value={1}>1 m</option>
                <option value={2}>2 m</option>
                <option value={5}>5 m</option>
              </select>
            </div>
          </section>

          {/* Summary Metrics */}
          <section className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700">
              Ringkasan Renovasi Sekolah
            </h3>
            <dl className="divide-y divide-slate-100 text-xs">
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-500">Total Unit & Pagar</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900">
                  {units.length}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-emerald-700">Kondisi Baik</dt>
                <dd className="font-mono tabular-nums font-semibold text-emerald-700">
                  {goodCount}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-rose-700">Kondisi Rusak</dt>
                <dd className="font-mono tabular-nums font-semibold text-rose-700">
                  {damagedCount}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-sky-700">Dalam Pengerjaan</dt>
                <dd className="font-mono tabular-nums font-semibold text-sky-700">
                  {inProgressCount}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-teal-700">Selesai Renovasi</dt>
                <dd className="font-mono tabular-nums font-semibold text-teal-700">
                  {doneCount}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-500">Total Panjang Pagar</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900">
                  {totalFenceMeters} m
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-500">Total Anggaran RAB</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatCompactRupiah(totalBudget)}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </aside>
    );
  }

  const isUnit = isRenovationUnit(selectedElement.category);
  const isFence = selectedElement.category === 'pagar';
  const currentStatus = normalizeRenovationStatus(String(selectedElement.status));

  const handleSizeChange = (field: 'width' | 'height', value: number) => {
    const clamped = Math.max(1, Math.min(500, value || 1));
    const nextW = field === 'width' ? clamped : selectedElement.width;
    const nextH = field === 'height' ? clamped : selectedElement.height;
    onUpdateElement(selectedElement.id, {
      [field]: clamped,
      landArea: Math.round(nextW * nextH * 10) / 10,
      ...(isFence
        ? { buildingArea: Math.round(Math.max(nextW, nextH) * 10) / 10 }
        : {}),
    });
  };

  return (
    <aside className="w-80 bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 font-display truncate">
            {selectedElement.code || 'Unit'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {getCategoryLabel(selectedElement.category)}
            {selectedElement.block && selectedElement.block !== '-'
              ? ` · ${selectedElement.block}`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              onUpdateElement(selectedElement.id, {
                rotation: (selectedElement.rotation + 90) % 360,
              })
            }
            title="Putar 90°"
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onBringForward(selectedElement.id)}
            title="Bawa ke Depan"
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <ArrowUpToLine className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSendBackward(selectedElement.id)}
            title="Kirim ke Belakang"
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicateElement(selectedElement.id)}
            title="Duplikat (Ctrl+D)"
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteElement(selectedElement.id)}
            title="Hapus (Delete)"
            className="p-1.5 rounded text-rose-600 hover:text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Form Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Geometry Section */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-700">
            Posisi & Dimensi
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">X (m)</label>
              <input
                type="number"
                step="0.5"
                value={selectedElement.x}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, { x: Number(e.target.value) || 0 })
                }
                className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">Y (m)</label>
              <input
                type="number"
                step="0.5"
                value={selectedElement.y}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, { y: Number(e.target.value) || 0 })
                }
                className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">Lebar (m)</label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={selectedElement.width}
                onChange={(e) => handleSizeChange('width', Number(e.target.value))}
                className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">Panjang / Tinggi (m)</label>
              <input
                type="number"
                min="1"
                step="0.5"
                value={selectedElement.height}
                onChange={(e) => handleSizeChange('height', Number(e.target.value))}
                className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">Rotasi (°)</label>
              <input
                type="number"
                step="15"
                min="-360"
                max="360"
                value={selectedElement.rotation}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, {
                    rotation: Math.max(-360, Math.min(360, Number(e.target.value) || 0)),
                  })
                }
                className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">Luas Tapak (m²)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={selectedElement.landArea}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, {
                    landArea: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        </section>

        {/* Identity Section */}
        <section className="pt-4 border-t border-slate-200 space-y-3">
          <h3 className="text-xs font-semibold text-slate-700">
            Identitas {isFence ? 'Unit Pagar' : isUnit ? 'Bangunan' : 'Elemen'}
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">Kode</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.codeMax}
                value={selectedElement.code}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, { code: e.target.value })
                }
                className="w-full h-8 px-2 text-xs font-medium border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] text-slate-500">Zona / Area</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.blockMax}
                value={selectedElement.block}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, { block: e.target.value })
                }
                className="w-full h-8 px-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] text-slate-500">Nama Unit / Label</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.labelMax}
              value={selectedElement.label}
              onChange={(e) =>
                onUpdateElement(selectedElement.id, { label: e.target.value })
              }
              className="w-full h-8 px-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
            />
          </div>
        </section>

        {/* Condition, Renovation & Budget Section */}
        {isUnit && (
          <>
            <section className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">
                Kondisi & Rencana Renovasi
              </h3>

              <div className="space-y-1">
                <label className="block text-[11px] text-slate-500">Kondisi Bangunan</label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['Baik', 'Rusak'] as BuildingCondition[]).map((cond) => (
                    <button
                      key={cond}
                      type="button"
                      onClick={() =>
                        onUpdateElement(selectedElement.id, { buildingCondition: cond })
                      }
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                        (selectedElement.buildingCondition || 'Baik') === cond
                          ? cond === 'Baik'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cond}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-slate-500">Status Renovasi</label>
                <select
                  value={currentStatus}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, {
                      status: e.target.value as RenovationStatus,
                    })
                  }
                  className="w-full h-8 px-2 text-xs font-medium border border-slate-200 rounded-md bg-white focus:outline-none focus:border-teal-600"
                >
                  <option value="Belum Dimulai">Belum Dimulai</option>
                  <option value="Dalam Pengerjaan">Dalam Pengerjaan</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Tidak Perlu">Tidak Perlu</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-500">Lingkup Pekerjaan</label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.unitTypeMax}
                    value={selectedElement.unitType}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, { unitType: e.target.value })
                    }
                    className="w-full h-8 px-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-500">
                    {isFence ? 'Panjang Pagar (m)' : 'Luas Bangunan (m²)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={
                      isFence
                        ? Math.round(Math.max(selectedElement.width, selectedElement.height) * 10) / 10
                        : selectedElement.buildingArea
                    }
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        buildingArea: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-500">Arah / Sisi</label>
                  <select
                    value={selectedElement.facing}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        facing: e.target.value as FacingDirection,
                      })
                    }
                    className="w-full h-8 px-2 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-teal-600"
                  >
                    <option value="Utara">Utara</option>
                    <option value="Selatan">Selatan</option>
                    <option value="Timur">Timur</option>
                    <option value="Barat">Barat</option>
                    <option value="Hook">Sudut</option>
                    <option value="-">-</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-500">Anggaran RAB (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000000"
                    value={selectedElement.price}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        price: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            </section>

            <section className="pt-4 border-t border-slate-200 space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">
                Pelaksana & Realisasi Dana
              </h3>

              <div className="space-y-1">
                <label className="block text-[11px] text-slate-500">
                  Penanggung Jawab / Kontraktor
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.buyerNameMax}
                  value={selectedElement.buyerName}
                  onChange={(e) =>
                    onUpdateElement(selectedElement.id, { buyerName: e.target.value })
                  }
                  placeholder="Contoh: CV Karya Mandiri / Tim Sarpras"
                  className="w-full h-8 px-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-500">No. Telepon</label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.buyerPhoneMax}
                    value={selectedElement.buyerPhone}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, { buyerPhone: e.target.value })
                    }
                    placeholder="08xx-xxxx-xxxx"
                    className="w-full h-8 px-2 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-500">Realisasi (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000000"
                    value={selectedElement.downPayment}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        downPayment: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full h-8 px-2 text-xs font-mono tabular-nums border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {/* Notes */}
        <section className="pt-4 border-t border-slate-200 space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Catatan Kerusakan & Progres
          </label>
          <textarea
            rows={3}
            maxLength={FIELD_LIMITS.notesMax}
            value={selectedElement.notes}
            onChange={(e) =>
              onUpdateElement(selectedElement.id, { notes: e.target.value })
            }
            placeholder="Catatan kerusakan fisik, kebutuhan material, atau progres lapangan..."
            className="w-full p-2 text-xs border border-slate-200 rounded-md resize-none focus:outline-none focus:border-teal-600"
          />
        </section>
      </div>
    </aside>
  );
}
