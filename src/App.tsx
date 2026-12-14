import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  auth,
  clearCachedDriveAccessToken,
  getCachedDriveAccessToken,
  signInWithGoogleAndDrive,
} from './lib/firebase';
import {
  batchSaveElementsToCloud,
  createProjectWithElements,
  deleteElementFromCloud,
  deleteProjectCascade,
  fetchProjectElements,
  fetchUserProjects,
  generateSafeId,
  saveElementToCloud,
  updateProjectMeta,
} from './services/siteplanService';
import {
  deleteDriveSiteplan,
  DriveApiDisabledError,
  DriveSiteplanFile,
  DriveUnauthorizedError,
  listDriveSiteplans,
  loadSiteplanFromDrive,
  saveSiteplanToDrive,
  SiteplanBackupPayload,
} from './services/googleDriveService';
import {
  createStarterTemplate,
  getCategoryLabel,
  isRenovationUnit,
  normalizeRenovationStatus,
  PaletteItemTemplate,
  SiteElement,
  SiteplanProject,
} from './types/siteplan';
import { TopBar, WorkspaceTab } from './components/TopBar';
import { PaletteSidebar } from './components/PaletteSidebar';
import { SiteplanCanvas } from './components/SiteplanCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { KavlingTableView } from './components/KavlingTableView';
import { SummaryView } from './components/SummaryView';
import { ProjectsView } from './components/ProjectsView';
import { BatchPlotConfig, BatchPlotModal } from './components/BatchPlotModal';
import { ConfirmModal } from './components/ConfirmModal';
import { SaveDestinationModal } from './components/SaveDestinationModal';

const LOCAL_DRAFT_KEY = 'siteplan_sekolah_draft_v2';

type PendingConfirmAction =
  | { kind: 'overwrite_drive'; file: DriveSiteplanFile }
  | { kind: 'delete_drive'; file: DriveSiteplanFile }
  | { kind: 'delete_firebase'; project: SiteplanProject }
  | null;

