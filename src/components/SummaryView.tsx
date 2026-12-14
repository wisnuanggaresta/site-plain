import { useMemo } from 'react';
import {
  formatCompactRupiah,
  formatRupiah,
  isRenovationUnit,
  normalizeRenovationStatus,
  SiteElement,
  SiteplanProject,
} from '../types/siteplan';

interface SummaryViewProps {
  project: SiteplanProject;
  elements: SiteElement[];
}

export function SummaryView({ project, elements }: SummaryViewProps) {
  const analytics = useMemo(() => {
    const units = elements.filter((e) => isRenovationUnit(e.category));
    const fences = units.filter((e) => e.category === 'pagar');
    const buildings = units.filter((e) => e.category !== 'pagar');

    const totalUnits = units.length;
    const goodUnits = units.filter((u) => u.buildingCondition === 'Baik').length;
    const damagedUnits = units.filter((u) => u.buildingCondition === 'Rusak').length;

    const notStartedUnits = units.filter(
      (u) => normalizeRenovationStatus(String(u.status)) === 'Belum Dimulai'
    ).length;
    const inProgressUnits = units.filter(
      (u) => normalizeRenovationStatus(String(u.status)) === 'Dalam Pengerjaan'
    ).length;
    const doneUnits = units.filter(
      (u) => normalizeRenovationStatus(String(u.status)) === 'Selesai'
    ).length;

    const totalBuildingArea = buildings.reduce((s, e) => s + e.landArea, 0);
    const totalFenceMeters = Math.round(
      fences.reduce((s, f) => s + Math.max(f.width, f.height), 0) * 10
    ) / 10;
    const damagedFenceMeters = Math.round(
      fences
        .filter((f) => f.buildingCondition === 'Rusak')
        .reduce((s, f) => s + Math.max(f.width, f.height), 0) * 10
    ) / 10;

    const totalBudget = units.reduce((s, u) => s + u.price, 0);
    const totalRealized = units.reduce((s, u) => s + u.downPayment, 0);
    const budgetAbsorptionPct =
      totalBudget > 0 ? Math.round((totalRealized / totalBudget) * 1000) / 10 : 0;

    const byZoneMap = new Map<
      string,
      {
        zone: string;
        total: number;
        good: number;
        damaged: number;
        inProgress: number;
        done: number;
        totalBudget: number;
        realizedBudget: number;
      }
    >();

    for (const u of units) {
      const key = u.block && u.block !== '-' ? u.block : 'Lainnya';
      const curr = byZoneMap.get(key) || {
        zone: key,
        total: 0,
        good: 0,
        damaged: 0,
        inProgress: 0,
        done: 0,
        totalBudget: 0,
        realizedBudget: 0,
      };
      const renStatus = normalizeRenovationStatus(String(u.status));
      curr.total += 1;
      if (u.buildingCondition === 'Baik') curr.good += 1;
      if (u.buildingCondition === 'Rusak') curr.damaged += 1;
      if (renStatus === 'Dalam Pengerjaan') curr.inProgress += 1;
      if (renStatus === 'Selesai') curr.done += 1;
      curr.totalBudget += u.price;
      curr.realizedBudget += u.downPayment;
      byZoneMap.set(key, curr);
    }

    const zones = Array.from(byZoneMap.values()).sort((a, b) =>
      a.zone.localeCompare(b.zone, 'id')
    );

    return {
      totalUnits,
      goodUnits,
      damagedUnits,
      notStartedUnits,
      inProgressUnits,
      doneUnits,
      totalBuildingArea,
      totalFenceMeters,
      damagedFenceMeters,
      totalBudget,
      totalRealized,
      budgetAbsorptionPct,
      zones,
    };
  }, [elements]);

  const unitPct = (count: number) =>
    analytics.totalUnits > 0
      ? Math.round((count / analytics.totalUnits) * 1000) / 10
      : 0;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 font-display">
            Rekapitulasi Renovasi & Kondisi Sarpras
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {project.name}
            {project.location ? ` · ${project.location}` : ''}
          </p>
        </div>

        {/* Budget & Condition Summary Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-5">
            <div className="text-xs text-slate-500">Total Estimasi Anggaran (RAB)</div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatRupiah(analytics.totalBudget)}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Mencakup {analytics.totalUnits} unit bangunan & pagar
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500">Realisasi Penyerapan Dana</div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-teal-700">
              {formatRupiah(analytics.totalRealized)}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Serapan anggaran {analytics.budgetAbsorptionPct}% · Sisa{' '}
              {formatCompactRupiah(Math.max(0, analytics.totalBudget - analytics.totalRealized))}
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500">Unit Kondisi Rusak & Pagar</div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-rose-700">
              {analytics.damagedUnits} Unit Rusak
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {analytics.damagedFenceMeters} m dari {analytics.totalFenceMeters} m pagar perlu perbaikan
            </div>
          </div>
        </div>

        {/* Condition Composition Bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 font-display">
              Proporsi Kondisi Fisik & Progres Pekerjaan
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              Total Tapak Bangunan: {analytics.totalBuildingArea} m² · Pagar: {analytics.totalFenceMeters} m
            </span>
          </div>

          <div className="h-4 w-full bg-slate-100 rounded-md overflow-hidden flex">
            <div
              style={{ width: `${unitPct(analytics.goodUnits)}%` }}
              className="bg-emerald-600 h-full"
              title={`Kondisi Baik: ${analytics.goodUnits} unit`}
            />
            <div
              style={{ width: `${unitPct(analytics.damagedUnits)}%` }}
              className="bg-rose-600 h-full"
              title={`Kondisi Rusak: ${analytics.damagedUnits} unit`}
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 text-xs">
            <div>
              <div className="flex items-center gap-2 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                Kondisi Baik
              </div>
              <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900">
                {analytics.goodUnits} unit ({unitPct(analytics.goodUnits)}%)
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" />
                Kondisi Rusak
              </div>
              <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900">
                {analytics.damagedUnits} unit ({unitPct(analytics.damagedUnits)}%)
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" />
                Dalam Pengerjaan
              </div>
              <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900">
                {analytics.inProgressUnits} unit · {analytics.doneUnits} selesai
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                Belum Dimulai
              </div>
              <div className="mt-1 font-mono tabular-nums font-semibold text-slate-900">
                {analytics.notStartedUnits} unit menunggu
              </div>
            </div>
          </div>
        </section>

        {/* Breakdown by Zone */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900 font-display">
              Rekapitulasi Per Zona / Area Sekolah
            </h2>
          </div>

          {analytics.zones.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada data unit bangunan atau pagar.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-5">Zona / Area</th>
                    <th className="py-2.5 px-3 text-right">Total Unit</th>
                    <th className="py-2.5 px-3 text-right">Baik</th>
                    <th className="py-2.5 px-3 text-right">Rusak</th>
                    <th className="py-2.5 px-3 text-right">Pengerjaan</th>
                    <th className="py-2.5 px-3 text-right">Selesai</th>
                    <th className="py-2.5 px-3 text-right">Anggaran RAB</th>
                    <th className="py-2.5 px-5 text-right">Realisasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {analytics.zones.map((z) => (
                    <tr key={z.zone} className="h-10 hover:bg-slate-50">
                      <td className="py-2 px-5 font-semibold text-slate-900">
                        {z.zone}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {z.total}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700">
                        {z.good}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-700">
                        {z.damaged}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-sky-700">
                        {z.inProgress}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-teal-700">
                        {z.done}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                        {formatRupiah(z.totalBudget)}
                      </td>
                      <td className="py-2 px-5 text-right font-mono tabular-nums font-semibold text-teal-700">
                        {formatRupiah(z.realizedBudget)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
