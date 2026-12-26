import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_SECTION_VISIBILITY,
  SEED_PROFILE,
  type CertificationItem,
  type CustomAskFaq,
  type ProfileSeed,
  type ProjectItem,
  type SectionVisibility,
} from '../data/seed';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { CompressedImage } from './imageCompressor';
import { normalizeAssetImageUrl, sanitizePathOrUrl } from './url';

export { sanitizePathOrUrl };

const imageDataUrlCache = new Map<string, string>();

function sanitizeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/assets/')) {
    return trimmed.slice(0, 500);
  }
  return '';
}

function normalizeVisibility(raw: unknown): SectionVisibility {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<SectionVisibility>;
  return {
    education: obj.education !== false,
    certifications: obj.certifications !== false,
    whatsapp: obj.whatsapp !== false,
  };
}

function normalizeCustomAskFaqs(raw: unknown): CustomAskFaq[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 30)
    .map((item, idx) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Omit<
        Partial<CustomAskFaq>,
        'keywords'
      > & {
        keywords?: unknown;
      };
      const kwList = Array.isArray(obj.keywords)
        ? obj.keywords.map((k) => String(k).trim()).filter(Boolean)
        : typeof obj.keywords === 'string'
          ? obj.keywords.split(',').map((k) => k.trim()).filter(Boolean)
          : [];
      return {
        id: String(obj.id || `ask-${idx}`),
        keywords: kwList.slice(0, 20),
        answer: String(obj.answer || '').slice(0, 1000),
      };
    });
}

