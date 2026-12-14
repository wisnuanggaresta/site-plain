import { SiteElement, SiteplanProject } from '../types/siteplan';

export interface DriveSiteplanFile {
  id: string;
  name: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

export interface SiteplanBackupPayload {
  format: 'kavlingstudio/v1';
  exportedAt: string;
  project: SiteplanProject;
  elements: SiteElement[];
}

export class DriveUnauthorizedError extends Error {
  constructor(message = 'Sesi Google Drive berakhir. Silakan hubungkan ulang.') {
    super(message);
    this.name = 'DriveUnauthorizedError';
  }
}

export class DriveApiDisabledError extends Error {
  activationUrl: string;
  projectNumber?: string;

  constructor(message: string, activationUrl: string, projectNumber?: string) {
    super(message);
    this.name = 'DriveApiDisabledError';
    this.activationUrl = activationUrl;
    this.projectNumber = projectNumber;
  }
}

const FILE_SUFFIX = '.kavlingstudio.json';

function buildSafeFileName(projectName: string): string {
  const cleaned = projectName
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ');
  const base = cleaned || 'Proyek-Siteplan';
  return base.endsWith(FILE_SUFFIX) ? base : `${base}${FILE_SUFFIX}`;
}

interface GoogleApiErrorDetail {
  reason?: string;
  metadata?: {
    activationUrl?: string;
    containerInfo?: string;
    service?: string;
  };
  links?: { url?: string }[];
}

interface GoogleApiErrorPayload {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    errors?: { reason?: string; message?: string }[];
    details?: GoogleApiErrorDetail[];
  };
}

async function throwParsedDriveError(res: Response, fallbackPrefix: string): Promise<never> {
  if (res.status === 401) {
    throw new DriveUnauthorizedError();
  }

  const errText = await res.text();
  try {
    const parsed = JSON.parse(errText) as GoogleApiErrorPayload;
    const apiErr = parsed?.error;
    const details = Array.isArray(apiErr?.details) ? apiErr.details : [];
    const errorsList = Array.isArray(apiErr?.errors) ? apiErr.errors : [];

    const isServiceDisabled =
      details.some((d) => d.reason === 'SERVICE_DISABLED') ||
      errorsList.some((e) => e.reason === 'accessNotConfigured') ||
      Boolean(apiErr?.message?.includes('has not been used in project'));

    if (isServiceDisabled) {
      const detailWithUrl = details.find((d) => d.metadata?.activationUrl);
      const helpLink = details.find((d) => d.links?.[0]?.url)?.links?.[0]?.url;
      const projectNumber = detailWithUrl?.metadata?.containerInfo;
      const activationUrl =
        detailWithUrl?.metadata?.activationUrl ||
        helpLink ||
        'https://console.cloud.google.com/apis/library/drive.googleapis.com';

      throw new DriveApiDisabledError(
        `Google Drive API belum diaktifkan pada proyek Google Cloud${
          projectNumber ? ` (${projectNumber})` : ''
        }. Aktifkan terlebih dahulu di Google Cloud Console lalu coba lagi.`,
        activationUrl,
        projectNumber
      );
    }

    const isInsufficientScope =
      errorsList.some(
        (e) =>
          e.reason === 'insufficientPermissions' ||
          e.reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT'
      ) || Boolean(apiErr?.message?.toLowerCase().includes('insufficient'));

    if (res.status === 403 && isInsufficientScope) {
      throw new DriveUnauthorizedError(
        'Izin akses Google Drive belum diberikan. Silakan masuk ulang dan centang izin Google Drive.'
      );
    }

    if (apiErr?.message) {
      throw new Error(`${fallbackPrefix}: ${apiErr.message}`);
    }
  } catch (inner) {
    if (inner instanceof DriveApiDisabledError || inner instanceof DriveUnauthorizedError) {
      throw inner;
    }
    if (inner instanceof Error && inner.message.startsWith(fallbackPrefix)) {
      throw inner;
    }
  }

  throw new Error(`${fallbackPrefix} (HTTP ${res.status}).`);
}

export async function listDriveSiteplans(
  accessToken: string
): Promise<DriveSiteplanFile[]> {
  const params = new URLSearchParams({
    q: `name contains '${FILE_SUFFIX}' and trashed = false`,
    fields: 'files(id, name, modifiedTime, size, webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '50',
  });

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    await throwParsedDriveError(res, 'Gagal memuat file dari Google Drive');
  }

  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export async function saveSiteplanToDrive(
  accessToken: string,
  project: SiteplanProject,
  elements: SiteElement[],
  existingFileId?: string
): Promise<DriveSiteplanFile> {
  const payload: SiteplanBackupPayload = {
    format: 'kavlingstudio/v1',
    exportedAt: new Date().toISOString(),
    project,
    elements,
  };

  const metadata = {
    name: buildSafeFileName(project.name),
    mimeType: 'application/json',
    description: `Siteplan Sekolah: ${project.name}${
      project.location ? ` (${project.location})` : ''
    }`,
  };

  const boundary = `kavlingstudio_boundary_${Date.now()}`;
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`;

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        existingFileId
      )}?uploadType=multipart&fields=id,name,modifiedTime,size,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size,webViewLink';

  const res = await fetch(url, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    await throwParsedDriveError(res, 'Gagal menyimpan ke Google Drive');
  }

  return (await res.json()) as DriveSiteplanFile;
}

export async function loadSiteplanFromDrive(
  accessToken: string,
  fileId: string
): Promise<{ project: SiteplanProject; elements: SiteElement[] }> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok) {
    await throwParsedDriveError(res, 'Gagal mengunduh file dari Google Drive');
  }

  const parsed = (await res.json()) as Partial<SiteplanBackupPayload>;
  if (!parsed?.project || !Array.isArray(parsed?.elements)) {
    throw new Error('Format file siteplan di Google Drive tidak valid.');
  }

  return {
    project: parsed.project,
    elements: parsed.elements,
  };
}

export async function deleteDriveSiteplan(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!res.ok && res.status !== 204) {
    await throwParsedDriveError(res, 'Gagal menghapus file di Google Drive');
  }
}
