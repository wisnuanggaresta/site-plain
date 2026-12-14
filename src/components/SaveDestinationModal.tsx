import { Database, HardDrive, X } from 'lucide-react';

interface SaveDestinationModalProps {
  isOpen: boolean;
  projectName: string;
  isFirebaseLinked: boolean;
  driveFileName: string | null;
  hasDriveToken: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSaveFirebase: () => void;
  onSaveDriveNew: () => void;
  onSaveDriveOverwrite: () => void;
}

export function SaveDestinationModal({
  isOpen,
  projectName,
  isFirebaseLinked,
  driveFileName,
  hasDriveToken,
  isSaving,
  onClose,
  onSaveFirebase,
  onSaveDriveNew,
  onSaveDriveOverwrite,
}: SaveDestinationModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden shadow-lg">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 font-display">
              Pilih Tujuan Penyimpanan Cloud
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[300px]">
              Proyek: {projectName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {/* Option 1: Firebase Firestore */}
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              onClose();
              onSaveFirebase();
            }}
            className="w-full text-left p-4 bg-slate-50 hover:bg-white border border-slate-200 hover:border-teal-600/60 rounded-xl transition-colors flex items-start gap-3.5"
          >
            <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0 text-teal-700">
              <Database className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">
                {isFirebaseLinked
                  ? 'Perbarui di Firebase Firestore'
                  : 'Simpan ke Firebase Firestore'}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                Sinkronisasi otomatis data sekolah dan setiap unit bangunan atau pagar secara real-time di database Firebase.
              </p>
            </div>
          </button>

          {/* Option 2: Google Drive (Overwrite if linked, or Save New) */}
          {driveFileName ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                onClose();
                onSaveDriveOverwrite();
              }}
              className="w-full text-left p-4 bg-slate-50 hover:bg-white border border-slate-200 hover:border-sky-600/60 rounded-xl transition-colors flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0 text-sky-700">
                <HardDrive className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  Perbarui File Google Drive ({driveFileName})
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  Menimpa file siteplan di Google Drive Anda dengan perubahan terbaru.
                </p>
              </div>
            </button>
          ) : null}

          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              onClose();
              onSaveDriveNew();
            }}
            className="w-full text-left p-4 bg-slate-50 hover:bg-white border border-slate-200 hover:border-sky-600/60 rounded-xl transition-colors flex items-start gap-3.5"
          >
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0 text-sky-700">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">
                {driveFileName
                  ? 'Simpan sebagai File Baru di Google Drive'
                  : 'Simpan ke Google Drive (Google Cloud)'}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                {hasDriveToken
                  ? 'Simpan file proyek siteplan renovasi sekolah langsung ke Google Drive Anda.'
                  : 'Hubungkan akun Google Anda untuk menyimpan file proyek ke Google Drive.'}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
