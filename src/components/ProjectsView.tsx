import React, { useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Database,
  Download,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DriveSiteplanFile } from '../services/googleDriveService';
import { SiteplanProject } from '../types/siteplan';

interface ProjectsViewProps {
  user: User | null;
  projects: SiteplanProject[];
  activeProjectId: string;
  isCloudBacked: boolean;
  activeDriveFile: DriveSiteplanFile | null;
  isLoadingProjects: boolean;
  driveAccessToken: string | null;
  driveFiles: DriveSiteplanFile[];
  isLoadingDrive: boolean;
  driveError: string | null;
  driveActivationUrl: string | null;
  onSignIn: () => void;
  onConnectDrive: () => void;
  onRefreshDrive: () => void;
  onSaveCurrentToFirebase: () => void;
  onSaveCurrentToDriveNew: () => void;
  onUpdateDriveFile: (file: DriveSiteplanFile) => void;
  onOpenDriveFile: (file: DriveSiteplanFile) => void;
  onDeleteDriveFile: (file: DriveSiteplanFile) => void;
  onSelectProject: (projectId: string) => void;
  onCreateBlankProject: (name: string, location: string) => void;
  onCreateFromTemplate: () => void;
  onDeleteProject: (project: SiteplanProject) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

type StorageTab = 'firebase' | 'drive';

function formatBytes(sizeStr?: string): string {
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDateId(iso?: string): string {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ProjectsView({
  user,
  projects,
  activeProjectId,
  isCloudBacked,
  activeDriveFile,
  isLoadingProjects,
  driveAccessToken,
  driveFiles,
  isLoadingDrive,
  driveError,
  driveActivationUrl,
  onSignIn,
  onConnectDrive,
  onRefreshDrive,
  onSaveCurrentToFirebase,
  onSaveCurrentToDriveNew,
  onUpdateDriveFile,
  onOpenDriveFile,
  onDeleteDriveFile,
  onSelectProject,
  onCreateBlankProject,
  onCreateFromTemplate,
  onDeleteProject,
  onExportJson,
  onImportJson,
}: ProjectsViewProps) {
  const [storageTab, setStorageTab] = useState<StorageTab>('drive');
  const [newName, setNewName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateBlankProject(newName.trim(), newLocation.trim());
    setNewName('');
    setNewLocation('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 font-display">
              Daftar Proyek & Penyimpanan Cloud
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Simpan dan kelola proyek siteplan renovasi sekolah di Firebase Firestore, Google Drive, atau file JSON lokal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Impor JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportJson(file);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={onCreateFromTemplate}
              className="px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              Muat Template SMPN 1 Harapan
            </button>
          </div>
        </div>

        {/* Create New Project Form */}
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px] space-y-1">
            <label className="block text-xs font-medium text-slate-700">
              Nama Proyek Baru
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contoh: SDN 03 Harapan — Rehab 2026"
              className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>
          <div className="flex-1 min-w-[180px] space-y-1">
            <label className="block text-xs font-medium text-slate-700">
              Lokasi Sekolah
            </label>
            <input
              type="text"
              maxLength={160}
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Contoh: Kec. Mlati, Kab. Sleman"
              className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </div>
          <button
            type="submit"
            className="h-9 px-4 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Buat Kanvas Kosong
          </button>
        </form>

        {/* Storage Provider Tabs */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStorageTab('drive')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                storageTab === 'drive'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <HardDrive className="w-4 h-4" />
              Google Drive (Google Cloud)
            </button>
            <button
              type="button"
              onClick={() => setStorageTab('firebase')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                storageTab === 'firebase'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Database className="w-4 h-4" />
              Firebase Firestore
            </button>
          </div>
        </div>

        {/* Google Drive Storage Panel */}
        {storageTab === 'drive' && (
          <div className="space-y-4">
            {!driveAccessToken ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-sm font-semibold text-slate-900 font-display">
                    Hubungkan Google Drive untuk Penyimpanan Google Cloud
                  </h2>
                  <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                    Simpan, buka, perbarui, dan kelola file proyek siteplan renovasi sekolah langsung di Google Drive pribadi atau tim sekolah Anda.
                  </p>
                </div>

                {/* Official-style Sign in with Google button */}
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={onConnectDrive}
                    className="inline-flex items-center gap-3 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold shadow-xs transition-colors"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                    <span>Sign in with Google</span>
                  </button>
                </div>

                {driveError && (
                  <p className="text-xs text-rose-600">{driveError}</p>
                )}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 font-display">
                      File Siteplan di Google Drive Anda
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeDriveFile
                        ? `Terhubung ke file: ${activeDriveFile.name}`
                        : 'Proyek di kanvas saat ini belum ditautkan ke file Google Drive.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onRefreshDrive}
                      disabled={isLoadingDrive}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg inline-flex items-center gap-1.5"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingDrive ? 'animate-spin' : ''}`}
                      />
                      Segarkan
                    </button>
                    {activeDriveFile && (
                      <button
                        type="button"
                        onClick={() => onUpdateDriveFile(activeDriveFile)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Perbarui File Aktif
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onSaveCurrentToDriveNew}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Simpan Kanvas ke Drive
                    </button>
                  </div>
                </div>

                {driveError && (
                  <div className="px-4 py-3 bg-rose-50 border-b border-rose-200 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-3">
                    <span className="leading-relaxed">{driveError}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      {driveActivationUrl && (
                        <a
                          href={driveActivationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Aktifkan Google Drive API
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={driveActivationUrl ? onRefreshDrive : onConnectDrive}
                        className="font-semibold underline text-rose-800 hover:text-rose-950"
                      >
                        {driveActivationUrl ? 'Coba Lagi' : 'Hubungkan Ulang'}
                      </button>
                    </div>
                  </div>
                )}

                {isLoadingDrive ? (
                  <div className="divide-y divide-slate-100">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="p-4 flex items-center justify-between animate-pulse"
                      >
                        <div className="space-y-2">
                          <div className="h-4 w-56 bg-slate-200 rounded" />
                          <div className="h-3 w-36 bg-slate-100 rounded" />
                        </div>
                        <div className="h-8 w-24 bg-slate-100 rounded-lg" />
                      </div>
                    ))}
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-800">
                      Belum ada file siteplan di Google Drive Anda.
                    </p>
                    <p className="text-xs text-slate-500">
                      Klik "Simpan Kanvas ke Drive" di atas untuk menyimpan proyek saat ini ke Google Drive.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {driveFiles.map((file) => {
                      const isCurrent = activeDriveFile?.id === file.id;
                      return (
                        <div
                          key={file.id}
                          className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 truncate max-w-md">
                                {file.name}
                              </span>
                              {isCurrent && (
                                <span className="text-xs font-medium text-teal-700">
                                  · Sedang Dibuka
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                              Diubah {formatDateId(file.modifiedTime)} ·{' '}
                              {formatBytes(file.size)}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noreferrer"
                                title="Lihat di Google Drive"
                                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => onUpdateDriveFile(file)}
                              title="Timpa dengan kanvas saat ini"
                              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1.5"
                            >
                              <Save className="w-3.5 h-3.5" />
                              Timpa
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenDriveFile(file)}
                              className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg inline-flex items-center gap-1.5"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              Buka
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDriveFile(file)}
                              title="Hapus dari Google Drive"
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Firebase Firestore Storage Panel */}
        {storageTab === 'firebase' && (
          <div>
            {!user ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 font-display">
                  Simpan & Sinkronkan Proyek di Firebase Firestore
                </h2>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Masuk dengan akun Google untuk menyimpan proyek siteplan serta data bangunan dan pagar sekolah secara real-time di Firebase Firestore.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="mt-1 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-2 transition-colors"
                >
                  Sign in with Google
                </button>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 font-display">
                      Proyek Tersimpan di Firebase Firestore
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isCloudBacked
                        ? 'Kanvas saat ini tersinkronisasi dengan Firebase Firestore.'
                        : 'Kanvas saat ini belum disimpan ke Firebase Firestore.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onSaveCurrentToFirebase}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {isCloudBacked ? 'Sinkronkan Proyek' : 'Simpan Kanvas ke Firebase'}
                  </button>
                </div>

                {isLoadingProjects ? (
                  <div className="divide-y divide-slate-100">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="p-4 flex items-center justify-between animate-pulse"
                      >
                        <div className="space-y-2">
                          <div className="h-4 w-48 bg-slate-200 rounded" />
                          <div className="h-3 w-32 bg-slate-100 rounded" />
                        </div>
                        <div className="h-8 w-24 bg-slate-100 rounded-lg" />
                      </div>
                    ))}
                  </div>
                ) : projects.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-800">
                      Belum ada proyek tersimpan di Firebase Firestore Anda.
                    </p>
                    <p className="text-xs text-slate-500">
                      Klik "Simpan Kanvas ke Firebase" di atas untuk menyimpan proyek saat ini.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {projects.map((p) => {
                      const isCurrent = isCloudBacked && p.id === activeProjectId;
                      return (
                        <div
                          key={p.id}
                          className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {p.name}
                              </span>
                              {isCurrent && (
                                <span className="text-xs font-medium text-teal-700">
                                  · Sedang Dibuka
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                              {p.location || 'Lokasi belum diisi'} · Lahan{' '}
                              {p.canvasWidthMeters}×{p.canvasHeightMeters} m
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {!isCurrent && (
                              <button
                                type="button"
                                onClick={() => onSelectProject(p.id)}
                                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1.5"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                Buka Proyek
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteProject(p)}
                              title="Hapus Proyek"
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