export default function App() {
  const initialTemplate = useMemo(() => createStarterTemplate(), []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() =>
    getCachedDriveAccessToken()
  );

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('canvas');
  const [project, setProject] = useState<SiteplanProject>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.project?.id) return parsed.project;
      }
    } catch {
      // ignore local storage parse issues
    }
    return initialTemplate.project;
  });

  const [elements, setElements] = useState<SiteElement[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.elements)) {
          return parsed.elements.map((el: SiteElement) => ({
            ...el,
            status: normalizeRenovationStatus(String(el.status ?? 'Belum Dimulai')),
            buildingCondition:
              el.buildingCondition ??
              (isRenovationUnit(el.category) ? 'Baik' : '-'),
          }));
        }
      }
    } catch {
      // ignore
    }
    return initialTemplate.elements;
  });

  const [cloudProjects, setCloudProjects] = useState<SiteplanProject[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [isCloudBacked, setIsCloudBacked] = useState(false);

  const [driveFiles, setDriveFiles] = useState<DriveSiteplanFile[]>([]);
  const [activeDriveFile, setActiveDriveFile] = useState<DriveSiteplanFile | null>(null);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveActivationUrl, setDriveActivationUrl] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction>(null);
  const [isConfirmProcessing, setIsConfirmProcessing] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Undo / Redo Stacks
  const [pastHistory, setPastHistory] = useState<SiteElement[][]>([]);
  const [futureHistory, setFutureHistory] = useState<SiteElement[][]>([]);

  const pendingElementSavesRef = useRef<Map<string, { el: SiteElement; isNew: boolean }>>(
    new Map()
  );
  const pendingProjectSaveRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hasLoadedInitialCloudRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3400);
  }, []);

  // Persist local draft automatically when not exclusively synced to Firebase
  useEffect(() => {
    if (!isCloudBacked) {
      try {
        localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify({ project, elements }));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [project, elements, isCloudBacked]);

  // Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        setIsLoadingProjects(true);
        try {
          const list = await fetchUserProjects(nextUser.uid);
          setCloudProjects(list);
          if (list.length > 0 && !hasLoadedInitialCloudRef.current) {
            hasLoadedInitialCloudRef.current = true;
            const first = list[0];
            const els = await fetchProjectElements(first.id, nextUser.uid);
            setProject(first);
            setElements(els);
            setIsCloudBacked(true);
            setHasUnsavedChanges(false);
            setPastHistory([]);
            setFutureHistory([]);
            setSelectedId(null);
          }
        } catch (err) {
          console.error('Gagal memuat daftar proyek:', err);
        } finally {
          setIsLoadingProjects(false);
        }
      } else {
        hasLoadedInitialCloudRef.current = false;
        clearCachedDriveAccessToken();
        setDriveAccessToken(null);
        setDriveFiles([]);
        setActiveDriveFile(null);
        setCloudProjects([]);
        setIsCloudBacked(false);
      }
    });
    return unsub;
  }, []);

  const refreshDriveFilesWithToken = useCallback(async (token: string) => {
    setIsLoadingDrive(true);
    setDriveError(null);
    setDriveActivationUrl(null);
    try {
      const files = await listDriveSiteplans(token);
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof DriveUnauthorizedError) {
        clearCachedDriveAccessToken();
        setDriveAccessToken(null);
        setDriveError(err.message);
      } else if (err instanceof DriveApiDisabledError) {
        setDriveError(err.message);
        setDriveActivationUrl(err.activationUrl);
      } else {
        setDriveError(
          err instanceof Error ? err.message : 'Gagal memuat daftar file Google Drive.'
        );
      }
    } finally {
      setIsLoadingDrive(false);
    }
  }, []);

  const handleSignInAndDrive = useCallback(async (): Promise<string | null> => {
    try {
      const res = await signInWithGoogleAndDrive();
      if (res.accessToken) {
        setDriveAccessToken(res.accessToken);
        refreshDriveFilesWithToken(res.accessToken);
        showToast('Terhubung ke akun Google & Google Drive.');
      } else {
        showToast('Berhasil masuk dengan Google.');
      }
      return res.accessToken;
    } catch (err) {
      console.error('Login failed:', err);
      showToast('Login Google dibatalkan atau gagal.');
      return null;
    }
  }, [refreshDriveFilesWithToken, showToast]);

  const handleSignOut = async () => {
    try {
      clearCachedDriveAccessToken();
      setDriveAccessToken(null);
      setDriveFiles([]);
      setActiveDriveFile(null);
      await signOut(auth);
      showToast('Anda telah keluar dari akun.');
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  // Flush pending Firebase edits
  const flushCloudChanges = useCallback(async () => {
    if (!user || !isCloudBacked) return;
    const queuedElements = Array.from(pendingElementSavesRef.current.values());
    const shouldSaveProject = pendingProjectSaveRef.current;
    if (queuedElements.length === 0 && !shouldSaveProject) return;

    pendingElementSavesRef.current.clear();
    pendingProjectSaveRef.current = false;
    setIsSaving(true);
    try {
      if (shouldSaveProject) {
        await updateProjectMeta(project.id, user.uid, project);
      }
      for (const item of queuedElements) {
        await saveElementToCloud(project.id, user.uid, item.el, item.isNew);
      }
      setHasUnsavedChanges(false);
    } catch (err) {
      console.error('Gagal menyinkronkan ke Firebase:', err);
      showToast('Gagal menyinkronkan perubahan ke Firebase.');
    } finally {
      setIsSaving(false);
    }
  }, [user, isCloudBacked, project, showToast]);

  const scheduleCloudFlush = useCallback(() => {
    setHasUnsavedChanges(true);
    if (!user || !isCloudBacked) return;
    if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = window.setTimeout(() => {
      flushCloudChanges();
    }, 1500);
  }, [user, isCloudBacked, flushCloudChanges]);

  const pushHistory = useCallback((snapshot: SiteElement[]) => {
    setPastHistory((prev) => [...prev.slice(-39), snapshot]);
    setFutureHistory([]);
  }, []);

  const handleUndo = useCallback(() => {
    setPastHistory((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setFutureHistory((fut) => [elements, ...fut.slice(0, 39)]);
      setElements(previous);
      if (user && isCloudBacked) {
        previous.forEach((el) =>
          pendingElementSavesRef.current.set(el.id, { el, isNew: true })
        );
        scheduleCloudFlush();
      }
      return prev.slice(0, -1);
    });
  }, [elements, user, isCloudBacked, scheduleCloudFlush]);

  const handleRedo = useCallback(() => {
    setFutureHistory((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPastHistory((past) => [...past.slice(-39), elements]);
      setElements(next);
      if (user && isCloudBacked) {
        next.forEach((el) =>
          pendingElementSavesRef.current.set(el.id, { el, isNew: true })
        );
        scheduleCloudFlush();
      }
      return prev.slice(1);
    });
  }, [elements, user, isCloudBacked, scheduleCloudFlush]);

  const handleSaveToFirebase = async () => {
    if (!user) {
      await handleSignInAndDrive();
      return;
    }
    setIsSaving(true);
    try {
      if (!isCloudBacked) {
        const result = await createProjectWithElements(user.uid, project, elements);
        setProject(result.project);
        setElements(result.elements);
        setCloudProjects((prev) => [result.project, ...prev]);
        setIsCloudBacked(true);
        setHasUnsavedChanges(false);
        pendingElementSavesRef.current.clear();
        pendingProjectSaveRef.current = false;
        showToast('Proyek renovasi sekolah disimpan ke Firebase Firestore.');
      } else {
        await updateProjectMeta(project.id, user.uid, project);
        await batchSaveElementsToCloud(project.id, user.uid, elements);
        pendingElementSavesRef.current.clear();
        pendingProjectSaveRef.current = false;
        setHasUnsavedChanges(false);
        setCloudProjects((prev) =>
          prev.map((p) => (p.id === project.id ? { ...project } : p))
        );
        showToast('Perubahan proyek disimpan ke Firebase Firestore.');
      }
    } catch (err) {
      console.error('Save Firebase error:', err);
      showToast('Gagal menyimpan proyek ke Firebase.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNewToDrive = async () => {
    let token = driveAccessToken;
    if (!token) {
      token = await handleSignInAndDrive();
      if (!token) return;
    }
    setIsSaving(true);
    setDriveError(null);
    setDriveActivationUrl(null);
    try {
      const savedFile = await saveSiteplanToDrive(token, project, elements);
      setActiveDriveFile(savedFile);
      setDriveFiles((prev) => [savedFile, ...prev.filter((f) => f.id !== savedFile.id)]);
      setHasUnsavedChanges(false);
      showToast(`Siteplan "${savedFile.name}" berhasil disimpan ke Google Drive.`);
    } catch (err) {
      if (err instanceof DriveUnauthorizedError) {
        clearCachedDriveAccessToken();
        setDriveAccessToken(null);
        setDriveError(err.message);
        showToast(err.message);
      } else if (err instanceof DriveApiDisabledError) {
        setDriveError(err.message);
        setDriveActivationUrl(err.activationUrl);
        setActiveTab('projects');
        showToast('Google Drive API belum aktif pada proyek Cloud Anda.');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Gagal menyimpan ke Google Drive.'
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenDriveFile = async (file: DriveSiteplanFile) => {
    let token = driveAccessToken;
    if (!token) {
      token = await handleSignInAndDrive();
      if (!token) return;
    }
    setIsLoadingDrive(true);
    try {
      const loaded = await loadSiteplanFromDrive(token, file.id);
      setProject(loaded.project);
      setElements(
        loaded.elements.map((el) => ({
          ...el,
          status: normalizeRenovationStatus(String(el.status ?? 'Belum Dimulai')),
          buildingCondition:
            el.buildingCondition ?? (isRenovationUnit(el.category) ? 'Baik' : '-'),
        }))
      );
      setActiveDriveFile(file);
      setIsCloudBacked(false);
      setHasUnsavedChanges(false);
      setSelectedId(null);
      setPastHistory([]);
      setFutureHistory([]);
      setActiveTab('canvas');
      showToast(`File "${file.name}" dibuka dari Google Drive.`);
    } catch (err) {
      if (err instanceof DriveUnauthorizedError) {
        clearCachedDriveAccessToken();
        setDriveAccessToken(null);
        setDriveError(err.message);
        showToast(err.message);
      } else if (err instanceof DriveApiDisabledError) {
        setDriveError(err.message);
        setDriveActivationUrl(err.activationUrl);
        setActiveTab('projects');
        showToast('Google Drive API belum aktif pada proyek Cloud Anda.');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Gagal membuka file dari Google Drive.'
        );
      }
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirm) return;
    setIsConfirmProcessing(true);

    try {
      if (pendingConfirm.kind === 'overwrite_drive') {
        let token = driveAccessToken;
        if (!token) {
          token = await handleSignInAndDrive();
          if (!token) return;
        }
        const updated = await saveSiteplanToDrive(
          token,
          project,
          elements,
          pendingConfirm.file.id
        );
        setActiveDriveFile(updated);
        setDriveFiles((prev) => [
          updated,
          ...prev.filter((f) => f.id !== updated.id),
        ]);
        setHasUnsavedChanges(false);
        showToast(`File "${updated.name}" berhasil diperbarui di Google Drive.`);
      } else if (pendingConfirm.kind === 'delete_drive') {
        let token = driveAccessToken;
        if (!token) {
          token = await handleSignInAndDrive();
          if (!token) return;
        }
        await deleteDriveSiteplan(token, pendingConfirm.file.id);
        setDriveFiles((prev) =>
          prev.filter((f) => f.id !== pendingConfirm.file.id)
        );
        if (activeDriveFile?.id === pendingConfirm.file.id) {
          setActiveDriveFile(null);
        }
        showToast(`File "${pendingConfirm.file.name}" dihapus dari Google Drive.`);
      } else if (pendingConfirm.kind === 'delete_firebase') {
        if (!user) return;
        const projId = pendingConfirm.project.id;
        const els =
          projId === project.id && isCloudBacked
            ? elements
            : await fetchProjectElements(projId, user.uid);
        await deleteProjectCascade(
          projId,
          els.map((e) => e.id)
        );
        const remaining = cloudProjects.filter((p) => p.id !== projId);
        setCloudProjects(remaining);

        if (isCloudBacked && projId === project.id) {
          if (remaining.length > 0) {
            const nextProj = remaining[0];
            const nextEls = await fetchProjectElements(nextProj.id, user.uid);
            setProject(nextProj);
            setElements(nextEls);
            setIsCloudBacked(true);
          } else {
            const starter = createStarterTemplate();
            setProject(starter.project);
            setElements(starter.elements);
            setIsCloudBacked(false);
          }
          setSelectedId(null);
        }
        showToast(`Proyek "${pendingConfirm.project.name}" dihapus dari Firebase.`);
      }
      setPendingConfirm(null);
    } catch (err) {
      if (err instanceof DriveUnauthorizedError) {
        clearCachedDriveAccessToken();
        setDriveAccessToken(null);
        setDriveError(err.message);
        showToast(err.message);
      } else if (err instanceof DriveApiDisabledError) {
        setDriveError(err.message);
        setDriveActivationUrl(err.activationUrl);
        setPendingConfirm(null);
        setActiveTab('projects');
        showToast('Google Drive API belum aktif pada proyek Cloud Anda.');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Operasi gagal dijalankan.'
        );
      }
    } finally {
      setIsConfirmProcessing(false);
    }
  };

  // JSON Backup Export & Import
  const handleExportJson = () => {
    const payload: SiteplanBackupPayload = {
      format: 'kavlingstudio/v1',
      exportedAt: new Date().toISOString(),
      project,
      elements,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}.kavlingstudio.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File backup .kavlingstudio.json diunduh.');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SiteplanBackupPayload>;
      if (!parsed?.project || !Array.isArray(parsed?.elements)) {
        showToast('Format file JSON tidak valid.');
        return;
      }
      setProject(parsed.project);
      setElements(
        parsed.elements.map((el) => ({
          ...el,
          status: normalizeRenovationStatus(String(el.status ?? 'Belum Dimulai')),
          buildingCondition:
            el.buildingCondition ?? (isRenovationUnit(el.category) ? 'Baik' : '-'),
        }))
      );
      setIsCloudBacked(false);
      setActiveDriveFile(null);
      setHasUnsavedChanges(true);
      setSelectedId(null);
      setPastHistory([]);
      setFutureHistory([]);
      setActiveTab('canvas');
      showToast(`File "${file.name}" berhasil dimuat ke kanvas.`);
    } catch {
      showToast('Gagal membaca file JSON.');
    }
  };

  const generateNextCode = useCallback(
    (prefix: string) => {
      const existingCodes = new Set(elements.map((e) => e.code.toUpperCase()));
      let idx = 1;
      while (idx < 999) {
        const candidate = `${prefix}${String(idx).padStart(2, '0')}`;
        if (!existingCodes.has(candidate.toUpperCase())) return candidate;
        idx++;
      }
      return `${prefix}${Date.now().toString().slice(-3)}`;
    },
    [elements]
  );

  const handleAddElementAt = useCallback(
    (template: PaletteItemTemplate, xMeters: number, yMeters: number) => {
      pushHistory(elements);
      const code = generateNextCode(template.codePrefix);
      const isUnit = isRenovationUnit(template.category);
      const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 1);

      const newEl: SiteElement = {
        id: generateSafeId('el'),
        projectId: project.id,
        ownerId: user?.uid || project.ownerId,
        category: template.category,
        code,
        label: isUnit ? `${template.title} (${code})` : template.title,
        block: template.defaultBlock,
        x: Math.round(xMeters * 10) / 10,
        y: Math.round(yMeters * 10) / 10,
        width: template.defaultWidth,
        height: template.defaultHeight,
        rotation: 0,
        landArea: Math.round(template.defaultWidth * template.defaultHeight * 10) / 10,
        buildingArea: template.defaultBuildingArea,
        unitType: template.defaultUnitType,
        facing: isUnit ? 'Utara' : '-',
        status: template.defaultStatus,
        buildingCondition: template.defaultCondition,
        price: template.defaultPrice,
        downPayment: 0,
        buyerName: '',
        buyerPhone: '',
        notes: '',
        zIndex:
          template.category === 'pagar' || template.category === 'gerbang'
            ? Math.max(6, maxZ)
            : isUnit
              ? Math.max(4, maxZ)
              : template.category === 'jalan_koridor'
                ? 1
                : 2,
      };

      setElements((prev) => [...prev, newEl]);
      setSelectedId(newEl.id);

      if (user && isCloudBacked) {
        pendingElementSavesRef.current.set(newEl.id, { el: newEl, isNew: true });
      }
      scheduleCloudFlush();
    },
    [
      elements,
      project.id,
      project.ownerId,
      user,
      isCloudBacked,
      generateNextCode,
      pushHistory,
      scheduleCloudFlush,
    ]
  );

  const handleAddTemplateCenter = useCallback(
    (template: PaletteItemTemplate) => {
      const centerX = Math.max(
        2,
        Math.round((project.canvasWidthMeters / 2 - template.defaultWidth / 2) * 2) / 2
      );
      const centerY = Math.max(
        2,
        Math.round((project.canvasHeightMeters / 2 - template.defaultHeight / 2) * 2) / 2
      );
      handleAddElementAt(template, centerX, centerY);
    },
    [project.canvasWidthMeters, project.canvasHeightMeters, handleAddElementAt]
  );

  const handleUpdateElement = useCallback(
    (id: string, updates: Partial<SiteElement>) => {
      pushHistory(elements);
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== id) return el;
          const updated = { ...el, ...updates };
          if (user && isCloudBacked) {
            pendingElementSavesRef.current.set(id, { el: updated, isNew: false });
          }
          return updated;
        })
      );
      scheduleCloudFlush();
    },
    [elements, user, isCloudBacked, pushHistory, scheduleCloudFlush]
  );

  const handleUpdateProject = useCallback(
    (
      updates: Partial<
        Pick<
          SiteplanProject,
          'name' | 'location' | 'scaleMetersPerGrid' | 'canvasWidthMeters' | 'canvasHeightMeters'
        >
      >
    ) => {
      setProject((prev) => ({ ...prev, ...updates }));
      if (user && isCloudBacked) {
        pendingProjectSaveRef.current = true;
      }
      scheduleCloudFlush();
    },
    [user, isCloudBacked, scheduleCloudFlush]
  );

  const handleDeleteElement = useCallback(
    async (id: string) => {
      pushHistory(elements);
      setElements((prev) => prev.filter((el) => el.id !== id));
      if (selectedId === id) setSelectedId(null);

      if (user && isCloudBacked) {
        pendingElementSavesRef.current.delete(id);
        try {
          await deleteElementFromCloud(project.id, id);
        } catch (err) {
          console.error('Delete element failed:', err);
        }
      } else {
        setHasUnsavedChanges(true);
      }
    },
    [elements, selectedId, user, isCloudBacked, project.id, pushHistory]
  );

  const handleDuplicateElement = useCallback(
    (id: string) => {
      const source = elements.find((e) => e.id === id);
      if (!source) return;
      pushHistory(elements);

      const prefixMatch = source.code.match(/^([A-Za-z-]+)/);
      const prefix = prefixMatch ? prefixMatch[1] : 'EL-';
      const nextCode = generateNextCode(prefix);

      const copy: SiteElement = {
        ...source,
        id: generateSafeId('el'),
        code: nextCode,
        label: isRenovationUnit(source.category)
          ? `${getCategoryLabel(source.category)} (${nextCode})`
          : source.label,
        x: Math.round((source.x + source.width + 0.5) * 10) / 10,
        y: source.y,
        status: isRenovationUnit(source.category) ? 'Belum Dimulai' : source.status,
        buyerName: '',
        buyerPhone: '',
        downPayment: 0,
      };

      setElements((prev) => [...prev, copy]);
      setSelectedId(copy.id);

      if (user && isCloudBacked) {
        pendingElementSavesRef.current.set(copy.id, { el: copy, isNew: true });
      }
      scheduleCloudFlush();
    },
    [elements, generateNextCode, pushHistory, user, isCloudBacked, scheduleCloudFlush]
  );

  const handleBringForward = useCallback(
    (id: string) => {
      const maxZ = elements.reduce((m, e) => Math.max(m, e.zIndex), 1);
      handleUpdateElement(id, { zIndex: maxZ + 1 });
    },
    [elements, handleUpdateElement]
  );

  const handleSendBackward = useCallback(
    (id: string) => {
      handleUpdateElement(id, { zIndex: 1 });
    },
    [handleUpdateElement]
  );

  const handleGenerateBatch = useCallback(
    async (config: BatchPlotConfig) => {
      pushHistory(elements);
      const created: SiteElement[] = [];

      for (let i = 0; i < config.count; i++) {
        const num = config.startNumber + i;
        const code = `${config.prefix}${String(num).padStart(2, '0')}`;
        const x =
          config.direction === 'horizontal'
            ? config.startX + i * (config.width + config.gap)
            : config.startX;
        const y =
          config.direction === 'vertical'
            ? config.startY + i * (config.height + config.gap)
            : config.startY;

        created.push({
          id: generateSafeId('el'),
          projectId: project.id,
          ownerId: user?.uid || project.ownerId,
          category: config.category,
          code,
          label: `${getCategoryLabel(config.category)} (${code})`,
          block: config.block,
          x: Math.round(x * 10) / 10,
          y: Math.round(y * 10) / 10,
          width: config.width,
          height: config.height,
          rotation: 0,
          landArea: Math.round(config.width * config.height * 10) / 10,
          buildingArea:
            config.category === 'pagar'
              ? Math.round(Math.max(config.width, config.height) * 10) / 10
              : Math.round(config.width * config.height * 10) / 10,
          unitType: config.unitType,
          facing: config.facing,
          status: 'Belum Dimulai',
          buildingCondition: config.condition,
          price: config.price,
          downPayment: 0,
          buyerName: '',
          buyerPhone: '',
          notes: '',
          zIndex: config.category === 'pagar' ? 6 : 4,
        });
      }

      setElements((prev) => [...prev, ...created]);
      if (created[0]) setSelectedId(created[0].id);

      if (user && isCloudBacked) {
        try {
          await batchSaveElementsToCloud(project.id, user.uid, created);
          showToast(`${created.length} unit baru berhasil ditambahkan ke siteplan sekolah.`);
        } catch (err) {
          console.error('Batch save error:', err);
          showToast('Gagal menyimpan deret unit ke Firebase.');
        }
      } else {
        setHasUnsavedChanges(true);
        showToast(`${created.length} unit baru berhasil ditambahkan ke kanvas.`);
      }
    },
    [elements, project.id, project.ownerId, user, isCloudBacked, pushHistory, showToast]
  );

  // Firebase Project Management Handlers
  const handleSelectCloudProject = async (projectId: string) => {
    if (!user) return;
    const target = cloudProjects.find((p) => p.id === projectId);
    if (!target) return;
    setIsLoadingProjects(true);
    try {
      const els = await fetchProjectElements(target.id, user.uid);
      setProject(target);
      setElements(els);
      setIsCloudBacked(true);
      setActiveDriveFile(null);
      setHasUnsavedChanges(false);
      setSelectedId(null);
      setPastHistory([]);
      setFutureHistory([]);
      setActiveTab('canvas');
    } catch (err) {
      console.error('Failed to open project:', err);
      showToast('Gagal membuka proyek dari Firebase.');
    } finally {
      setIsLoadingProjects(false);
    }
  };

  const handleCreateBlankProject = async (name: string, location: string) => {
    const newProj: SiteplanProject = {
      id: generateSafeId('proj'),
      ownerId: user?.uid || 'local_guest',
      name,
      location,
      scaleMetersPerGrid: 1,
      canvasWidthMeters: 100,
      canvasHeightMeters: 70,
    };

    if (user) {
      setIsSaving(true);
      try {
        const res = await createProjectWithElements(user.uid, newProj, []);
        setProject(res.project);
        setElements([]);
        setCloudProjects((prev) => [res.project, ...prev]);
        setIsCloudBacked(true);
        setActiveDriveFile(null);
        setHasUnsavedChanges(false);
        setSelectedId(null);
        setPastHistory([]);
        setFutureHistory([]);
        setActiveTab('canvas');
        showToast(`Proyek "${name}" dibuat dan disimpan ke Firebase.`);
      } catch (err) {
        console.error('Create blank project error:', err);
        showToast('Gagal membuat proyek di Firebase.');
      } finally {
        setIsSaving(false);
      }
    } else {
      setProject(newProj);
      setElements([]);
      setIsCloudBacked(false);
      setActiveDriveFile(null);
      setHasUnsavedChanges(true);
      setSelectedId(null);
      setPastHistory([]);
      setFutureHistory([]);
      setActiveTab('canvas');
      showToast(`Kanvas baru "${name}" siap dirancang.`);
    }
  };

  const handleCreateFromTemplate = async () => {
    const starter = createStarterTemplate(
      generateSafeId('proj'),
      user?.uid || 'local_guest'
    );
    setProject(starter.project);
    setElements(starter.elements);
    setIsCloudBacked(false);
    setActiveDriveFile(null);
    setHasUnsavedChanges(true);
    setSelectedId(null);
    setPastHistory([]);
    setFutureHistory([]);
    setActiveTab('canvas');
    showToast('Template Masterplan Renovasi SMPN 1 Harapan dimuat ke kanvas.');
  };

  const selectedElement = useMemo(
    () => elements.find((e) => e.id === selectedId) || null,
    [elements, selectedId]
  );

  const confirmDialogConfig = useMemo(() => {
    if (!pendingConfirm) return null;
    if (pendingConfirm.kind === 'overwrite_drive') {
      return {
        title: 'Perbarui File Google Drive?',
        description: `Tindakan ini akan menimpa isi file "${pendingConfirm.file.name}" di Google Drive Anda dengan siteplan renovasi sekolah serta data bangunan dan pagar yang sedang dibuka saat ini.`,
        confirmLabel: 'Perbarui File',
        variant: 'primary' as const,
      };
    }
    if (pendingConfirm.kind === 'delete_drive') {
      return {
        title: 'Hapus File dari Google Drive?',
        description: `Apakah Anda yakin ingin menghapus file "${pendingConfirm.file.name}" dari Google Drive? Tindakan ini tidak dapat dibatalkan.`,
        confirmLabel: 'Hapus File',
        variant: 'danger' as const,
      };
    }
    return {
      title: 'Hapus Proyek dari Firebase?',
      description: `Apakah Anda yakin ingin menghapus proyek "${pendingConfirm.project.name}" beserta seluruh data bangunan dan pagarnya dari Firebase Firestore?`,
      confirmLabel: 'Hapus Proyek',
      variant: 'danger' as const,
    };
  }, [pendingConfirm]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        user={user}
        authReady={authReady}
        isSaving={isSaving}
        hasUnsavedChanges={hasUnsavedChanges || (!isCloudBacked && !activeDriveFile)}
        onSignIn={handleSignInAndDrive}
        onSignOut={handleSignOut}
        onSaveToCloud={() => setIsSaveModalOpen(true)}
      />

      {activeTab === 'canvas' && (
        <main className="flex-1 flex min-h-0 overflow-hidden">
          <PaletteSidebar
            onAddTemplate={handleAddTemplateCenter}
            onOpenBatchModal={() => setIsBatchModalOpen(true)}
          />
          <SiteplanCanvas
            project={project}
            elements={elements}
            selectedId={selectedId}
            onSelectElement={setSelectedId}
            onDropNewElement={handleAddElementAt}
            onCommitElementGeometry={handleUpdateElement}
            canUndo={pastHistory.length > 0}
            canRedo={futureHistory.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onDeleteSelected={() => {
              if (selectedId) handleDeleteElement(selectedId);
            }}
            onDuplicateSelected={() => {
              if (selectedId) handleDuplicateElement(selectedId);
            }}
          />
          <InspectorPanel
            project={project}
            elements={elements}
            selectedElement={selectedElement}
            onUpdateElement={handleUpdateElement}
            onUpdateProject={handleUpdateProject}
            onDuplicateElement={handleDuplicateElement}
            onDeleteElement={handleDeleteElement}
            onBringForward={handleBringForward}
            onSendBackward={handleSendBackward}
          />
        </main>
      )}

      {activeTab === 'table' && (
        <KavlingTableView
          project={project}
          elements={elements}
          onUpdateElement={handleUpdateElement}
          onDeleteElement={handleDeleteElement}
          onInspectOnCanvas={(id) => {
            setSelectedId(id);
            setActiveTab('canvas');
          }}
          onOpenBatchModal={() => setIsBatchModalOpen(true)}
        />
      )}

      {activeTab === 'summary' && (
        <SummaryView project={project} elements={elements} />
      )}

      {activeTab === 'projects' && (
        <ProjectsView
          user={user}
          projects={cloudProjects}
          activeProjectId={project.id}
          isCloudBacked={isCloudBacked}
          activeDriveFile={activeDriveFile}
          isLoadingProjects={isLoadingProjects}
          driveAccessToken={driveAccessToken}
          driveFiles={driveFiles}
          isLoadingDrive={isLoadingDrive}
          driveError={driveError}
          driveActivationUrl={driveActivationUrl}
          onSignIn={handleSignInAndDrive}
          onConnectDrive={handleSignInAndDrive}
          onRefreshDrive={() => {
            if (driveAccessToken) refreshDriveFilesWithToken(driveAccessToken);
          }}
          onSaveCurrentToFirebase={handleSaveToFirebase}
          onSaveCurrentToDriveNew={handleSaveNewToDrive}
          onUpdateDriveFile={(file) =>
            setPendingConfirm({ kind: 'overwrite_drive', file })
          }
          onOpenDriveFile={handleOpenDriveFile}
          onDeleteDriveFile={(file) =>
            setPendingConfirm({ kind: 'delete_drive', file })
          }
          onSelectProject={handleSelectCloudProject}
          onCreateBlankProject={handleCreateBlankProject}
          onCreateFromTemplate={handleCreateFromTemplate}
          onDeleteProject={(proj) =>
            setPendingConfirm({ kind: 'delete_firebase', project: proj })
          }
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
        />
      )}

      <BatchPlotModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        onGenerate={handleGenerateBatch}
      />

      <SaveDestinationModal
        isOpen={isSaveModalOpen}
        projectName={project.name}
        isFirebaseLinked={isCloudBacked}
        driveFileName={activeDriveFile?.name ?? null}
        hasDriveToken={Boolean(driveAccessToken)}
        isSaving={isSaving}
        onClose={() => setIsSaveModalOpen(false)}
        onSaveFirebase={handleSaveToFirebase}
        onSaveDriveNew={handleSaveNewToDrive}
        onSaveDriveOverwrite={() => {
          if (activeDriveFile) {
            setPendingConfirm({ kind: 'overwrite_drive', file: activeDriveFile });
          }
        }}
      />

      <ConfirmModal
        isOpen={Boolean(confirmDialogConfig)}
        title={confirmDialogConfig?.title || ''}
        description={confirmDialogConfig?.description || ''}
        confirmLabel={confirmDialogConfig?.confirmLabel || 'Konfirmasi'}
        variant={confirmDialogConfig?.variant || 'danger'}
        isProcessing={isConfirmProcessing}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={handleConfirmAction}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-md border border-slate-800"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
