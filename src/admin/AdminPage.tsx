import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_SECTION_VISIBILITY,
  SEED_PROFILE,
  computeLiveStats,
  type CertificationItem,
  type CustomAskFaq,
  type MoreWorkItem,
  type ProfileSeed,
  type ProjectItem,
  type ProjectStatus,
  type SectionVisibility,
} from '../data/seed';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import { compressImageInBrowser } from '../lib/imageCompressor';
import {
  deleteCertification,
  deleteImageAsset,
  deleteProject,
  importSeedOnce,
  loadAdminData,
  resolveImageDataUrl,
  saveCertification,
  saveImageAsset,
  saveProject,
  saveSiteContent,
} from '../lib/portfolioService';
import { ThemeToggle } from '../components/ThemeToggle';

type AdminTab = 'content' | 'projects' | 'certifications' | 'backup';

type DeleteTarget =
  | { kind: 'project'; idx: number; label: string }
  | { kind: 'repo'; idx: number; label: string }
  | { kind: 'cert'; idx: number; label: string };

interface AdminPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onGoHome: () => void;
}

function formatSavedTime(iso: string | null): string {
  if (!iso) return 'Not saved yet';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Saved';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Saved';
  }
}

function formatAdminError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const msg = err.message.trim();
  if (msg.startsWith('{') && msg.endsWith('}')) {
    try {
      const parsed = JSON.parse(msg) as { error?: unknown; path?: unknown; operationType?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        const raw = parsed.error.trim();
        const pathLabel = typeof parsed.path === 'string' && parsed.path ? ` (${parsed.path})` : '';
        if (/permission|insufficient/i.test(raw)) {
          return `Save blocked by Firestore rules${pathLabel}. Check required fields, URLs (https://...), or sign-in status.`;
        }
        return `${raw}${pathLabel}`;
      }
    } catch {
      // Fall through to raw message
    }
  }
  return msg || fallback;
}

function isValidHttpOrAssetUrl(value?: string): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  return /^https?:\/\/.+/i.test(trimmed) || trimmed.startsWith('/assets/');
}

function isValidPathOrUrl(value?: string): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  return /^https?:\/\/.+/i.test(trimmed) || (trimmed.startsWith('/') && !trimmed.startsWith('//'));
}

function validateSiteContentForPublish(profile: ProfileSeed, stackCount: number): string | null {
  if (!profile.name.trim()) return 'Full Name is required before publishing.';
  if (profile.name.length > 120) return 'Full Name must be 120 characters or less.';
  if ((profile.preferredName || '').length > 80) return 'Preferred Name must be 80 characters or less.';
  if ((profile.role || '').length > 160) return 'Role must be 160 characters or less.';
  if ((profile.location || '').length > 120) return 'Location must be 120 characters or less.';
  if ((profile.status || '').length > 160) return 'Availability Status must be 160 characters or less.';
  if (!profile.headline.trim()) return 'Hero Headline is required before publishing.';
  if (profile.headline.length > 160) return 'Hero Headline must be 160 characters or less.';
  if ((profile.tagline || '').length > 200) return 'Hero Tagline must be 200 characters or less.';
  if (!profile.about.trim()) return 'About Me Copy is required before publishing.';
  if (profile.about.length > 1500) return 'About Me Copy must be 1500 characters or less.';
  const email = profile.email.trim();
  if (!email || email.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid Email Address before publishing.';
  }
  if (email.length > 160) return 'Email Address must be 160 characters or less.';
  if ((profile.whatsappNumber || '').length > 32) {
    return 'WhatsApp Number must be 32 characters or less.';
  }
  if (!isValidPathOrUrl(profile.cvUrl)) {
    return 'CV / Resume URL must start with https://, http://, or / (max 500 characters).';
  }
  if ((profile.seoTitle || '').length > 120) return 'Site <title> must be 120 characters or less.';
  if ((profile.seoDescription || '').length > 300) {
    return 'Meta Description must be 300 characters or less.';
  }
  if (!isValidPathOrUrl(profile.ogImageUrl)) {
    return 'Open Graph Preview Image URL must start with https://, http://, or / (max 500 characters).';
  }
  for (const link of profile.links) {
    if (!isValidHttpOrAssetUrl(link.href)) {
      return `${link.label || 'Social'} URL must start with https:// or http:// (max 500 characters).`;
    }
  }
  if (stackCount > 50) return 'Stack items cannot exceed 50 entries.';
  if (profile.experience.length > 20) return 'Experience items cannot exceed 20 entries.';
  if (profile.education.length > 20) return 'Education items cannot exceed 20 entries.';
  if (profile.community.length > 30) return 'Community items cannot exceed 30 entries.';
  if (profile.faqs.length > 30) return 'FAQs cannot exceed 30 entries.';
  if ((profile.customAskFaqs || []).length > 30) {
    return 'Custom Ask triggers cannot exceed 30 entries.';
  }
  if (profile.moreWork.length > 30) return 'Additional Repos cannot exceed 30 entries.';
  for (const repo of profile.moreWork) {
    if (!isValidHttpOrAssetUrl(repo.liveUrl)) {
      return `Repo "${repo.title || 'Untitled'}" Live URL must start with https:// or http://.`;
    }
    if (!isValidHttpOrAssetUrl(repo.codeUrl)) {
      return `Repo "${repo.title || 'Untitled'}" Code URL must start with https:// or http://.`;
    }
  }
  return null;
}

function validateProjectForSave(proj: ProjectItem): string | null {
  if (!proj.title.trim()) return 'Project title is required before saving.';
  if (proj.title.length > 120) return 'Project title must be 120 characters or less.';
  if ((proj.summary || '').length > 400) return 'Project summary must be 400 characters or less.';
  if ((proj.details || '').length > 2000) return 'Project details must be 2000 characters or less.';
  if ((proj.problem || '').length > 1000) return 'Case study Problem must be 1000 characters or less.';
  if ((proj.built || '').length > 1000) return 'Case study Built must be 1000 characters or less.';
  if ((proj.takeaway || '').length > 1000) return 'Case study Takeaway must be 1000 characters or less.';
  if (!isValidHttpOrAssetUrl(proj.liveUrl)) {
    return 'Project Live URL must start with https:// or http:// (max 500 characters).';
  }
  if (!isValidHttpOrAssetUrl(proj.codeUrl)) {
    return 'Project Code URL must start with https:// or http:// (max 500 characters).';
  }
  if (!isValidHttpOrAssetUrl(proj.imageUrl)) {
    return 'Project Screenshot URL must start with https://, http://, or /assets/ (max 500 characters).';
  }
  if ((proj.stack || []).length > 15) return 'Project stack tags cannot exceed 15 items.';
  return null;
}

function validateCertForSave(cert: CertificationItem): string | null {
  if (!cert.title.trim()) return 'Certificate title is required before saving.';
  if (cert.title.length > 180) return 'Certificate title must be 180 characters or less.';
  if ((cert.issuer || '').length > 160) return 'Certificate issuer must be 160 characters or less.';
  if ((cert.date || '').length > 80) return 'Certificate date must be 80 characters or less.';
  if (!isValidHttpOrAssetUrl(cert.verifyUrl)) {
    return 'Verification URL must start with https:// or http:// (max 500 characters).';
  }
  if (!isValidHttpOrAssetUrl(cert.imageUrl)) {
    return 'Certificate Image URL must start with https://, http://, or /assets/ (max 500 characters).';
  }
  return null;
}