function makeSlugId(prefix: string, raw?: string): string {
  const cleaned = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${cleaned || rand}-${Date.now().toString(36).slice(-4)}`.slice(0, 120);
}

export async function resolveImageDataUrl(imageId?: string): Promise<string> {
  if (!imageId) return '';
  if (imageDataUrlCache.has(imageId)) {
    return imageDataUrlCache.get(imageId) || '';
  }
  const path = `images/${imageId}`;
  try {
    const snap = await getDoc(doc(db, 'images', imageId));
    if (snap.exists()) {
      const dataUrl = String(snap.data().dataUrl || '');
      if (dataUrl) {
        imageDataUrlCache.set(imageId, dataUrl);
        return dataUrl;
      }
    }
  } catch (err) {
    // Public visitors may not see draft image docs; log harmlessly
    console.warn(`Could not load image ${path}:`, err);
  }
  return '';
}

export function subscribePublicPortfolio(
  onUpdate: (profile: ProfileSeed) => void
): () => void {
  let siteExists: boolean | null = null;
  let latestSite: Partial<ProfileSeed> = {};
  let projectsLoaded = false;
  let latestProjects: ProjectItem[] = [];
  let certsLoaded = false;
  let latestCerts: CertificationItem[] = [];
  let disposed = false;

  const sanitizeLinks = (raw: unknown): ProfileSeed['links'] => {
    if (!Array.isArray(raw)) return SEED_PROFILE.links;
    return raw
      .map((l) => {
        const obj = (l && typeof l === 'object' ? l : {}) as { label?: unknown; href?: unknown };
        return {
          label: String(obj.label || '').trim(),
          href: sanitizeUrl(typeof obj.href === 'string' ? obj.href : ''),
        };
      })
      .filter((l) => l.label && l.href);
  };

  const sanitizeMoreWorkList = (raw: unknown): ProfileSeed['moreWork'] => {
    if (!Array.isArray(raw)) return SEED_PROFILE.moreWork;
    return raw.map((r, idx) => {
      const obj = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
      return {
        id: String(obj.id || `repo-${idx}`),
        title: String(obj.title || ''),
        summary: String(obj.summary || ''),
        liveUrl: sanitizeUrl(typeof obj.liveUrl === 'string' ? obj.liveUrl : ''),
        codeUrl: sanitizeUrl(typeof obj.codeUrl === 'string' ? obj.codeUrl : ''),
        published: obj.published !== false,
      };
    });
  };

  const emit = () => {
    if (disposed) return;
    const baseMoreWork = Array.isArray(latestSite.moreWork)
      ? latestSite.moreWork
      : SEED_PROFILE.moreWork;

    const useDbProjects = projectsLoaded && (latestProjects.length > 0 || siteExists === true);
    const useDbCerts = certsLoaded && (latestCerts.length > 0 || siteExists === true);

    const merged: ProfileSeed = {
      ...SEED_PROFILE,
      ...latestSite,
      // Pass all visible (published & not hidden) projects so ProjectsSection can split
      // featured vs. collapsible "Show more" while preserving previews & case-study modals.
      featuredProjects: (useDbProjects ? latestProjects : SEED_PROFILE.featuredProjects)
        .filter((p) => p.published !== false && p.hidden !== true)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      moreWork: baseMoreWork.filter((m) => m.published !== false),
      certifications: (useDbCerts ? latestCerts : SEED_PROFILE.certifications)
        .filter((c) => c.published !== false && c.hidden !== true)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    };
    onUpdate(merged);
  };

  const unsubSite = onSnapshot(
    doc(db, 'siteContent', 'public'),
    (snap) => {
      if (snap.exists()) {
        siteExists = true;
        const d = snap.data();
        latestSite = {
          name: d.name ?? SEED_PROFILE.name,
          preferredName: d.preferredName ?? SEED_PROFILE.preferredName,
          role: d.role ?? SEED_PROFILE.role,
          location: d.location ?? SEED_PROFILE.location,
          status: d.status ?? SEED_PROFILE.status,
          headline: d.headline ?? SEED_PROFILE.headline,
          tagline: d.tagline ?? SEED_PROFILE.tagline,
          about: d.about ?? SEED_PROFILE.about,
          email: d.email ?? SEED_PROFILE.email,
          whatsappNumber: d.whatsappNumber ?? SEED_PROFILE.whatsappNumber,
          cvUrl: sanitizePathOrUrl(d.cvUrl),
          seoTitle: d.seoTitle ?? SEED_PROFILE.seoTitle,
          seoDescription: d.seoDescription ?? SEED_PROFILE.seoDescription,
          ogImageUrl: sanitizePathOrUrl(d.ogImageUrl) || SEED_PROFILE.ogImageUrl,
          sectionVisibility: normalizeVisibility(d.sectionVisibility),
          customAskFaqs: normalizeCustomAskFaqs(d.customAskFaqs),
          links: sanitizeLinks(d.links),
          experience: Array.isArray(d.experience) ? d.experience : SEED_PROFILE.experience,
          education: Array.isArray(d.education) ? d.education : SEED_PROFILE.education,
          stack: Array.isArray(d.stack) ? d.stack : SEED_PROFILE.stack,
          community: Array.isArray(d.community) ? d.community : SEED_PROFILE.community,
          faqs: Array.isArray(d.faqs) ? d.faqs : SEED_PROFILE.faqs,
          facts: Array.isArray(d.facts) ? d.facts : SEED_PROFILE.facts,
          moreWork: sanitizeMoreWorkList(d.moreWork),
        };
        emit();
      } else {
        siteExists = false;
        emit();
      }
    },
    (error) => {
      // Keep seed fallback rendered seamlessly
      console.warn('Site content live sync unavailable:', error.message);
    }
  );

  const projectsQ = query(
    collection(db, 'projects'),
    where('published', '==', true),
    limit(50)
  );
  const unsubProjects = onSnapshot(
    projectsQ,
    async (snap) => {
      if (snap.empty) {
        projectsLoaded = true;
        latestProjects = [];
        emit();
        return;
      }
      const items: ProjectItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title || ''),
          status: d.status || 'live',
          summary: String(d.summary || ''),
          details: String(d.details || d.summary || ''),
          problem: d.problem ? String(d.problem) : undefined,
          built: d.built ? String(d.built) : undefined,
          takeaway: d.takeaway ? String(d.takeaway) : undefined,
          stack: Array.isArray(d.stack) ? d.stack.map(String) : [],
          liveUrl: sanitizeUrl(d.liveUrl ? String(d.liveUrl) : '') || undefined,
          codeUrl: sanitizeUrl(d.codeUrl ? String(d.codeUrl) : '') || undefined,
          imageId: d.imageId ? String(d.imageId) : undefined,
          imageUrl: sanitizeUrl(d.imageUrl ? String(d.imageUrl) : '') || undefined,
          featured: Boolean(d.featured),
          published: Boolean(d.published),
          hidden: Boolean(d.hidden),
          order: typeof d.order === 'number' ? d.order : 0,
          previewKind: d.previewKind || 'portal',
        };
      });

      // Resolve any uploaded Firestore image docs
      await Promise.all(
        items.map(async (item) => {
          if (item.imageId) {
            const dataUrl = await resolveImageDataUrl(item.imageId);
            if (dataUrl) item.imageUrl = dataUrl;
          }
        })
      );

      if (disposed) return;
      projectsLoaded = true;
      latestProjects = items;
      emit();
    },
    (error) => {
      console.warn('Projects live sync unavailable:', error.message);
    }
  );

  const certsQ = query(
    collection(db, 'certifications'),
    where('published', '==', true),
    limit(50)
  );
  const unsubCerts = onSnapshot(
    certsQ,
    async (snap) => {
      if (snap.empty) {
        certsLoaded = true;
        latestCerts = [];
        emit();
        return;
      }
      const items: CertificationItem[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title || ''),
          issuer: String(d.issuer || ''),
          date: String(d.date || ''),
          imageUrl: sanitizeUrl(normalizeAssetImageUrl(String(d.imageUrl || ''))),
          imageId: d.imageId ? String(d.imageId) : undefined,
          verifyUrl: sanitizeUrl(String(d.verifyUrl || '')),
          order: typeof d.order === 'number' ? d.order : 0,
          featured: typeof d.featured === 'boolean' ? d.featured : true,
          published: Boolean(d.published),
          hidden: Boolean(d.hidden),
        };
      });

      await Promise.all(
        items.map(async (item) => {
          if (item.imageId) {
            const dataUrl = await resolveImageDataUrl(item.imageId);
            if (dataUrl) item.imageUrl = dataUrl;
          }
        })
      );

      if (disposed) return;
      certsLoaded = true;
      latestCerts = items;
      emit();
    },
    (error) => {
      console.warn('Certifications live sync unavailable:', error.message);
    }
  );

  return () => {
    disposed = true;
    unsubSite();
    unsubProjects();
    unsubCerts();
  };
}

// ---- Admin Read/Write Operations ----

export async function loadAdminData(): Promise<{
  siteContent: ProfileSeed;
  projects: ProjectItem[];
  certifications: CertificationItem[];
  isEmptyDb: boolean;
  lastSavedAt: string | null;
}> {
  let siteExists = false;
  let siteData: Partial<ProfileSeed> = {};
  let lastSavedAt: string | null = null;

  try {
    const snap = await getDoc(doc(db, 'siteContent', 'public'));
    if (snap.exists()) {
      siteExists = true;
      const raw = snap.data();
      siteData = raw as Partial<ProfileSeed>;
      if (raw.updatedAt && typeof raw.updatedAt.toDate === 'function') {
        lastSavedAt = raw.updatedAt.toDate().toISOString();
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'siteContent/public');
  }

  let projects: ProjectItem[] = [];
  try {
    const snap = await getDocs(query(collection(db, 'projects'), limit(50)));
    projects = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title || ''),
          status: d.status || 'live',
          summary: String(d.summary || ''),
          details: String(d.details || ''),
          problem: d.problem ? String(d.problem) : '',
          built: d.built ? String(d.built) : '',
          takeaway: d.takeaway ? String(d.takeaway) : '',
          stack: Array.isArray(d.stack) ? d.stack.map(String) : [],
          liveUrl: sanitizeUrl(d.liveUrl ? String(d.liveUrl) : ''),
          codeUrl: sanitizeUrl(d.codeUrl ? String(d.codeUrl) : ''),
          imageId: d.imageId ? String(d.imageId) : '',
          imageUrl: sanitizeUrl(d.imageUrl ? String(d.imageUrl) : ''),
          featured: Boolean(d.featured),
          published: Boolean(d.published),
          hidden: Boolean(d.hidden),
          order: typeof d.order === 'number' ? d.order : 0,
          previewKind: d.previewKind || 'portal',
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }

  let certifications: CertificationItem[] = [];
  try {
    const snap = await getDocs(query(collection(db, 'certifications'), limit(50)));
    certifications = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title || ''),
          issuer: String(d.issuer || ''),
          date: String(d.date || ''),
          imageUrl: sanitizeUrl(normalizeAssetImageUrl(String(d.imageUrl || ''))),
          imageId: d.imageId ? String(d.imageId) : '',
          verifyUrl: sanitizeUrl(String(d.verifyUrl || '')),
          order: typeof d.order === 'number' ? d.order : 0,
          featured: typeof d.featured === 'boolean' ? d.featured : true,
          published: Boolean(d.published),
          hidden: Boolean(d.hidden),
        };
      })
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certifications');
  }

  const isEmptyDb = !siteExists && projects.length === 0 && certifications.length === 0;

  return {
    siteContent: {
      ...SEED_PROFILE,
      ...siteData,
      cvUrl: typeof siteData.cvUrl === 'string' ? sanitizePathOrUrl(siteData.cvUrl) : '',
      ogImageUrl:
        typeof siteData.ogImageUrl === 'string' && siteData.ogImageUrl.trim()
          ? sanitizePathOrUrl(siteData.ogImageUrl)
          : SEED_PROFILE.ogImageUrl,
      sectionVisibility: normalizeVisibility(siteData.sectionVisibility),
      customAskFaqs: normalizeCustomAskFaqs(siteData.customAskFaqs),
      links: Array.isArray(siteData.links) ? siteData.links : SEED_PROFILE.links,
      experience: Array.isArray(siteData.experience)
        ? siteData.experience
        : SEED_PROFILE.experience,
      education: Array.isArray(siteData.education)
        ? siteData.education
        : SEED_PROFILE.education,
      stack: Array.isArray(siteData.stack) ? siteData.stack : SEED_PROFILE.stack,
      community: Array.isArray(siteData.community)
        ? siteData.community
        : SEED_PROFILE.community,
      faqs: Array.isArray(siteData.faqs) ? siteData.faqs : SEED_PROFILE.faqs,
      facts: Array.isArray(siteData.facts) ? siteData.facts : SEED_PROFILE.facts,
      moreWork: Array.isArray(siteData.moreWork)
        ? siteData.moreWork
        : SEED_PROFILE.moreWork,
    },
    projects: projects.length > 0 ? projects : [],
    certifications: certifications.length > 0 ? certifications : [],
    isEmptyDb,
    lastSavedAt,
  };
}

export async function saveSiteContent(profile: ProfileSeed): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in.');
  const path = 'siteContent/public';
  const visibility = normalizeVisibility(profile.sectionVisibility ?? DEFAULT_SECTION_VISIBILITY);
  try {
    await setDoc(doc(db, 'siteContent', 'public'), {
      name: profile.name.slice(0, 120),
      preferredName: (profile.preferredName || '').slice(0, 80),
      role: (profile.role || '').slice(0, 160),
      location: (profile.location || '').slice(0, 120),
      status: (profile.status || '').slice(0, 160),
      headline: profile.headline.slice(0, 160),
      tagline: (profile.tagline || '').slice(0, 200),
      about: profile.about.slice(0, 1500),
      email: profile.email.slice(0, 160),
      whatsappNumber: (profile.whatsappNumber || '').slice(0, 32),
      cvUrl: sanitizePathOrUrl(profile.cvUrl),
      seoTitle: (profile.seoTitle || '').slice(0, 120),
      seoDescription: (profile.seoDescription || '').slice(0, 300),
      ogImageUrl: sanitizePathOrUrl(profile.ogImageUrl),
      sectionVisibility: {
        education: visibility.education,
        certifications: visibility.certifications,
        whatsapp: visibility.whatsapp,
      },
      customAskFaqs: (profile.customAskFaqs || [])
        .slice(0, 30)
        .filter((item) => item.answer.trim() && item.keywords.length > 0)
        .map((item, idx) => ({
          id: String(item.id || `ask-${idx}`).slice(0, 80),
          keywords: item.keywords.slice(0, 20).map((k) => k.trim().slice(0, 50)).filter(Boolean),
          answer: item.answer.trim().slice(0, 1000),
        })),
      links: profile.links.slice(0, 10).map((l) => ({
        label: l.label.slice(0, 60),
        href: sanitizeUrl(l.href),
      })),
      experience: profile.experience.slice(0, 20),
      education: profile.education.slice(0, 20),
      stack: profile.stack.slice(0, 50).map((s) => s.slice(0, 60)),
      community: profile.community.slice(0, 30),
      faqs: profile.faqs.slice(0, 30),
      facts: profile.facts.slice(0, 8),
      moreWork: (profile.moreWork || []).slice(0, 30).map((r, idx) => ({
        id: String(r.id || `repo-${idx}`).slice(0, 80),
        title: String(r.title || '').trim().slice(0, 140),
        summary: String(r.summary || '').trim().slice(0, 400),
        liveUrl: sanitizeUrl(r.liveUrl),
        codeUrl: sanitizeUrl(r.codeUrl),
        published: r.published !== false,
      })),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveImageAsset(
  compressed: CompressedImage,
  kind: 'project' | 'certificate',
  published: boolean,
  existingId?: string
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in.');
  const imageId = existingId && /^[a-zA-Z0-9_-]+$/.test(existingId)
    ? existingId
    : makeSlugId(kind === 'certificate' ? 'certimg' : 'projimg');

  const path = `images/${imageId}`;
  try {
    await setDoc(doc(db, 'images', imageId), {
      id: imageId,
      kind,
      dataUrl: compressed.dataUrl,
      mimeType: compressed.mimeType,
      width: compressed.width,
      height: compressed.height,
      byteSize: compressed.byteSize,
      published,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    imageDataUrlCache.set(imageId, compressed.dataUrl);
    return imageId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteImageAsset(imageId?: string): Promise<void> {
  if (!imageId || !/^[a-zA-Z0-9_-]+$/.test(imageId)) return;
  try {
    await deleteDoc(doc(db, 'images', imageId));
  } catch (err) {
    console.warn(`Could not delete image asset ${imageId}:`, err);
  } finally {
    imageDataUrlCache.delete(imageId);
  }
}

export async function saveProject(project: ProjectItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in.');
  const docId =
    project.id && /^[a-zA-Z0-9_-]+$/.test(project.id)
      ? project.id
      : makeSlugId('proj', project.title);
  const path = `projects/${docId}`;
  const validImageId =
    project.imageId && /^[a-zA-Z0-9_-]+$/.test(project.imageId) ? project.imageId : '';
  const isPublished = Boolean(project.published ?? true);
  try {
    await setDoc(doc(db, 'projects', docId), {
      id: docId,
      title: project.title.slice(0, 120),
      status: project.status,
      summary: (project.summary || '').slice(0, 400),
      details: (project.details || '').slice(0, 2000),
      problem: (project.problem || '').slice(0, 1000),
      built: (project.built || '').slice(0, 1000),
      takeaway: (project.takeaway || '').slice(0, 1000),
      stack: (project.stack || []).slice(0, 15).map((s) => s.slice(0, 50)),
      liveUrl: sanitizeUrl(project.liveUrl),
      codeUrl: sanitizeUrl(project.codeUrl),
      imageId: validImageId,
      imageUrl: sanitizeUrl(project.imageUrl),
      previewKind: project.previewKind || 'portal',
      featured: Boolean(project.featured),
      published: isPublished,
      hidden: Boolean(project.hidden),
      order: Number.isFinite(project.order) ? Number(project.order) : 0,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    if (validImageId) {
      await updateDoc(doc(db, 'images', validImageId), {
        published: isPublished,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteProject(projectId: string, imageId?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
    if (imageId) {
      await deleteDoc(doc(db, 'images', imageId)).catch(() => {});
      imageDataUrlCache.delete(imageId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

export async function saveCertification(cert: CertificationItem): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in.');
  const docId =
    cert.id && /^[a-zA-Z0-9_-]+$/.test(cert.id)
      ? cert.id
      : makeSlugId('cert', cert.title);
  const path = `certifications/${docId}`;
  const validImageId =
    cert.imageId && /^[a-zA-Z0-9_-]+$/.test(cert.imageId) ? cert.imageId : '';
  const isPublished = Boolean(cert.published);
  try {
    await setDoc(doc(db, 'certifications', docId), {
      id: docId,
      title: cert.title.slice(0, 180),
      issuer: (cert.issuer || '').slice(0, 160),
      date: (cert.date || '').slice(0, 80),
      imageUrl: sanitizeUrl(cert.imageUrl),
      imageId: validImageId,
      verifyUrl: sanitizeUrl(cert.verifyUrl),
      order: Number.isFinite(cert.order) ? Number(cert.order) : 0,
      featured: cert.featured !== false,
      published: isPublished,
      hidden: Boolean(cert.hidden),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    if (validImageId) {
      await updateDoc(doc(db, 'images', validImageId), {
        published: isPublished,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCertification(certId: string, imageId?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'certifications', certId));
    if (imageId) {
      await deleteDoc(doc(db, 'images', imageId)).catch(() => {});
      imageDataUrlCache.delete(imageId);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `certifications/${certId}`);
  }
}

/**
 * One-time guarded seed importer: only fills empty collections/docs, never overwrites edits.
 */
export async function importSeedOnce(): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in.');

  const batch = writeBatch(db);
  let writes = 0;

  const siteSnap = await getDoc(doc(db, 'siteContent', 'public'));
  if (!siteSnap.exists()) {
    batch.set(doc(db, 'siteContent', 'public'), {
      name: SEED_PROFILE.name,
      preferredName: SEED_PROFILE.preferredName,
      role: SEED_PROFILE.role,
      location: SEED_PROFILE.location,
      status: SEED_PROFILE.status,
      headline: SEED_PROFILE.headline,
      tagline: SEED_PROFILE.tagline,
      about: SEED_PROFILE.about,
      email: SEED_PROFILE.email,
      whatsappNumber: SEED_PROFILE.whatsappNumber,
      cvUrl: SEED_PROFILE.cvUrl || '',
      seoTitle: SEED_PROFILE.seoTitle || '',
      seoDescription: SEED_PROFILE.seoDescription || '',
      ogImageUrl: SEED_PROFILE.ogImageUrl || '',
      sectionVisibility: SEED_PROFILE.sectionVisibility || DEFAULT_SECTION_VISIBILITY,
      customAskFaqs: SEED_PROFILE.customAskFaqs || [],
      links: SEED_PROFILE.links,
      experience: SEED_PROFILE.experience,
      education: SEED_PROFILE.education,
      stack: SEED_PROFILE.stack,
      community: SEED_PROFILE.community,
      faqs: SEED_PROFILE.faqs,
      facts: SEED_PROFILE.facts,
      moreWork: SEED_PROFILE.moreWork,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    writes += 1;
  }

  const projSnap = await getDocs(query(collection(db, 'projects'), limit(1)));
  if (projSnap.empty) {
    SEED_PROFILE.featuredProjects.forEach((p, idx) => {
      batch.set(doc(db, 'projects', p.id), {
        id: p.id,
        title: p.title,
        status: p.status,
        summary: p.summary,
        details: p.details,
        problem: p.problem || '',
        built: p.built || '',
        takeaway: p.takeaway || '',
        stack: p.stack,
        liveUrl: p.liveUrl || '',
        codeUrl: p.codeUrl || '',
        imageId: '',
        imageUrl: p.imageUrl || '',
        previewKind: p.previewKind,
        featured: true,
        published: true,
        hidden: false,
        order: idx,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
      writes += 1;
    });
  }

  const certSnap = await getDocs(query(collection(db, 'certifications'), limit(1)));
  if (certSnap.empty) {
    SEED_PROFILE.certifications.forEach((c, idx) => {
      batch.set(doc(db, 'certifications', c.id), {
        id: c.id,
        title: c.title,
        issuer: c.issuer || '',
        date: c.date || '',
        imageUrl: c.imageUrl || '',
        imageId: '',
        verifyUrl: c.verifyUrl || '',
        order: c.order ?? idx + 1,
        featured: c.featured !== false,
        published: c.published,
        hidden: Boolean(c.hidden),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
      writes += 1;
    });
  }

  if (writes === 0) {
    return 'Database already contains content — nothing was overwritten.';
  }

  try {
    await batch.commit();
    return `Imported ${writes} initial document(s).`;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch-seed');
  }
}
