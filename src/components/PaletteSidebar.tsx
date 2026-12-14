import React from 'react';
import {
  Briefcase,
  Building,
  DoorOpen,
  Droplets,
  Fence,
  FlaskConical,
  GraduationCap,
  Grid2x2Plus,
  Plus,
  Route,
  Tag,
  Trees,
  Trophy,
} from 'lucide-react';
import { ElementCategory, PALETTE_ITEMS, PaletteItemTemplate } from '../types/siteplan';

interface PaletteSidebarProps {
  onAddTemplate: (template: PaletteItemTemplate) => void;
  onOpenBatchModal: () => void;
}

function getCategoryIcon(category: ElementCategory) {
  switch (category) {
    case 'gedung_kelas':
      return <GraduationCap className="w-4 h-4 text-teal-700" />;
    case 'kantor_guru':
      return <Briefcase className="w-4 h-4 text-indigo-700" />;
    case 'lab_perpustakaan':
      return <FlaskConical className="w-4 h-4 text-amber-700" />;
    case 'toilet_sanitasi':
      return <Droplets className="w-4 h-4 text-sky-700" />;
    case 'mushola_uks':
      return <Building className="w-4 h-4 text-fuchsia-700" />;
    case 'pagar':
      return <Fence className="w-4 h-4 text-orange-700" />;
    case 'gerbang':
      return <DoorOpen className="w-4 h-4 text-purple-700" />;
    case 'lapangan':
      return <Trophy className="w-4 h-4 text-emerald-700" />;
    case 'jalan_koridor':
      return <Route className="w-4 h-4 text-slate-600" />;
    case 'taman':
      return <Trees className="w-4 h-4 text-emerald-700" />;
    case 'label':
      return <Tag className="w-4 h-4 text-slate-500" />;
  }
}

const BUILDING_CATEGORIES: ElementCategory[] = [
  'gedung_kelas',
  'kantor_guru',
  'lab_perpustakaan',
  'toilet_sanitasi',
  'mushola_uks',
];

export function PaletteSidebar({
  onAddTemplate,
  onOpenBatchModal,
}: PaletteSidebarProps) {
  const buildingTemplates = PALETTE_ITEMS.filter((t) =>
    BUILDING_CATEGORIES.includes(t.category)
  );
  const perimeterAndSiteTemplates = PALETTE_ITEMS.filter(
    (t) => !BUILDING_CATEGORIES.includes(t.category)
  );

  const handleDragStart = (
    e: React.DragEvent<HTMLDivElement>,
    template: PaletteItemTemplate
  ) => {
    e.dataTransfer.setData('application/kavling-template', template.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-hidden">
      <div className="p-4 border-b border-slate-200">
        <h2 className="text-sm font-semibold text-slate-900 font-display">
          Komponen Sekolah
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Seret unit gedung, pagar, atau fasilitas ke kanvas untuk menyusun siteplan renovasi.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Bangunan & Ruangan */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700">
            Bangunan & Ruangan
          </h3>
          <div className="space-y-1.5">
            {buildingTemplates.map((tpl) => (
              <div
                key={tpl.id}
                draggable
                onDragStart={(e) => handleDragStart(e, tpl)}
                className="group flex items-center justify-between gap-2 p-2.5 bg-slate-50 hover:bg-white border border-slate-200 hover:border-teal-600/50 rounded-lg cursor-grab active:cursor-grabbing transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0">
                    {getCategoryIcon(tpl.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 truncate">
                      {tpl.title}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                      {tpl.subtitle}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAddTemplate(tpl)}
                  title={`Tambah ${tpl.title}`}
                  className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Pagar, Lapangan & Lingkungan */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700">
            Pagar, Lapangan & Lingkungan
          </h3>
          <div className="space-y-1.5">
            {perimeterAndSiteTemplates.map((tpl) => (
              <div
                key={tpl.id}
                draggable
                onDragStart={(e) => handleDragStart(e, tpl)}
                className="group flex items-center justify-between gap-2 p-2.5 bg-slate-50 hover:bg-white border border-slate-200 hover:border-teal-600/50 rounded-lg cursor-grab active:cursor-grabbing transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0">
                    {getCategoryIcon(tpl.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 truncate">
                      {tpl.title}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                      {tpl.subtitle}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAddTemplate(tpl)}
                  title={`Tambah ${tpl.title}`}
                  className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Batch Generator Action */}
        <div className="pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onOpenBatchModal}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <Grid2x2Plus className="w-4 h-4 shrink-0" />
            Buat Deret Unit / Pagar
          </button>
        </div>
      </div>
    </aside>
  );
}
