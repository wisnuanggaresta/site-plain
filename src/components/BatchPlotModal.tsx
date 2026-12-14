import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  BuildingCondition,
  ElementCategory,
  FacingDirection,
} from '../types/siteplan';

export interface BatchPlotConfig {
  prefix: string;
  startNumber: number;
  count: number;
  block: string;
  category: ElementCategory;
  unitType: string;
  width: number;
  height: number;
  buildingArea: number;
  price: number;
  condition: BuildingCondition;
  facing: FacingDirection;
  startX: number;
  startY: number;
  direction: 'horizontal' | 'vertical';
  gap: number;
}

interface BatchPlotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (config: BatchPlotConfig) => void;
}

export function BatchPlotModal({
  isOpen,
  onClose,
  onGenerate,
}: BatchPlotModalProps) {
  const [config, setConfig] = useState<BatchPlotConfig>({
    prefix: 'RKL-',
    startNumber: 1,
    count: 4,
    block: 'Zona Belajar',
    category: 'gedung_kelas',
    unitType: 'Rehab Atap & Plafon',
    width: 8,
    height: 8,
    buildingArea: 64,
    price: 75000000,
    condition: 'Rusak',
    facing: 'Selatan',
    startX: 10,
    startY: 12,
    direction: 'horizontal',
    gap: 0.5,
  });

  if (!isOpen) return null;

  const handleCategoryChange = (category: ElementCategory) => {
    if (category === 'pagar') {
      setConfig((prev) => ({
        ...prev,
        category,
        prefix: 'PGR-',
        block: 'Batas Keliling',
        unitType: 'Pagar Besi Hollow & Bata',
        width: 12,
        height: 1.5,
        buildingArea: 12,
        price: 24000000,
        gap: 0,
      }));
    } else if (category === 'toilet_sanitasi') {
      setConfig((prev) => ({
        ...prev,
        category,
        prefix: 'MCK-',
        block: 'Zona Sanitasi',
        unitType: 'Perbaikan Pipa & Keramik',
        width: 4,
        height: 5,
        buildingArea: 20,
        price: 35000000,
        gap: 0.5,
      }));
    } else {
      setConfig((prev) => ({
        ...prev,
        category,
        prefix: 'RKL-',
        block: 'Zona Belajar',
        unitType: 'Rehab Atap & Plafon',
        width: 8,
        height: 8,
        buildingArea: 64,
        price: 75000000,
        gap: 0.5,
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerate(config);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-lg">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 font-display">
              Generator Deret Ruangan / Pagar
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Buat beberapa ruang kelas, segmen pagar keliling, atau unit bilik berjajar otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Jenis Unit</label>
              <select
                value={config.category}
                onChange={(e) => handleCategoryChange(e.target.value as ElementCategory)}
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md bg-white"
              >
                <option value="gedung_kelas">Ruang Kelas</option>
                <option value="pagar">Segmen Pagar Sekolah</option>
                <option value="toilet_sanitasi">Bilik MCK / Sanitasi</option>
                <option value="kantor_guru">Ruang Kantor / Guru</option>
                <option value="lab_perpustakaan">Ruang Lab / Perpus</option>
                <option value="mushola_uks">Mushola / UKS</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Kondisi Awal</label>
              <select
                value={config.condition}
                onChange={(e) =>
                  setConfig({ ...config, condition: e.target.value as BuildingCondition })
                }
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md bg-white"
              >
                <option value="Rusak">Rusak (Perlu Renovasi)</option>
                <option value="Baik">Baik</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Awalan Kode</label>
              <input
                type="text"
                required
                maxLength={8}
                value={config.prefix}
                onChange={(e) => setConfig({ ...config, prefix: e.target.value })}
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Mulai Nomor</label>
              <input
                type="number"
                required
                min={1}
                max={999}
                value={config.startNumber}
                onChange={(e) =>
                  setConfig({ ...config, startNumber: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Jumlah Unit</label>
              <input
                type="number"
                required
                min={1}
                max={30}
                value={config.count}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    count: Math.min(30, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Zona / Area</label>
              <input
                type="text"
                maxLength={32}
                value={config.block}
                onChange={(e) => setConfig({ ...config, block: e.target.value })}
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Lingkup Pekerjaan</label>
              <input
                type="text"
                maxLength={40}
                value={config.unitType}
                onChange={(e) => setConfig({ ...config, unitType: e.target.value })}
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Lebar (m)</label>
              <input
                type="number"
                min={1}
                max={100}
                step="0.5"
                value={config.width}
                onChange={(e) =>
                  setConfig({ ...config, width: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Panjang / Tinggi (m)</label>
              <input
                type="number"
                min={1}
                max={100}
                step="0.5"
                value={config.height}
                onChange={(e) =>
                  setConfig({ ...config, height: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">RAB / Unit (Rp)</label>
              <input
                type="number"
                min={0}
                step="1000000"
                value={config.price}
                onChange={(e) =>
                  setConfig({ ...config, price: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-9 px-2.5 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Arah Susun</label>
              <select
                value={config.direction}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    direction: e.target.value as 'horizontal' | 'vertical',
                  })
                }
                className="w-full h-9 px-2 border border-slate-200 rounded-md bg-white"
              >
                <option value="horizontal">Mendatar</option>
                <option value="vertical">Menurun</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Posisi X (m)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={config.startX}
                onChange={(e) =>
                  setConfig({ ...config, startX: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-9 px-2 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Posisi Y (m)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={config.startY}
                onChange={(e) =>
                  setConfig({ ...config, startY: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-9 px-2 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Jarak (m)</label>
              <input
                type="number"
                min={0}
                max={20}
                step="0.5"
                value={config.gap}
                onChange={(e) =>
                  setConfig({ ...config, gap: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-9 px-2 border border-slate-200 rounded-md font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Tambahkan {config.count} Unit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