export default function AdminPage({ isDark, onToggleTheme, onGoHome }: AdminPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('content');
  const [loading, setLoading] = useState(false);
  const [busyMessage, setBusyMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [siteDirty, setSiteDirty] = useState(false);
  const [dirtyProjectIds, setDirtyProjectIds] = useState<Record<string, true>>({});
  const [dirtyCertIds, setDirtyCertIds] = useState<Record<string, true>>({});
  const [isEmptyDb, setIsEmptyDb] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const dirty =
    siteDirty ||
    Object.keys(dirtyProjectIds).length > 0 ||
    Object.keys(dirtyCertIds).length > 0;

  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);

  const [site, setSite] = useState<ProfileSeed>(SEED_PROFILE);
  const [stackText, setStackText] = useState(SEED_PROFILE.stack.join(', '));
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [certs, setCerts] = useState<CertificationItem[]>([]);
  const [projectPreviews, setProjectPreviews] = useState<Record<string, string>>({});
  const [certPreviews, setCertPreviews] = useState<Record<string, string>>({});
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const isAuthorized = Boolean(
    user &&
      user.emailVerified &&
      (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  // Live computed stats preview right inside /admin
  const liveStats = useMemo(
    () =>
      computeLiveStats(
        site,
        !isEmptyDb || projects.length > 0 ? projects : undefined,
        !isEmptyDb || certs.length > 0 ? certs : undefined
      ),
    [site, projects, certs, isEmptyDb]
  );

  // Track auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // Dismiss any open modal via Escape
  useEffect(() => {
    if (!previewOpen && !confirmPublishOpen && !deleteTarget && !confirmLeaveOpen && !confirmSignOutOpen) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewOpen(false);
        setConfirmPublishOpen(false);
        setDeleteTarget(null);
        setConfirmLeaveOpen(false);
        setConfirmSignOutOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewOpen, confirmPublishOpen, deleteTarget, confirmLeaveOpen, confirmSignOutOpen]);

  const markSavedNow = () => {
    setLastSavedAt(new Date().toISOString());
  };

  const refreshData = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await loadAdminData();
      setSite(data.siteContent);
      setStackText(data.siteContent.stack.join(', '));
      setProjects(data.projects);
      setCerts(data.certifications);
      setIsEmptyDb(data.isEmptyDb);
      setLastSavedAt(data.lastSavedAt);
      setSiteDirty(false);
      setDirtyProjectIds({});
      setDirtyCertIds({});
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Failed to load data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAuthorized) {
      refreshData();
    }
  }, [authReady, isAuthorized]);

  // Resolve uploaded Firestore WebP thumbnails for projects in /admin
  const projectImageKey = projects.map((p) => `${p.id}:${p.imageId || ''}`).join('|');
  useEffect(() => {
    let cancelled = false;
    const toLoad = projects.filter((p) => p.imageId && !projectPreviews[p.imageId]);
    if (toLoad.length === 0) return;

    Promise.all(
      toLoad.map(async (p) => {
        const imgId = p.imageId as string;
        const dataUrl = await resolveImageDataUrl(imgId);
        return [imgId, dataUrl] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      setProjectPreviews((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [imgId, dataUrl] of entries) {
          if (dataUrl && next[imgId] !== dataUrl) {
            next[imgId] = dataUrl;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [projectImageKey]);

  // Resolve uploaded Firestore WebP thumbnails for certificates in /admin
  const certImageKey = certs.map((c) => `${c.id}:${c.imageId || ''}`).join('|');
  useEffect(() => {
    let cancelled = false;
    const toLoad = certs.filter((c) => c.imageId && !certPreviews[c.imageId]);
    if (toLoad.length === 0) return;

    Promise.all(
      toLoad.map(async (c) => {
        const imgId = c.imageId as string;
        const dataUrl = await resolveImageDataUrl(imgId);
        return [imgId, dataUrl] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      setCertPreviews((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [imgId, dataUrl] of entries) {
          if (dataUrl && next[imgId] !== dataUrl) {
            next[imgId] = dataUrl;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [certImageKey]);

  const handleSignIn = async () => {
    setErrorMessage('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Sign-in failed.'));
    }
  };

  const executeSignOut = async () => {
    setConfirmSignOutOpen(false);
    await signOut(auth);
    setSiteDirty(false);
    setDirtyProjectIds({});
    setDirtyCertIds({});
  };

  const handleSignOutClick = () => {
    if (dirty) {
      setConfirmSignOutOpen(true);
    } else {
      void executeSignOut();
    }
  };

  const handleImportSeed = async () => {
    setBusyMessage('Importing seed content…');
    setErrorMessage('');
    setStatusMessage('');
    try {
      const msg = await importSeedOnce();
      setStatusMessage(msg);
      await refreshData();
      markSavedNow();
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Seed import failed.'));
    } finally {
      setBusyMessage('');
    }
  };

  const openPublishConfirm = () => {
    setErrorMessage('');
    const cleanedStack = stackText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const validationError = validateSiteContentForPublish(site, cleanedStack.length);
    if (validationError) {
      setErrorMessage(validationError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setConfirmPublishOpen(true);
  };

  const handlePublishSiteContent = async () => {
    setConfirmPublishOpen(false);
    setErrorMessage('');
    setStatusMessage('');

    const cleanedStack = stackText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const nextSite: ProfileSeed = {
      ...site,
      stack: cleanedStack,
    };
    const validationError = validateSiteContentForPublish(nextSite, cleanedStack.length);
    if (validationError) {
      setErrorMessage(validationError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setBusyMessage('Publishing site content…');
    try {
      await saveSiteContent(nextSite);
      setSite(nextSite);
      setSiteDirty(false);
      setIsEmptyDb(false);
      markSavedNow();
      setStatusMessage('Published site content live.');
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Publish failed.'));
    } finally {
      setBusyMessage('');
    }
  };

  // Manual override toggle helper for About Me stats
  const updateStatOverride = (
    statKey: 'featured' | 'repos' | 'credentials' | 'year',
    patch: { manualOverride?: boolean; value?: number; detail?: string }
  ) => {
    const existingIdx = site.facts.findIndex((f) => f.key === statKey);
    const liveMatch = liveStats.find((s) => s.key === statKey);
    const nextFacts = [...site.facts];

    if (existingIdx >= 0) {
      nextFacts[existingIdx] = {
        ...nextFacts[existingIdx],
        key: statKey,
        manualOverride:
          patch.manualOverride !== undefined
            ? patch.manualOverride
            : nextFacts[existingIdx].manualOverride,
        value:
          patch.value !== undefined
            ? patch.value
            : nextFacts[existingIdx].value,
        detail:
          patch.detail !== undefined
            ? patch.detail
            : nextFacts[existingIdx].detail,
      };
    } else {
      nextFacts.push({
        key: statKey,
        value: patch.value ?? liveMatch?.autoValue ?? 0,
        suffix: '',
        label: liveMatch?.label ?? statKey,
        detail: patch.detail ?? liveMatch?.autoDetail ?? '',
        manualOverride: patch.manualOverride ?? false,
      });
    }
    updateSiteField('facts', nextFacts);
  };

  // Featured Project helpers
  const addProject = () => {
    const newProj: ProjectItem = {
      id: `proj-${Date.now().toString(36)}`,
      title: 'New Project',
      status: 'in development',
      summary: '',
      details: '',
      problem: '',
      built: '',
      takeaway: '',
      stack: [],
      liveUrl: '',
      codeUrl: '',
      imageId: '',
      imageUrl: '',
      featured: true,
      published: false,
      hidden: false,
      order: projects.length,
      previewKind: 'portal',
    };
    setProjects((prev) => [...prev, newProj]);
    setDirtyProjectIds((prev) => ({ ...prev, [newProj.id]: true }));
  };

  const duplicateProject = (idx: number) => {
    const source = projects[idx];
    if (!source) return;
    const cloned: ProjectItem = {
      ...source,
      id: `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${source.title || 'Project'} (Copy)`,
      stack: [...(source.stack || [])],
      // Do not share Firestore imageId blob between original and clone so deleting one won't affect the other
      imageId: '',
      published: false,
      hidden: false,
    };
    const shiftedIds = projects.slice(idx + 1).map((p) => p.id);
    setProjects((prev) => {
      const copy = [...prev];
      copy.splice(idx + 1, 0, cloned);
      return copy.map((p, i) => ({ ...p, order: i }));
    });
    setDirtyProjectIds((prev) => {
      const next = { ...prev, [cloned.id]: true as const };
      for (const id of shiftedIds) next[id] = true;
      return next;
    });
    setStatusMessage(
      source.imageId
        ? `Duplicated "${source.title}" as a draft. Re-upload an image if needed, then click Save project.`
        : `Duplicated "${source.title}" as a draft. Click Save project to store it.`
    );
  };

  const updateProjectField = <K extends keyof ProjectItem>(
    idx: number,
    key: K,
    value: ProjectItem[K]
  ) => {
    const targetId = projects[idx]?.id;
    setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, [key]: value } : p)));
    if (targetId) {
      setDirtyProjectIds((prev) => ({ ...prev, [targetId]: true }));
    }
  };

  const moveProject = (from: number, to: number) => {
    if (to < 0 || to >= projects.length || from === to) return;
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    const affectedIds = projects.slice(lo, hi + 1).map((p) => p.id);
    setProjects((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy.map((p, i) => ({ ...p, order: i }));
    });
    setDirtyProjectIds((prev) => {
      const next = { ...prev };
      for (const id of affectedIds) next[id] = true;
      return next;
    });
  };

  const handleSaveProject = async (idx: number) => {
    const proj = projects[idx];
    if (!proj) return;
    setErrorMessage('');
    setStatusMessage('');

    const validationError = validateProjectForSave(proj);
    if (validationError) {
      setErrorMessage(validationError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setBusyMessage(`Saving "${proj.title}"…`);
    try {
      await saveProject({ ...proj, order: idx });
      markSavedNow();
      setStatusMessage(`Saved project "${proj.title}".`);
      setDirtyProjectIds((prev) => {
        if (!prev[proj.id]) return prev;
        const next = { ...prev };
        delete next[proj.id];
        return next;
      });
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Failed to save project.'));
    } finally {
      setBusyMessage('');
    }
  };

  const handleProjectImageUpload = async (idx: number, file?: File) => {
    if (!file) return;
    const proj = projects[idx];
    setBusyMessage('Compressing project image (<200KB)…');
    setErrorMessage('');
    try {
      const compressed = await compressImageInBrowser(file, 'project');
      const imageId = await saveImageAsset(
        compressed,
        'project',
        Boolean(proj.published),
        proj.imageId
      );
      updateProjectField(idx, 'imageId', imageId);
      updateProjectField(idx, 'imageUrl', '');
      setProjectPreviews((prev) => ({ ...prev, [imageId]: compressed.dataUrl }));
      setStatusMessage(
        `Uploaded compressed image (${Math.round(compressed.byteSize / 1024)} KB). Click Save project to link it.`
      );
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Image upload failed.'));
    } finally {
      setBusyMessage('');
    }
  };

  const handleRemoveProjectImage = async (idx: number) => {
    const proj = projects[idx];
    if (!proj) return;
    const oldImageId = proj.imageId || '';
    const updatedProj: ProjectItem = {
      ...proj,
      imageId: '',
      imageUrl: '',
      order: idx,
    };
    const validationError = validateProjectForSave(updatedProj);
    if (validationError) {
      setErrorMessage(validationError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setBusyMessage(`Removing image from "${proj.title}"…`);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await saveProject(updatedProj);
      const stillReferenced = projects.some(
        (p, i) => i !== idx && p.imageId && p.imageId === oldImageId
      );
      if (oldImageId && !stillReferenced) {
        await deleteImageAsset(oldImageId);
      }
      setProjects((prev) =>
        prev.map((p, i) => (i === idx ? { ...p, imageId: '', imageUrl: '' } : p))
      );
      if (oldImageId) {
        setProjectPreviews((prev) => {
          const next = { ...prev };
          delete next[oldImageId];
          return next;
        });
      }
      setDirtyProjectIds((prev) => {
        if (!prev[proj.id]) return prev;
        const next = { ...prev };
        delete next[proj.id];
        return next;
      });
      markSavedNow();
      setStatusMessage(
        `Removed image from "${proj.title}". The public card now falls back to its schematic preview.`
      );
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Failed to remove project image.'));
    } finally {
      setBusyMessage('');
    }
  };

  // Additional Repos (moreWork) helpers
  const addMoreWork = () => {
    const newRepo: MoreWorkItem = {
      id: `repo-${Date.now().toString(36)}`,
      title: 'New Repository',
      summary: '',
      liveUrl: '',
      codeUrl: '',
      published: false,
    };
    updateSiteField('moreWork', [...site.moreWork, newRepo]);
  };

  const updateMoreWorkField = <K extends keyof MoreWorkItem>(
    idx: number,
    key: K,
    value: MoreWorkItem[K]
  ) => {
    const next = site.moreWork.map((r, i) => (i === idx ? { ...r, [key]: value } : r));
    updateSiteField('moreWork', next);
  };

  // Certification helpers
  const addCert = () => {
    const newCert: CertificationItem = {
      id: `cert-${Date.now().toString(36)}`,
      title: 'New Certificate',
      issuer: '',
      date: '',
      imageUrl: '',
      imageId: '',
      verifyUrl: '',
      order: certs.length + 1,
      featured: true,
      published: false,
      hidden: false,
    };
    setCerts((prev) => [...prev, newCert]);
    setDirtyCertIds((prev) => ({ ...prev, [newCert.id]: true }));
  };

  const duplicateCert = (idx: number) => {
    const source = certs[idx];
    if (!source) return;
    const cloned: CertificationItem = {
      ...source,
      id: `cert-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${source.title || 'Certificate'} (Copy)`,
      imageId: '',
      featured: source.featured !== false,
      published: false,
      hidden: false,
    };
    const shiftedIds = certs.slice(idx + 1).map((c) => c.id);
    setCerts((prev) => {
      const copy = [...prev];
      copy.splice(idx + 1, 0, cloned);
      return copy.map((c, i) => ({ ...c, order: i + 1 }));
    });
    setDirtyCertIds((prev) => {
      const next = { ...prev, [cloned.id]: true as const };
      for (const id of shiftedIds) next[id] = true;
      return next;
    });
    setStatusMessage(
      source.imageId
        ? `Duplicated "${source.title}" as a draft. Re-upload an image if needed, then click Save certificate.`
        : `Duplicated "${source.title}" as a draft. Click Save certificate to store it.`
    );
  };

  const updateCertField = <K extends keyof CertificationItem>(
    idx: number,
    key: K,
    value: CertificationItem[K]
  ) => {
    const targetId = certs[idx]?.id;
    setCerts((prev) => prev.map((c, i) => (i === idx ? { ...c, [key]: value } : c)));
    if (targetId) {
      setDirtyCertIds((prev) => ({ ...prev, [targetId]: true }));
    }
  };

  const moveCert = (from: number, to: number) => {
    if (to < 0 || to >= certs.length || from === to) return;
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    const affectedIds = certs.slice(lo, hi + 1).map((c) => c.id);
    setCerts((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy.map((c, i) => ({ ...c, order: i + 1 }));
    });
    setDirtyCertIds((prev) => {
      const next = { ...prev };
      for (const id of affectedIds) next[id] = true;
      return next;
    });
  };

  const handleSaveCert = async (idx: number) => {
    const cert = certs[idx];
    if (!cert) return;
    setErrorMessage('');
    setStatusMessage('');

    const validationError = validateCertForSave(cert);
    if (validationError) {
      setErrorMessage(validationError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setBusyMessage(`Saving "${cert.title}"…`);
    try {
      await saveCertification({ ...cert, order: idx + 1 });
      markSavedNow();
      setStatusMessage(`Saved certificate "${cert.title}".`);
      setDirtyCertIds((prev) => {
        if (!prev[cert.id]) return prev;
        const next = { ...prev };
        delete next[cert.id];
        return next;
      });
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Failed to save certificate.'));
    } finally {
      setBusyMessage('');
    }
  };

  const handleCertImageUpload = async (idx: number, file?: File) => {
    if (!file) return;
    const cert = certs[idx];
    setBusyMessage('Compressing certificate (~1600px sharp WebP)…');
    setErrorMessage('');
    try {
      const compressed = await compressImageInBrowser(file, 'certificate');
      const imageId = await saveImageAsset(
        compressed,
        'certificate',
        Boolean(cert.published),
        cert.imageId
      );
      updateCertField(idx, 'imageId', imageId);
      updateCertField(idx, 'imageUrl', '');
      setCertPreviews((prev) => ({ ...prev, [imageId]: compressed.dataUrl }));
      setStatusMessage(
        `Uploaded certificate image (${compressed.width}×${compressed.height}, ${Math.round(
          compressed.byteSize / 1024
        )} KB). Click Save certificate to link it.`
      );
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Certificate upload failed.'));
    } finally {
      setBusyMessage('');
    }
  };

  const handleRemoveCertImage = async (idx: number) => {
    const cert = certs[idx];
    if (!cert) return;
    const oldImageId = cert.imageId || '';
    const updatedCert: CertificationItem = {
      ...cert,
      imageId: '',
      imageUrl: '',
      order: idx + 1,
    };
    const validationError = validateCertForSave(updatedCert);
    if (validationError) {
      setErrorMessage(validationError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setBusyMessage(`Removing image from "${cert.title}"…`);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await saveCertification(updatedCert);
      const stillReferenced = certs.some(
        (c, i) => i !== idx && c.imageId && c.imageId === oldImageId
      );
      if (oldImageId && !stillReferenced) {
        await deleteImageAsset(oldImageId);
      }
      setCerts((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, imageId: '', imageUrl: '' } : c))
      );
      if (oldImageId) {
        setCertPreviews((prev) => {
          const next = { ...prev };
          delete next[oldImageId];
          return next;
        });
      }
      setDirtyCertIds((prev) => {
        if (!prev[cert.id]) return prev;
        const next = { ...prev };
        delete next[cert.id];
        return next;
      });
      markSavedNow();
      setStatusMessage(`Removed image from "${cert.title}".`);
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Failed to remove certificate image.'));
    } finally {
      setBusyMessage('');
    }
  };

  // Unified custom delete confirmation execution
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);

    if (target.kind === 'project') {
      const proj = projects[target.idx];
      if (!proj) return;
      setBusyMessage(`Deleting "${proj.title}"…`);
      setErrorMessage('');
      try {
        await deleteProject(proj.id, proj.imageId);
        setProjects((prev) => prev.filter((_, i) => i !== target.idx));
        setDirtyProjectIds((prev) => {
          if (!prev[proj.id]) return prev;
          const next = { ...prev };
          delete next[proj.id];
          return next;
        });
        markSavedNow();
        setStatusMessage(`Deleted project "${proj.title}".`);
      } catch (err) {
        setErrorMessage(formatAdminError(err, 'Failed to delete project.'));
      } finally {
        setBusyMessage('');
      }
      return;
    }

    if (target.kind === 'repo') {
      const next = site.moreWork.filter((_, i) => i !== target.idx);
      updateSiteField('moreWork', next);
      setStatusMessage(`Removed repo "${target.label}". Click Publish site content to save live.`);
      return;
    }

    if (target.kind === 'cert') {
      const cert = certs[target.idx];
      if (!cert) return;
      setBusyMessage(`Deleting "${cert.title}"…`);
      setErrorMessage('');
      try {
        await deleteCertification(cert.id, cert.imageId);
        setCerts((prev) => prev.filter((_, i) => i !== target.idx));
        setDirtyCertIds((prev) => {
          if (!prev[cert.id]) return prev;
          const next = { ...prev };
          delete next[cert.id];
          return next;
        });
        markSavedNow();
        setStatusMessage(`Deleted certificate "${cert.title}".`);
      } catch (err) {
        setErrorMessage(formatAdminError(err, 'Failed to delete certificate.'));
      } finally {
        setBusyMessage('');
      }
    }
  };

  // JSON Export & Import backup
  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      siteContent: {
        ...site,
        stack: stackText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      projects,
      certifications: certs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ibrahim-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage('Exported JSON backup.');
  };

  const handleImportJson = async (file?: File) => {
    if (!file) return;
    setErrorMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed.siteContent) {
        setSite({ ...SEED_PROFILE, ...parsed.siteContent });
        if (Array.isArray(parsed.siteContent.stack)) {
          setStackText(parsed.siteContent.stack.join(', '));
        }
        setSiteDirty(true);
      }
      if (Array.isArray(parsed.projects)) {
        const importedProjects = parsed.projects as ProjectItem[];
        setProjects(importedProjects);
        const nextProjDirty: Record<string, true> = {};
        for (const p of importedProjects) {
          if (p?.id) nextProjDirty[p.id] = true;
        }
        setDirtyProjectIds(nextProjDirty);
      }
      if (Array.isArray(parsed.certifications)) {
        const importedCerts = parsed.certifications as CertificationItem[];
        setCerts(importedCerts);
        const nextCertDirty: Record<string, true> = {};
        for (const c of importedCerts) {
          if (c?.id) nextCertDirty[c.id] = true;
        }
        setDirtyCertIds(nextCertDirty);
      }
      setStatusMessage('Loaded JSON into editor. Review and click Publish / Save to write live.');
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'Invalid JSON backup file.'));
    }
  };

  const updateSiteField = <K extends keyof ProfileSeed>(key: K, value: ProfileSeed[K]) => {
    setSite((prev) => ({ ...prev, [key]: value }));
    setSiteDirty(true);
  };

  const visibility: SectionVisibility = {
    ...DEFAULT_SECTION_VISIBILITY,
    ...(site.sectionVisibility || {}),
  };

  const toggleSectionVisibility = (key: keyof SectionVisibility) => {
    updateSiteField('sectionVisibility', {
      ...visibility,
      [key]: !visibility[key],
    });
  };

  const getSocialHref = (label: string): string => {
    const match = site.links.find((l) => l.label.toLowerCase() === label.toLowerCase());
    return match ? match.href : '';
  };

  const updateSocialHref = (label: string, href: string) => {
    const idx = site.links.findIndex((l) => l.label.toLowerCase() === label.toLowerCase());
    if (idx >= 0) {
      const next = [...site.links];
      next[idx] = { ...next[idx], label, href };
      updateSiteField('links', next);
    } else {
      updateSiteField('links', [...site.links, { label, href }]);
    }
  };

  const customAskFaqs: CustomAskFaq[] = site.customAskFaqs || [];

  const addCustomAskFaq = () => {
    updateSiteField('customAskFaqs', [
      ...customAskFaqs,
      { id: `ask-${Date.now().toString(36)}`, keywords: [], answer: '' },
    ]);
  };

  const updateCustomAskFaq = (
    idx: number,
    patch: { keywords?: string[]; answer?: string }
  ) => {
    const next = customAskFaqs.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    updateSiteField('customAskFaqs', next);
  };

  const goBackSafely = () => {
    if (dirty) {
      setConfirmLeaveOpen(true);
    } else {
      onGoHome();
    }
  };

  // ---- Auth gates ----
  if (!authReady) {
    return (
      <div className="min-h-[100svh] bg-[var(--paper)] text-[var(--ink)] flex items-center justify-center p-6">
        <p className="text-sm text-[var(--ink-muted)]">Checking sign-in status…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100svh] bg-[var(--paper)] text-[var(--ink)] flex flex-col justify-center items-center px-safe py-12">
        <div className="w-full max-w-md border border-[var(--rule-strong)] bg-[var(--band)] p-7 sm:p-9 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-[-0.02em]">
              Portfolio Admin
            </h1>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              Sign in with Google using <span className="font-medium text-[var(--ink)]">{ADMIN_EMAIL}</span> to edit and publish live site content.
            </p>
          </div>

          {errorMessage && (
            <p className="text-sm bg-[var(--highlight)] text-[var(--highlight-ink)] border border-[var(--rule-strong)] p-3">
              {errorMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSignIn}
              className="min-h-[44px] px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer"
            >
              Back to site
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-[100svh] bg-[var(--paper)] text-[var(--ink)] flex flex-col justify-center items-center px-safe py-12">
        <div className="w-full max-w-md border border-[var(--rule-strong)] bg-[var(--band)] p-7 sm:p-9 space-y-5">
          <h1 className="font-display font-bold text-2xl">Access denied</h1>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            Signed in as <span className="text-[var(--ink)] font-medium">{user.email}</span>
            {user.emailVerified ? '' : ' (unverified email)'}. Only the verified owner account{' '}
            <span className="text-[var(--ink)] font-medium">{ADMIN_EMAIL}</span> can write to Firestore.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void executeSignOut()}
              className="min-h-[44px] px-4 text-sm font-medium bg-[var(--ink)] text-[var(--paper)] cursor-pointer"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer"
            >
              Back to site
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100svh] bg-[var(--paper)] text-[var(--ink)] pb-20">
      {/* Clean top utility bar */}
      <header className="sticky top-0 z-30 bg-[var(--paper)] border-b border-[var(--rule-strong)] px-safe py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={goBackSafely}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-sm border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            <h1 className="font-display font-bold text-lg">Admin</h1>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[40px] px-2.5 text-xs sm:text-sm font-medium text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
            >
              <span>View live site</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            {dirty && (
              <span className="text-xs font-semibold bg-[var(--highlight)] text-[var(--highlight-ink)] px-2 py-1">
                Unsaved
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden sm:inline text-xs text-[var(--ink-muted)] mr-1">
              Last saved: {formatSavedTime(lastSavedAt)}
            </span>
            <button
              type="button"
              onClick={handleExportJson}
              title="Download JSON backup"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs sm:text-sm border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Backup</span>
            </button>
            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={handleSignOutClick}
              className="min-h-[40px] px-3 text-xs sm:text-sm border border-[var(--rule-strong)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
        <p className="sm:hidden max-w-5xl mx-auto text-[11px] text-[var(--ink-muted)] pt-2">
          Last saved: {formatSavedTime(lastSavedAt)}
        </p>
      </header>

      <main className="max-w-5xl mx-auto px-safe py-6 space-y-6">
        {/* Notifications */}
        {(busyMessage || statusMessage || errorMessage) && (
          <div className="space-y-2">
            {busyMessage && (
              <p className="text-sm p-3 border border-[var(--rule-strong)] bg-[var(--band)]">
                {busyMessage}
              </p>
            )}
            {statusMessage && (
              <p
                role="status"
                className="text-sm p-3 border border-[var(--accent)] text-[var(--accent)] bg-[var(--band)]"
              >
                {statusMessage}
              </p>
            )}
            {errorMessage && (
              <p
                role="alert"
                className="text-sm p-3 border border-[var(--rule-strong)] bg-[var(--highlight)] text-[var(--highlight-ink)]"
              >
                {errorMessage}
              </p>
            )}
          </div>
        )}

        {/* Live auto-computed stats strip */}
        <section
          aria-label="Live computed stats"
          className="border border-[var(--rule-strong)] bg-[var(--band)] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              About Me — live computed stats
            </h2>
            <span className="text-xs text-[var(--ink-muted)]">
              Updates automatically on publish
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {liveStats.slice(0, 3).map((stat) => (
              <div
                key={stat.key}
                className="bg-[var(--paper)] border border-[var(--rule)] p-3.5 space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display font-extrabold text-2xl tabular-nums">
                    {stat.value}
                    {stat.suffix}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                    {stat.manualOverride ? 'Manual' : 'Auto'}
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--ink)]">{stat.label}</p>
                <p className="text-xs text-[var(--ink-muted)] leading-snug">{stat.detail}</p>

                <label className="pt-1 flex items-center gap-2 text-xs text-[var(--ink-muted)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stat.manualOverride}
                    onChange={(e) =>
                      updateStatOverride(stat.key, {
                        manualOverride: e.target.checked,
                        value: e.target.checked ? stat.value : stat.autoValue,
                        detail: e.target.checked ? stat.detail : stat.autoDetail,
                      })
                    }
                  />
                  <span>Manual override</span>
                </label>

                {stat.manualOverride && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <input
                      type="number"
                      aria-label={`${stat.label} manual value`}
                      value={stat.value}
                      onChange={(e) =>
                        updateStatOverride(stat.key, {
                          value: Number(e.target.value || 0),
                        })
                      }
                      className="col-span-1 h-10 px-2 text-base bg-[var(--band)] border border-[var(--rule-strong)]"
                    />
                    <input
                      type="text"
                      aria-label={`${stat.label} manual subtitle`}
                      value={stat.detail}
                      onChange={(e) =>
                        updateStatOverride(stat.key, {
                          detail: e.target.value,
                        })
                      }
                      placeholder="Subtitle"
                      className="col-span-2 h-10 px-2.5 text-sm bg-[var(--band)] border border-[var(--rule-strong)]"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* One-time Seed Import banner when DB is empty */}
        {isEmptyDb && (
          <div className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-medium text-sm sm:text-base">Firestore database is currently empty</p>
              <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
                Import the built-in seed content once so you can edit projects, certificates and text live. Existing data will never be overwritten.
              </p>
            </div>
            <button
              type="button"
              onClick={handleImportSeed}
              disabled={Boolean(busyMessage)}
              className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer shrink-0 whitespace-nowrap"
            >
              Import seed content
            </button>
          </div>
        )}

        {/* Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-[var(--rule-strong)] pb-3" aria-label="Admin sections">
          {([
            ['content', 'Site Content'],
            ['projects', `Projects (${projects.length})`],
            ['certifications', `Certificates (${certs.length})`],
            ['backup', 'Backup / Import'],
          ] as [AdminTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`min-h-[44px] px-4 text-sm font-medium border cursor-pointer whitespace-nowrap ${
                activeTab === id
                  ? 'bg-[var(--ink)] text-[var(--paper)] border-[var(--ink)]'
                  : 'bg-transparent text-[var(--ink-muted)] border-[var(--rule)] hover:text-[var(--ink)]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {loading ? (
          <p className="text-sm text-[var(--ink-muted)] py-8">Loading Firestore content…</p>
        ) : (
          <>
            {/* ---- TAB: SITE CONTENT ---- */}
            {activeTab === 'content' && (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[var(--ink-muted)]">
                    Edit hero, About Me, links, WhatsApp, SEO, experience, education, stack, community and FAQs.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={openPublishConfirm}
                      disabled={Boolean(busyMessage)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>Publish site content</span>
                    </button>
                  </div>
                </div>

                {/* Section visibility toggles */}
                <section className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4">
                  <div className="border-b border-[var(--rule)] pb-2">
                    <h2 className="font-display font-bold text-lg">Section Visibility</h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      Show or hide optional sections on the public site without deleting any saved entries.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {([
                      ['education', 'Education section', 'Also updates top nav link'],
                      ['certifications', 'Certifications section', 'Also updates top nav link'],
                      ['whatsapp', 'WhatsApp button', 'In the Contact form'],
                    ] as [keyof SectionVisibility, string, string][]).map(([key, label, hint]) => {
                      const isOn = visibility[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          onClick={() => toggleSectionVisibility(key)}
                          className={`text-left p-3.5 border cursor-pointer flex items-start justify-between gap-3 ${
                            isOn
                              ? 'bg-[var(--paper)] border-[var(--accent)]'
                              : 'bg-[var(--paper)] border-[var(--rule-strong)] opacity-80'
                          }`}
                        >
                          <span className="space-y-0.5">
                            <span className="block text-sm font-semibold text-[var(--ink)]">{label}</span>
                            <span className="block text-xs text-[var(--ink-muted)]">{hint}</span>
                          </span>
                          <span
                            className={`text-xs font-semibold px-2 py-1 shrink-0 ${
                              isOn
                                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'bg-[var(--band)] text-[var(--ink-muted)] border border-[var(--rule-strong)]'
                            }`}
                          >
                            {isOn ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Hero, Profile & CV */}
                <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-[var(--rule-strong)] bg-[var(--band)] p-5">
                  <h2 className="sm:col-span-2 font-display font-bold text-lg pb-2 border-b border-[var(--rule)]">
                    Hero, Profile & CV
                  </h2>
                  {([
                    ['name', 'Full Name'],
                    ['preferredName', 'Preferred Name'],
                    ['role', 'Role'],
                    ['location', 'Location'],
                    ['status', 'Availability Status'],
                    ['headline', 'Hero Headline'],
                    ['tagline', 'Hero Tagline'],
                  ] as [keyof ProfileSeed, string][]).map(([key, label]) => (
                    <label key={key} className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--ink-muted)]">{label}</span>
                      <input
                        type="text"
                        value={String(site[key] || '')}
                        onChange={(e) => updateSiteField(key, e.target.value as never)}
                        className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                      />
                    </label>
                  ))}

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">
                      CV / Resume PDF URL (https://... or /cv.pdf)
                    </span>
                    <input
                      type="text"
                      value={site.cvUrl || ''}
                      onChange={(e) => updateSiteField('cvUrl', e.target.value)}
                      placeholder="/cv.pdf or https://drive.google.com/..."
                      className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                    <span className="block text-[11px] text-[var(--ink-muted)]">
                      Shows a subtle &ldquo;Download CV&rdquo; button in About Me & Contact when set. Leave blank to hide.
                    </span>
                  </label>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">About Me Copy</span>
                    <textarea
                      rows={3}
                      value={site.about}
                      onChange={(e) => updateSiteField('about', e.target.value)}
                      className="w-full p-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">
                      Stack items (comma-separated)
                    </span>
                    <textarea
                      rows={2}
                      value={stackText}
                      onChange={(e) => {
                        setStackText(e.target.value);
                        setSiteDirty(true);
                      }}
                      className="w-full p-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>
                </section>

                {/* Compact SEO & Links card */}
                <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-[var(--rule-strong)] bg-[var(--band)] p-5">
                  <div className="sm:col-span-2 border-b border-[var(--rule)] pb-2">
                    <h2 className="font-display font-bold text-lg">SEO & Social Links</h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      Control page metadata, link preview image, email, WhatsApp, and social profiles in one place.
                    </p>
                  </div>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">Site &lt;title&gt;</span>
                    <input
                      type="text"
                      value={site.seoTitle || ''}
                      onChange={(e) => updateSiteField('seoTitle', e.target.value)}
                      className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">Meta Description</span>
                    <textarea
                      rows={2}
                      value={site.seoDescription || ''}
                      onChange={(e) => updateSiteField('seoDescription', e.target.value)}
                      className="w-full p-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>

                  <div className="sm:col-span-2 flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                    <label className="block flex-1 w-full space-y-1">
                      <span className="text-xs font-medium text-[var(--ink-muted)]">
                        Open Graph Preview Image URL
                      </span>
                      <input
                        type="text"
                        value={site.ogImageUrl || ''}
                        onChange={(e) => updateSiteField('ogImageUrl', e.target.value)}
                        placeholder="https://ibrahimnaveed.dev/og-image.jpg"
                        className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                      />
                    </label>
                    {site.ogImageUrl && (
                      <div className="w-28 aspect-[1200/630] border border-[var(--rule-strong)] bg-[var(--paper)] overflow-hidden shrink-0">
                        <img
                          src={site.ogImageUrl}
                          alt="OG preview thumbnail"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">Email Address</span>
                    <input
                      type="email"
                      value={site.email}
                      onChange={(e) => updateSiteField('email', e.target.value)}
                      className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">
                      WhatsApp Number (blank hides button)
                    </span>
                    <input
                      type="text"
                      value={site.whatsappNumber}
                      onChange={(e) => updateSiteField('whatsappNumber', e.target.value)}
                      placeholder="923001234567"
                      className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>

                  {['GitHub', 'LinkedIn', 'Instagram', 'Discord'].map((platform) => (
                    <label key={platform} className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--ink-muted)]">{platform} URL</span>
                      <input
                        type="text"
                        value={getSocialHref(platform)}
                        onChange={(e) => updateSocialHref(platform, e.target.value)}
                        placeholder={`https://...`}
                        className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                      />
                    </label>
                  ))}
                </section>

                {/* Experience with Draft / Published toggles */}
                <section className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                    <h2 className="font-display font-bold text-lg">Experience</h2>
                    <button
                      type="button"
                      onClick={() =>
                        updateSiteField('experience', [
                          ...site.experience,
                          {
                            id: `exp-${Date.now().toString(36)}`,
                            role: '',
                            company: '',
                            mode: '',
                            period: '',
                            summary: '',
                            published: false,
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-medium border border-[var(--rule-strong)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
                    </button>
                  </div>
                  {site.experience.map((exp, i) => {
                    const isPublished = exp.published !== false;
                    return (
                      <div key={exp.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[var(--paper)] border border-[var(--rule)]">
                        <input
                          placeholder="Role"
                          value={exp.role}
                          onChange={(e) => {
                            const next = [...site.experience];
                            next[i] = { ...exp, role: e.target.value };
                            updateSiteField('experience', next);
                          }}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <input
                          placeholder="Company"
                          value={exp.company}
                          onChange={(e) => {
                            const next = [...site.experience];
                            next[i] = { ...exp, company: e.target.value };
                            updateSiteField('experience', next);
                          }}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <input
                          placeholder="Period"
                          value={exp.period}
                          onChange={(e) => {
                            const next = [...site.experience];
                            next[i] = { ...exp, period: e.target.value };
                            updateSiteField('experience', next);
                          }}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <input
                          placeholder="Mode (e.g. Remote)"
                          value={exp.mode}
                          onChange={(e) => {
                            const next = [...site.experience];
                            next[i] = { ...exp, mode: e.target.value };
                            updateSiteField('experience', next);
                          }}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <textarea
                          rows={2}
                          placeholder="Summary"
                          value={exp.summary}
                          onChange={(e) => {
                            const next = [...site.experience];
                            next[i] = { ...exp, summary: e.target.value };
                            updateSiteField('experience', next);
                          }}
                          className="sm:col-span-2 p-2.5 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...site.experience];
                              next[i] = { ...exp, published: !isPublished };
                              updateSiteField('experience', next);
                            }}
                            className={`min-h-[40px] px-3 text-xs font-semibold border cursor-pointer ${
                              isPublished
                                ? 'border-[var(--accent)] text-[var(--accent)] bg-transparent'
                                : 'border-[var(--rule-strong)] bg-[var(--highlight)] text-[var(--highlight-ink)]'
                            }`}
                          >
                            {isPublished ? 'Published' : 'Draft — click to publish'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              updateSiteField('experience', site.experience.filter((_, idx) => idx !== i))
                            }
                            className="inline-flex items-center gap-1 min-h-[40px] px-2 text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </section>

                {/* Education */}
                <section className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                    <h2 className="font-display font-bold text-lg">Education</h2>
                    <button
                      type="button"
                      onClick={() =>
                        updateSiteField('education', [
                          ...site.education,
                          { id: `edu-${Date.now().toString(36)}`, degree: '', institution: '', period: '', status: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-medium border border-[var(--rule-strong)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
                    </button>
                  </div>
                  {site.education.map((edu, i) => (
                    <div key={edu.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[var(--paper)] border border-[var(--rule)]">
                      <input
                        placeholder="Degree"
                        value={edu.degree}
                        onChange={(e) => {
                          const next = [...site.education];
                          next[i] = { ...edu, degree: e.target.value };
                          updateSiteField('education', next);
                        }}
                        className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Institution"
                        value={edu.institution}
                        onChange={(e) => {
                          const next = [...site.education];
                          next[i] = { ...edu, institution: e.target.value };
                          updateSiteField('education', next);
                        }}
                        className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Period"
                        value={edu.period}
                        onChange={(e) => {
                          const next = [...site.education];
                          next[i] = { ...edu, period: e.target.value };
                          updateSiteField('education', next);
                        }}
                        className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Status (optional)"
                        value={edu.status || ''}
                        onChange={(e) => {
                          const next = [...site.education];
                          next[i] = { ...edu, status: e.target.value };
                          updateSiteField('education', next);
                        }}
                        className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => updateSiteField('education', site.education.filter((_, idx) => idx !== i))}
                        className="justify-self-start inline-flex items-center gap-1 min-h-[40px] text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
                      </button>
                    </div>
                  ))}
                </section>

                {/* Community */}
                <section className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                    <h2 className="font-display font-bold text-lg">Community</h2>
                    <button
                      type="button"
                      onClick={() =>
                        updateSiteField('community', [
                          ...site.community,
                          { id: `comm-${Date.now().toString(36)}`, text: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-medium border border-[var(--rule-strong)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
                    </button>
                  </div>
                  {site.community.map((item, i) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <input
                        value={item.text}
                        onChange={(e) => {
                          const next = [...site.community];
                          next[i] = { ...item, text: e.target.value };
                          updateSiteField('community', next);
                        }}
                        className="flex-1 min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                      />
                      <button
                        type="button"
                        onClick={() => updateSiteField('community', site.community.filter((_, idx) => idx !== i))}
                        aria-label="Remove community item"
                        className="h-11 w-11 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </section>

                {/* FAQs */}
                <section className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                    <h2 className="font-display font-bold text-lg">FAQs</h2>
                    <button
                      type="button"
                      onClick={() =>
                        updateSiteField('faqs', [
                          ...site.faqs,
                          { id: `faq-${Date.now().toString(36)}`, question: '', answer: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-medium border border-[var(--rule-strong)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
                    </button>
                  </div>
                  {site.faqs.map((faq, i) => (
                    <div key={faq.id} className="space-y-2 p-4 bg-[var(--paper)] border border-[var(--rule)]">
                      <input
                        placeholder="Question"
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...site.faqs];
                          next[i] = { ...faq, question: e.target.value };
                          updateSiteField('faqs', next);
                        }}
                        className="w-full min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <textarea
                        rows={2}
                        placeholder="Answer"
                        value={faq.answer}
                        onChange={(e) => {
                          const next = [...site.faqs];
                          next[i] = { ...faq, answer: e.target.value };
                          updateSiteField('faqs', next);
                        }}
                        className="w-full p-2.5 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => updateSiteField('faqs', site.faqs.filter((_, idx) => idx !== i))}
                        className="inline-flex items-center gap-1 min-h-[40px] text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
                      </button>
                    </div>
                  ))}
                </section>

                {/* Assistant FAQ / keyword triggers editor */}
                <section className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-2">
                    <div>
                      <h2 className="font-display font-bold text-lg">
                        &ldquo;Ask about Ibrahim&rdquo; Keyword Replies
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        Custom keyword triggers override built-in replies inside the client-side widget.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addCustomAskFaq}
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-medium border border-[var(--rule-strong)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add trigger
                    </button>
                  </div>

                  {customAskFaqs.length === 0 && (
                    <p className="text-xs text-[var(--ink-muted)] py-1">
                      No custom keyword replies yet. Click &ldquo;Add trigger&rdquo; to teach the widget answers for topics like salary, availability, resume, or freelance rates.
                    </p>
                  )}

                  {customAskFaqs.map((entry, i) => (
                    <div key={entry.id} className="space-y-2 p-4 bg-[var(--paper)] border border-[var(--rule)]">
                      <label className="block space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">
                          Keywords (comma-separated)
                        </span>
                        <input
                          placeholder="e.g. resume, cv, download"
                          value={entry.keywords.join(', ')}
                          onChange={(e) =>
                            updateCustomAskFaq(i, {
                              keywords: e.target.value
                                .split(',')
                                .map((k) => k.trim())
                                .filter(Boolean),
                            })
                          }
                          className="w-full min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Answer</span>
                        <textarea
                          rows={2}
                          placeholder="Reply shown when any keyword matches"
                          value={entry.answer}
                          onChange={(e) =>
                            updateCustomAskFaq(i, { answer: e.target.value })
                          }
                          className="w-full p-2.5 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateSiteField(
                            'customAskFaqs',
                            customAskFaqs.filter((_, idx) => idx !== i)
                          )
                        }
                        className="inline-flex items-center gap-1 min-h-[40px] text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            )}

            {/* ---- TAB: PROJECTS & ADDITIONAL REPOS ---- */}
            {activeTab === 'projects' && (
              <div className="space-y-8">
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[var(--ink-muted)]">
                      Drag cards (or use arrow buttons) to reorder. Project images compress to WebP under 200KB inside Firestore.
                    </p>
                    <button
                      type="button"
                      onClick={addProject}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Add project</span>
                    </button>
                  </div>

                  {projects.length === 0 && (
                    <p className="text-sm text-[var(--ink-muted)] p-5 border border-[var(--rule-strong)] bg-[var(--band)]">
                      No project documents in Firestore yet. Click &ldquo;Import seed content&rdquo; or &ldquo;Add project&rdquo;.
                    </p>
                  )}

                  {projects.map((proj, idx) => {
                    const projectPreviewSrc =
                      (proj.imageId && projectPreviews[proj.imageId]) || proj.imageUrl || '';
                    const hasProjectImage = Boolean(proj.imageId || proj.imageUrl);
                    const isHidden = Boolean(proj.hidden);
                    const isProjectDirty = Boolean(dirtyProjectIds[proj.id]);

                    return (
                    <div
                      key={proj.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null) moveProject(dragIndex, idx);
                        setDragIndex(null);
                      }}
                      className={`border p-5 space-y-4 ${
                        isHidden
                          ? 'border-dashed border-[var(--rule-strong)] bg-[var(--band)] opacity-85'
                          : 'border-[var(--rule-strong)] bg-[var(--band)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span
                            draggable
                            onDragStart={() => setDragIndex(idx)}
                            onDragEnd={() => setDragIndex(null)}
                            aria-label={`Drag to reorder ${proj.title || 'project'}`}
                            title="Drag to reorder"
                            className="inline-flex items-center justify-center w-8 h-8 border border-[var(--rule)] bg-[var(--paper)] text-[var(--ink-muted)] cursor-grab active:cursor-grabbing shrink-0"
                          >
                            <GripVertical className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <span className="font-display font-bold text-base">
                            {idx + 1}. {proj.title || 'Untitled'}
                          </span>
                          {isProjectDirty && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 bg-[var(--highlight)] text-[var(--highlight-ink)]">
                              Unsaved
                            </span>
                          )}
                          {isHidden && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink-muted)]">
                              <EyeOff className="w-3 h-3" aria-hidden="true" />
                              <span>Hidden</span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => duplicateProject(idx)}
                            aria-label={`Duplicate ${proj.title || 'project'}`}
                            title="Duplicate as draft"
                            className="inline-flex items-center gap-1 h-10 px-2.5 text-xs font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Duplicate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveProject(idx, idx - 1)}
                            disabled={idx === 0}
                            aria-label="Move up"
                            className="w-10 h-10 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveProject(idx, idx + 1)}
                            disabled={idx === projects.length - 1}
                            aria-label="Move down"
                            className="w-10 h-10 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'project',
                                idx,
                                label: proj.title || 'Untitled project',
                              })
                            }
                            aria-label="Delete project"
                            className="w-10 h-10 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Title</span>
                          <input
                            value={proj.title}
                            onChange={(e) => updateProjectField(idx, 'title', e.target.value)}
                            className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Status</span>
                          <select
                            value={proj.status}
                            onChange={(e) =>
                              updateProjectField(idx, 'status', e.target.value as ProjectStatus)
                            }
                            className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          >
                            <option value="live">live</option>
                            <option value="publishing soon">publishing soon</option>
                            <option value="in development">in development</option>
                            <option value="concept preview">concept preview</option>
                          </select>
                        </label>

                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-xs text-[var(--ink-muted)]">Summary (1 concise line)</span>
                          <input
                            value={proj.summary}
                            onChange={(e) => updateProjectField(idx, 'summary', e.target.value)}
                            className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-xs text-[var(--ink-muted)]">Details</span>
                          <textarea
                            rows={2}
                            value={proj.details}
                            onChange={(e) => updateProjectField(idx, 'details', e.target.value)}
                            className="w-full p-2.5 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-xs text-[var(--ink-muted)]">
                            Case study — Problem (optional, 2–3 lines)
                          </span>
                          <textarea
                            rows={2}
                            value={proj.problem || ''}
                            onChange={(e) => updateProjectField(idx, 'problem', e.target.value)}
                            placeholder="What problem or gap did this project solve?"
                            className="w-full p-2.5 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-xs text-[var(--ink-muted)]">
                            Case study — What I built (optional, 2–3 lines)
                          </span>
                          <textarea
                            rows={2}
                            value={proj.built || ''}
                            onChange={(e) => updateProjectField(idx, 'built', e.target.value)}
                            placeholder="Key architecture, endpoints, UI flows, or integrations you built."
                            className="w-full p-2.5 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-xs text-[var(--ink-muted)]">
                            Case study — Key takeaway (optional, 2–3 lines)
                          </span>
                          <textarea
                            rows={2}
                            value={proj.takeaway || ''}
                            onChange={(e) => updateProjectField(idx, 'takeaway', e.target.value)}
                            placeholder="What you learned or measurable outcome."
                            className="w-full p-2.5 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Live URL</span>
                          <input
                            value={proj.liveUrl || ''}
                            onChange={(e) => updateProjectField(idx, 'liveUrl', e.target.value)}
                            placeholder="https://..."
                            className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Code URL</span>
                          <input
                            value={proj.codeUrl || ''}
                            onChange={(e) => updateProjectField(idx, 'codeUrl', e.target.value)}
                            placeholder="https://github.com/..."
                            className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        <label className="space-y-1 sm:col-span-2">
                          <span className="text-xs text-[var(--ink-muted)]">Stack tags (comma-separated, first 5 shown on card)</span>
                          <input
                            value={(proj.stack || []).join(', ')}
                            onChange={(e) =>
                              updateProjectField(
                                idx,
                                'stack',
                                e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              )
                            }
                            className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        {/* Project screenshot URL / preview / Remove image */}
                        <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
                          <label className="block flex-1 w-full space-y-1">
                            <span className="text-xs text-[var(--ink-muted)]">
                              Screenshot image URL (optional, https://... or /assets/...)
                            </span>
                            <input
                              value={proj.imageUrl || ''}
                              onChange={(e) => updateProjectField(idx, 'imageUrl', e.target.value)}
                              placeholder="Leave blank to use uploaded WebP or schematic preview"
                              className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                            />
                          </label>

                          {hasProjectImage && (
                            <div className="flex items-center gap-2.5 shrink-0">
                              {projectPreviewSrc && (
                                <div className="w-20 aspect-[16/10] border border-[var(--rule-strong)] bg-[var(--paper)] overflow-hidden shrink-0">
                                  <img
                                    src={projectPreviewSrc}
                                    alt={`${proj.title || 'Project'} preview`}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover object-top"
                                  />
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleRemoveProjectImage(idx)}
                                disabled={Boolean(busyMessage)}
                                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Remove image</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--rule)]">
                        <div className="flex flex-wrap items-center gap-3 text-sm">
                          <button
                            type="button"
                            onClick={() => updateProjectField(idx, 'published', !proj.published)}
                            className={`min-h-[40px] px-3 text-xs font-semibold border cursor-pointer ${
                              proj.published
                                ? 'border-[var(--accent)] text-[var(--accent)] bg-transparent'
                                : 'border-[var(--rule-strong)] bg-[var(--highlight)] text-[var(--highlight-ink)]'
                            }`}
                          >
                            {proj.published ? 'Published' : 'Draft'}
                          </button>
                          <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(proj.featured)}
                              onChange={(e) => updateProjectField(idx, 'featured', e.target.checked)}
                            />
                            <span className="text-xs sm:text-sm">Featured</span>
                          </label>
                          <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isHidden}
                              onChange={(e) => updateProjectField(idx, 'hidden', e.target.checked)}
                            />
                            <span className="text-xs sm:text-sm">
                              {isHidden ? 'Hidden' : 'Hide'}
                            </span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-medium text-[var(--accent)] cursor-pointer hover:underline">
                            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Upload WebP (&lt;200KB)</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                void handleProjectImageUpload(idx, file);
                              }}
                            />
                          </label>
                          {proj.imageId && (
                            <span className="text-xs text-[var(--ink-muted)]">Image attached</span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSaveProject(idx)}
                          disabled={Boolean(busyMessage)}
                          className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                        >
                          Save project
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>

                {/* Additional / Archive Repos */}
                <section className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
                    <div>
                      <h2 className="font-display font-bold text-lg">
                        Additional Repos ({site.moreWork.length})
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Feeds the &ldquo;More work&rdquo; list and &ldquo;Additional repos&rdquo; stat. Click Publish site content after editing.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={addMoreWork}
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-medium border border-[var(--rule-strong)] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add repo
                      </button>
                      <button
                        type="button"
                        onClick={openPublishConfirm}
                        disabled={Boolean(busyMessage)}
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" /> Publish site content
                      </button>
                    </div>
                  </div>

                  {site.moreWork.map((repo, idx) => {
                    const isPublished = repo.published !== false;
                    return (
                      <div
                        key={repo.id}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[var(--paper)] border border-[var(--rule)]"
                      >
                        <input
                          placeholder="Repo / Project Title"
                          value={repo.title}
                          onChange={(e) => updateMoreWorkField(idx, 'title', e.target.value)}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <input
                          placeholder="Short summary"
                          value={repo.summary}
                          onChange={(e) => updateMoreWorkField(idx, 'summary', e.target.value)}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <input
                          placeholder="Live URL (optional)"
                          value={repo.liveUrl || ''}
                          onChange={(e) => updateMoreWorkField(idx, 'liveUrl', e.target.value)}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <input
                          placeholder="Code URL (optional)"
                          value={repo.codeUrl || ''}
                          onChange={(e) => updateMoreWorkField(idx, 'codeUrl', e.target.value)}
                          className="min-h-[44px] px-3 text-base sm:text-sm border border-[var(--rule-strong)] bg-transparent"
                        />
                        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => updateMoreWorkField(idx, 'published', !isPublished)}
                            className={`min-h-[40px] px-3 text-xs font-semibold border cursor-pointer ${
                              isPublished
                                ? 'border-[var(--accent)] text-[var(--accent)] bg-transparent'
                                : 'border-[var(--rule-strong)] bg-[var(--highlight)] text-[var(--highlight-ink)]'
                            }`}
                          >
                            {isPublished ? 'Published' : 'Draft'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'repo',
                                idx,
                                label: repo.title || 'Untitled repo',
                              })
                            }
                            className="inline-flex items-center gap-1 min-h-[40px] px-2 text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </section>
              </div>
            )}

            {/* ---- TAB: CERTIFICATIONS ---- */}
            {activeTab === 'certifications' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[var(--ink-muted)]">
                    Toggle Draft / Published freely. Offer letters automatically appear under Experience; landscape certificates display in the Certifications grid.
                  </p>
                  <button
                    type="button"
                    onClick={addCert}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add certificate</span>
                  </button>
                </div>

                {certs.length === 0 && (
                  <p className="text-sm text-[var(--ink-muted)] p-5 border border-[var(--rule-strong)] bg-[var(--band)]">
                    No certificate documents in Firestore yet. Click &ldquo;Import seed content&rdquo; or &ldquo;Add certificate&rdquo;.
                  </p>
                )}

                {certs.map((cert, idx) => {
                  const certPreviewSrc =
                    (cert.imageId && certPreviews[cert.imageId]) || cert.imageUrl || '';
                  const hasCertImage = Boolean(cert.imageId || cert.imageUrl);
                  const isHidden = Boolean(cert.hidden);
                  const isFeatured = cert.featured !== false;
                  const isCertDirty = Boolean(dirtyCertIds[cert.id]);
                  return (
                  <div
                    key={cert.id}
                    className={`border p-5 space-y-4 ${
                      isHidden
                        ? 'border-dashed border-[var(--rule-strong)] bg-[var(--band)] opacity-85'
                        : 'border-[var(--rule-strong)] bg-[var(--band)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-display font-bold text-base">
                          {idx + 1}. {cert.title || 'Untitled'}
                        </span>
                        {isCertDirty && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 bg-[var(--highlight)] text-[var(--highlight-ink)]">
                            Unsaved
                          </span>
                        )}
                        {isHidden && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink-muted)]">
                            <EyeOff className="w-3 h-3" aria-hidden="true" />
                            <span>Hidden</span>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => duplicateCert(idx)}
                          aria-label={`Duplicate ${cert.title || 'certificate'}`}
                          title="Duplicate as draft"
                          className="inline-flex items-center gap-1 h-10 px-2.5 text-xs font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCert(idx, idx - 1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="w-10 h-10 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCert(idx, idx + 1)}
                          disabled={idx === certs.length - 1}
                          aria-label="Move down"
                          className="w-10 h-10 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'cert',
                              idx,
                              label: cert.title || 'Untitled certificate',
                            })
                          }
                          aria-label="Delete certificate"
                          className="w-10 h-10 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Title</span>
                        <input
                          value={cert.title}
                          onChange={(e) => updateCertField(idx, 'title', e.target.value)}
                          className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Issuer</span>
                        <input
                          value={cert.issuer}
                          onChange={(e) => updateCertField(idx, 'issuer', e.target.value)}
                          className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Date</span>
                        <input
                          value={cert.date}
                          onChange={(e) => updateCertField(idx, 'date', e.target.value)}
                          className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Verification URL (optional)</span>
                        <input
                          value={cert.verifyUrl}
                          onChange={(e) => updateCertField(idx, 'verifyUrl', e.target.value)}
                          placeholder="https://..."
                          className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
                        <label className="block flex-1 w-full space-y-1">
                          <span className="text-xs text-[var(--ink-muted)]">Image path / URL (optional)</span>
                          <input
                            value={cert.imageUrl}
                            onChange={(e) => updateCertField(idx, 'imageUrl', e.target.value)}
                            placeholder="Leave blank to use uploaded WebP image"
                            className="w-full min-h-[44px] px-3 text-base sm:text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                          />
                        </label>

                        {hasCertImage && (
                          <div className="flex items-center gap-2.5 shrink-0">
                            {certPreviewSrc && (
                              <div className="w-20 aspect-[4/3] border border-[var(--rule-strong)] bg-[var(--paper)] overflow-hidden shrink-0">
                                <img
                                  src={certPreviewSrc}
                                  alt={`${cert.title || 'Certificate'} preview`}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleRemoveCertImage(idx)}
                              disabled={Boolean(busyMessage)}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Remove image</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--rule)]">
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        <button
                          type="button"
                          onClick={() => updateCertField(idx, 'published', !cert.published)}
                          className={`min-h-[40px] px-3 text-xs font-semibold border cursor-pointer ${
                            cert.published
                              ? 'border-[var(--accent)] text-[var(--accent)] bg-transparent'
                              : 'border-[var(--rule-strong)] bg-[var(--highlight)] text-[var(--highlight-ink)]'
                          }`}
                        >
                          {cert.published ? 'Published' : 'Draft — click to publish'}
                        </button>
                        <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isFeatured}
                            onChange={(e) => updateCertField(idx, 'featured', e.target.checked)}
                          />
                          <span className="text-xs sm:text-sm">Featured</span>
                        </label>
                        <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isHidden}
                            onChange={(e) => updateCertField(idx, 'hidden', e.target.checked)}
                          />
                          <span className="text-xs sm:text-sm">
                            {isHidden ? 'Hidden' : 'Hide'}
                          </span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-medium text-[var(--accent)] cursor-pointer hover:underline">
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Upload image (~1600px)</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              void handleCertImageUpload(idx, file);
                            }}
                          />
                        </label>
                        {cert.imageId && (
                          <span className="text-xs text-[var(--ink-muted)]">Stored in Firestore</span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSaveCert(idx)}
                        disabled={Boolean(busyMessage)}
                        className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                      >
                        Save certificate
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}

            {/* ---- TAB: BACKUP ---- */}
            {activeTab === 'backup' && (
              <div className="border border-[var(--rule-strong)] bg-[var(--band)] p-6 space-y-5">
                <h2 className="font-display font-bold text-xl">JSON Backup & Restore</h2>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed max-w-[60ch]">
                  Download all site text, projects, repos, and certificates as a JSON snapshot before large edits, or import a saved JSON file into the editor to review before publishing.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Export JSON</span>
                  </button>
                  <label className="inline-flex items-center gap-2 min-h-[44px] px-4 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer hover:border-[var(--accent)]">
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Import JSON</span>
                    <input
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => handleImportJson(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Preview Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85svh] overflow-y-auto bg-[var(--paper)] border border-[var(--rule-strong)] p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-2xl">Content Preview</h2>
            <div className="space-y-2 border-t border-[var(--rule)] pt-3 text-sm">
              <p><strong>Headline:</strong> {site.headline}</p>
              <p><strong>Role:</strong> {site.role}</p>
              <p><strong>About Me:</strong> {site.about}</p>
              <p><strong>Location:</strong> {site.location}</p>
              <p><strong>Status:</strong> {site.status}</p>
              <p><strong>CV URL:</strong> {site.cvUrl || '(hidden — not set)'}</p>
              <p><strong>WhatsApp:</strong> {site.whatsappNumber || '(hidden — not set)'} ({visibility.whatsapp ? 'shown' : 'hidden'})</p>
              <p><strong>Visible sections:</strong> Education ({visibility.education ? 'ON' : 'OFF'}), Certifications ({visibility.certifications ? 'ON' : 'OFF'})</p>
              <p><strong>SEO Title:</strong> {site.seoTitle || '—'}</p>
              <p><strong>OG Image:</strong> {site.ogImageUrl || '—'}</p>
              <p><strong>Custom Ask triggers:</strong> {customAskFaqs.length}</p>
              <p><strong>Stack:</strong> {stackText}</p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--rule)]">
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  openPublishConfirm();
                }}
                className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
              >
                Publish live
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Publish confirmation dialog */}
      {confirmPublishOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          onClick={() => setConfirmPublishOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--paper)] border border-[var(--rule-strong)] p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-xl">Publish changes live?</h2>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              This will immediately update the live public portfolio and About Me stats for all visitors via Firestore real-time sync.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmPublishOpen(false)}
                className="min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePublishSiteContent}
                className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
              >
                Confirm publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--paper)] border border-[var(--rule-strong)] p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-xl">
              Delete this {deleteTarget.kind === 'cert' ? 'certificate' : deleteTarget.kind}?
            </h2>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
              You are about to remove <span className="font-semibold text-[var(--ink)]">&ldquo;{deleteTarget.label}&rdquo;</span>.
              {deleteTarget.kind === 'repo'
                ? ' Click Publish site content afterward to apply it live.'
                : ' This immediately deletes the Firestore document.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--ink)] text-[var(--paper)] cursor-pointer"
              >
                Confirm delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved leave confirmation */}
      {confirmLeaveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          onClick={() => setConfirmLeaveOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--paper)] border border-[var(--rule-strong)] p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-xl">Leave with unsaved changes?</h2>
            <p className="text-sm text-[var(--ink-muted)]">
              Any unpublished edits in this session will be lost.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmLeaveOpen(false)}
                className="min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] cursor-pointer"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLeaveOpen(false);
                  onGoHome();
                }}
                className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--ink)] text-[var(--paper)] cursor-pointer"
              >
                Leave admin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved sign-out confirmation */}
      {confirmSignOutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          onClick={() => setConfirmSignOutOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--paper)] border border-[var(--rule-strong)] p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-xl">Sign out with unsaved changes?</h2>
            <p className="text-sm text-[var(--ink-muted)]">
              Any unpublished edits in this session will be lost.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSignOutOpen(false)}
                className="min-h-[44px] px-4 text-sm border border-[var(--rule-strong)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeSignOut()}
                className="min-h-[44px] px-4 text-sm font-semibold bg-[var(--ink)] text-[var(--paper)] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
