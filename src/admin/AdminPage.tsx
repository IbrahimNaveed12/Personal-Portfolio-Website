import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  Eye,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  SEED_PROFILE,
  type CertificationItem,
  type ProfileSeed,
  type ProjectItem,
  type ProjectStatus,
} from '../data/seed';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import { compressImageInBrowser } from '../lib/imageCompressor';
import {
  deleteCertification,
  deleteProject,
  importSeedOnce,
  loadAdminData,
  saveCertification,
  saveImageAsset,
  saveProject,
  saveSiteContent,
} from '../lib/portfolioService';
import { ThemeToggle } from '../components/ThemeToggle';

type AdminTab = 'content' | 'projects' | 'certifications' | 'backup';

interface AdminPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onGoHome: () => void;
}

export default function AdminPage({ isDark, onToggleTheme, onGoHome }: AdminPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('content');
  const [loading, setLoading] = useState(false);
  const [busyMessage, setBusyMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [isEmptyDb, setIsEmptyDb] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);

  const [site, setSite] = useState<ProfileSeed>(SEED_PROFILE);
  const [stackText, setStackText] = useState(SEED_PROFILE.stack.join(', '));
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [certs, setCerts] = useState<CertificationItem[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const isAuthorized = Boolean(
    user &&
      user.emailVerified &&
      (user.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()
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

  // Load Firestore data once authorized admin signs in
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
      setDirty(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady && isAuthorized) {
      refreshData();
    }
  }, [authReady, isAuthorized]);

  const handleSignIn = async () => {
    setErrorMessage('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handleSignOut = async () => {
    if (dirty && !window.confirm('You have unsaved changes. Sign out anyway?')) return;
    await signOut(auth);
    setDirty(false);
  };

  const handleImportSeed = async () => {
    setBusyMessage('Importing seed content...');
    setErrorMessage('');
    setStatusMessage('');
    try {
      const msg = await importSeedOnce();
      setStatusMessage(msg);
      await refreshData();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Seed import failed.');
    } finally {
      setBusyMessage('');
    }
  };

  const handlePublishSiteContent = async () => {
    setConfirmPublishOpen(false);
    setBusyMessage('Publishing site content...');
    setErrorMessage('');
    setStatusMessage('');
    try {
      const cleanedStack = stackText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await saveSiteContent({ ...site, stack: cleanedStack });
      setSite((prev) => ({ ...prev, stack: cleanedStack }));
      setDirty(false);
      setIsEmptyDb(false);
      setStatusMessage('Published site content live.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setBusyMessage('');
    }
  };

  // Project helpers
  const addProject = () => {
    const newProj: ProjectItem = {
      id: `proj-${Date.now().toString(36)}`,
      title: 'New Project',
      status: 'in development',
      summary: '',
      details: '',
      stack: [],
      liveUrl: '',
      codeUrl: '',
      imageId: '',
      imageUrl: '',
      featured: true,
      published: false,
      order: projects.length,
      previewKind: 'portal',
    };
    setProjects((prev) => [...prev, newProj]);
    setDirty(true);
  };

  const updateProjectField = <K extends keyof ProjectItem>(
    idx: number,
    key: K,
    value: ProjectItem[K]
  ) => {
    setProjects((prev) => prev.map((p, i) => (i === idx ? { ...p, [key]: value } : p)));
    setDirty(true);
  };

  const moveProject = (from: number, to: number) => {
    if (to < 0 || to >= projects.length || from === to) return;
    setProjects((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy.map((p, i) => ({ ...p, order: i }));
    });
    setDirty(true);
  };

  const handleSaveProject = async (idx: number) => {
    const proj = projects[idx];
    setBusyMessage(`Saving "${proj.title}"...`);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await saveProject({ ...proj, order: idx });
      setStatusMessage(`Saved project "${proj.title}".`);
      setDirty(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save project.');
    } finally {
      setBusyMessage('');
    }
  };

  const handleDeleteProject = async (idx: number) => {
    const proj = projects[idx];
    if (!window.confirm(`Delete project "${proj.title}"?`)) return;
    setBusyMessage(`Deleting "${proj.title}"...`);
    setErrorMessage('');
    try {
      await deleteProject(proj.id, proj.imageId);
      setProjects((prev) => prev.filter((_, i) => i !== idx));
      setStatusMessage(`Deleted "${proj.title}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setBusyMessage('');
    }
  };

  const handleProjectImageUpload = async (idx: number, file?: File) => {
    if (!file) return;
    const proj = projects[idx];
    setBusyMessage('Compressing project image (<200KB)...');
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
      setStatusMessage(
        `Uploaded compressed image (${Math.round(compressed.byteSize / 1024)} KB). Click Save project to link it.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setBusyMessage('');
    }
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
      published: false,
    };
    setCerts((prev) => [...prev, newCert]);
    setDirty(true);
  };

  const updateCertField = <K extends keyof CertificationItem>(
    idx: number,
    key: K,
    value: CertificationItem[K]
  ) => {
    setCerts((prev) => prev.map((c, i) => (i === idx ? { ...c, [key]: value } : c)));
    setDirty(true);
  };

  const moveCert = (from: number, to: number) => {
    if (to < 0 || to >= certs.length || from === to) return;
    setCerts((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy.map((c, i) => ({ ...c, order: i + 1 }));
    });
    setDirty(true);
  };

  const handleSaveCert = async (idx: number) => {
    const cert = certs[idx];
    setBusyMessage(`Saving "${cert.title}"...`);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await saveCertification({ ...cert, order: idx + 1 });
      setStatusMessage(`Saved certificate "${cert.title}".`);
      setDirty(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save certificate.');
    } finally {
      setBusyMessage('');
    }
  };

  const handleDeleteCert = async (idx: number) => {
    const cert = certs[idx];
    if (!window.confirm(`Delete certificate "${cert.title}"?`)) return;
    setBusyMessage(`Deleting "${cert.title}"...`);
    setErrorMessage('');
    try {
      await deleteCertification(cert.id, cert.imageId);
      setCerts((prev) => prev.filter((_, i) => i !== idx));
      setStatusMessage(`Deleted "${cert.title}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete certificate.');
    } finally {
      setBusyMessage('');
    }
  };

  const handleCertImageUpload = async (idx: number, file?: File) => {
    if (!file) return;
    const cert = certs[idx];
    setBusyMessage('Compressing certificate (~1600px sharp WebP)...');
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
      setStatusMessage(
        `Uploaded certificate image (${compressed.width}×${compressed.height}, ${Math.round(
          compressed.byteSize / 1024
        )} KB). Click Save certificate to link it.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Certificate upload failed.');
    } finally {
      setBusyMessage('');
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
    URL.revokeObjectURL(url);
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
      }
      if (Array.isArray(parsed.projects)) setProjects(parsed.projects);
      if (Array.isArray(parsed.certifications)) setCerts(parsed.certifications);
      setDirty(true);
      setStatusMessage('Loaded JSON into editor. Review and click Publish / Save to write live.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid JSON backup file.');
    }
  };

  const updateSiteField = <K extends keyof ProfileSeed>(key: K, value: ProfileSeed[K]) => {
    setSite((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const goBackSafely = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave admin?')) return;
    onGoHome();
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
            <p className="text-sm text-[var(--accent)] border border-[var(--accent)] p-3">
              {errorMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSignIn}
              className="h-11 px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="h-11 px-4 text-sm border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer"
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
              onClick={handleSignOut}
              className="h-10 px-4 text-sm font-medium bg-[var(--ink)] text-[var(--paper)] cursor-pointer"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="h-10 px-4 text-sm border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer"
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
      {/* Slim admin header */}
      <header className="sticky top-0 z-30 bg-[var(--paper)] border-b border-[var(--rule-strong)] px-safe py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goBackSafely}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-sm border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Site</span>
            </button>
            <h1 className="font-display font-bold text-lg">Admin</h1>
            {dirty && (
              <span className="text-xs font-medium bg-[var(--highlight)] text-[var(--highlight-ink)] px-2 py-0.5">
                Unsaved changes
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={handleSignOut}
              className="h-10 px-3 text-sm border border-[var(--rule-strong)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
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
              <p className="text-sm p-3 border border-[var(--accent)] text-[var(--accent)] bg-[var(--band)]">
                {statusMessage}
              </p>
            )}
            {errorMessage && (
              <p className="text-sm p-3 border border-[var(--accent)] bg-[var(--highlight)] text-[var(--highlight-ink)]">
                {errorMessage}
              </p>
            )}
          </div>
        )}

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
              className="h-10 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer shrink-0 whitespace-nowrap"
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
            ['certifications', `Certifications (${certs.length})`],
            ['backup', 'Backup / Import'],
          ] as [AdminTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`h-10 px-4 text-sm font-medium border cursor-pointer whitespace-nowrap ${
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
                    Edit hero, About Me, links, WhatsApp number, SEO, experience, education, stack, community and FAQs.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="inline-flex items-center gap-1.5 h-10 px-4 text-sm border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmPublishOpen(true)}
                      disabled={Boolean(busyMessage)}
                      className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>Publish changes</span>
                    </button>
                  </div>
                </div>

                {/* Core fields */}
                <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-[var(--rule-strong)] bg-[var(--band)] p-5">
                  <h2 className="sm:col-span-2 font-display font-bold text-lg pb-2 border-b border-[var(--rule)]">
                    Hero, Profile & SEO
                  </h2>
                  {([
                    ['name', 'Full Name'],
                    ['preferredName', 'Preferred Name'],
                    ['role', 'Role'],
                    ['location', 'Location'],
                    ['status', 'Availability Status'],
                    ['headline', 'Hero Headline'],
                    ['tagline', 'Hero Tagline'],
                    ['email', 'Email Address'],
                    ['whatsappNumber', 'WhatsApp Number (leave blank to hide button)'],
                    ['seoTitle', 'SEO Page Title'],
                  ] as [keyof ProfileSeed, string][]).map(([key, label]) => (
                    <label key={key} className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--ink-muted)]">{label}</span>
                      <input
                        type="text"
                        value={String(site[key] || '')}
                        onChange={(e) => updateSiteField(key, e.target.value as never)}
                        className="w-full h-10 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                      />
                    </label>
                  ))}

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">About Me Copy</span>
                    <textarea
                      rows={3}
                      value={site.about}
                      onChange={(e) => updateSiteField('about', e.target.value)}
                      className="w-full p-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">SEO Description</span>
                    <textarea
                      rows={2}
                      value={site.seoDescription || ''}
                      onChange={(e) => updateSiteField('seoDescription', e.target.value)}
                      className="w-full p-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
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
                        setDirty(true);
                      }}
                      className="w-full p-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)] text-[var(--ink)]"
                    />
                  </label>
                </section>

                {/* Experience */}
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
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 h-8 px-3 text-xs border border-[var(--rule-strong)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add
                    </button>
                  </div>
                  {site.experience.map((exp, i) => (
                    <div key={exp.id} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[var(--paper)] border border-[var(--rule)]">
                      <input
                        placeholder="Role"
                        value={exp.role}
                        onChange={(e) => {
                          const next = [...site.experience];
                          next[i] = { ...exp, role: e.target.value };
                          updateSiteField('experience', next);
                        }}
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Company"
                        value={exp.company}
                        onChange={(e) => {
                          const next = [...site.experience];
                          next[i] = { ...exp, company: e.target.value };
                          updateSiteField('experience', next);
                        }}
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Period"
                        value={exp.period}
                        onChange={(e) => {
                          const next = [...site.experience];
                          next[i] = { ...exp, period: e.target.value };
                          updateSiteField('experience', next);
                        }}
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Mode (e.g. Remote)"
                        value={exp.mode}
                        onChange={(e) => {
                          const next = [...site.experience];
                          next[i] = { ...exp, mode: e.target.value };
                          updateSiteField('experience', next);
                        }}
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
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
                        className="sm:col-span-2 p-2.5 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => updateSiteField('experience', site.experience.filter((_, idx) => idx !== i))}
                        className="justify-self-start inline-flex items-center gap-1 text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
                      </button>
                    </div>
                  ))}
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
                      className="inline-flex items-center gap-1 h-8 px-3 text-xs border border-[var(--rule-strong)] cursor-pointer"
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
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Institution"
                        value={edu.institution}
                        onChange={(e) => {
                          const next = [...site.education];
                          next[i] = { ...edu, institution: e.target.value };
                          updateSiteField('education', next);
                        }}
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Period"
                        value={edu.period}
                        onChange={(e) => {
                          const next = [...site.education];
                          next[i] = { ...edu, period: e.target.value };
                          updateSiteField('education', next);
                        }}
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <input
                        placeholder="Status (optional)"
                        value={edu.status || ''}
                        onChange={(e) => {
                          const next = [...site.education];
                          next[i] = { ...edu, status: e.target.value };
                          updateSiteField('education', next);
                        }}
                        className="h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => updateSiteField('education', site.education.filter((_, idx) => idx !== i))}
                        className="justify-self-start inline-flex items-center gap-1 text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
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
                      className="inline-flex items-center gap-1 h-8 px-3 text-xs border border-[var(--rule-strong)] cursor-pointer"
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
                        className="flex-1 h-10 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                      />
                      <button
                        type="button"
                        onClick={() => updateSiteField('community', site.community.filter((_, idx) => idx !== i))}
                        aria-label="Remove community item"
                        className="h-10 w-10 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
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
                      className="inline-flex items-center gap-1 h-8 px-3 text-xs border border-[var(--rule-strong)] cursor-pointer"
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
                        className="w-full h-9 px-3 text-sm border border-[var(--rule-strong)] bg-transparent"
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
                        className="w-full p-2.5 text-sm border border-[var(--rule-strong)] bg-transparent"
                      />
                      <button
                        type="button"
                        onClick={() => updateSiteField('faqs', site.faqs.filter((_, idx) => idx !== i))}
                        className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            )}

            {/* ---- TAB: PROJECTS ---- */}
            {activeTab === 'projects' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[var(--ink-muted)]">
                    Drag cards (or use arrow buttons on phone) to reorder. Project images compress to WebP under 200KB inside Firestore.
                  </p>
                  <button
                    type="button"
                    onClick={addProject}
                    className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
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

                {projects.map((proj, idx) => (
                  <div
                    key={proj.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) moveProject(dragIndex, idx);
                      setDragIndex(null);
                    }}
                    className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
                      <span className="font-display font-bold text-base">
                        {idx + 1}. {proj.title || 'Untitled'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveProject(idx, idx - 1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="w-8 h-8 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveProject(idx, idx + 1)}
                          disabled={idx === projects.length - 1}
                          aria-label="Move down"
                          className="w-8 h-8 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(idx)}
                          aria-label="Delete project"
                          className="w-8 h-8 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Title</span>
                        <input
                          value={proj.title}
                          onChange={(e) => updateProjectField(idx, 'title', e.target.value)}
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Status</span>
                        <select
                          value={proj.status}
                          onChange={(e) =>
                            updateProjectField(idx, 'status', e.target.value as ProjectStatus)
                          }
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        >
                          <option value="live">live</option>
                          <option value="publishing soon">publishing soon</option>
                          <option value="in development">in development</option>
                          <option value="concept preview">concept preview</option>
                        </select>
                      </label>

                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Summary</span>
                        <input
                          value={proj.summary}
                          onChange={(e) => updateProjectField(idx, 'summary', e.target.value)}
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>

                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Details</span>
                        <textarea
                          rows={2}
                          value={proj.details}
                          onChange={(e) => updateProjectField(idx, 'details', e.target.value)}
                          className="w-full p-2.5 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Live URL</span>
                        <input
                          value={proj.liveUrl || ''}
                          onChange={(e) => updateProjectField(idx, 'liveUrl', e.target.value)}
                          placeholder="https://..."
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Code URL</span>
                        <input
                          value={proj.codeUrl || ''}
                          onChange={(e) => updateProjectField(idx, 'codeUrl', e.target.value)}
                          placeholder="https://github.com/..."
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>

                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Stack tags (comma-separated)</span>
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
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--rule)]">
                      <div className="flex flex-wrap items-center gap-4 text-sm">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(proj.published)}
                            onChange={(e) => updateProjectField(idx, 'published', e.target.checked)}
                          />
                          <span>Published</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(proj.featured)}
                            onChange={(e) => updateProjectField(idx, 'featured', e.target.checked)}
                          />
                          <span>Featured</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] cursor-pointer hover:underline">
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Upload WebP (&lt;200KB)</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleProjectImageUpload(idx, e.target.files?.[0])}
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
                        className="h-9 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                      >
                        Save project
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ---- TAB: CERTIFICATIONS ---- */}
            {activeTab === 'certifications' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[var(--ink-muted)]">
                    Uploaded certificate images keep ~1600px sharpness and compress to WebP in their own Firestore document.
                  </p>
                  <button
                    type="button"
                    onClick={addCert}
                    className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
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

                {certs.map((cert, idx) => (
                  <div
                    key={cert.id}
                    className="border border-[var(--rule-strong)] bg-[var(--band)] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
                      <span className="font-display font-bold text-base">
                        {idx + 1}. {cert.title || 'Untitled'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveCert(idx, idx - 1)}
                          disabled={idx === 0}
                          aria-label="Move up"
                          className="w-8 h-8 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCert(idx, idx + 1)}
                          disabled={idx === certs.length - 1}
                          aria-label="Move down"
                          className="w-8 h-8 border border-[var(--rule-strong)] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCert(idx)}
                          aria-label="Delete certificate"
                          className="w-8 h-8 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Title</span>
                        <input
                          value={cert.title}
                          onChange={(e) => updateCertField(idx, 'title', e.target.value)}
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Issuer</span>
                        <input
                          value={cert.issuer}
                          onChange={(e) => updateCertField(idx, 'issuer', e.target.value)}
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs text-[var(--ink-muted)]">Date</span>
                        <input
                          value={cert.date}
                          onChange={(e) => updateCertField(idx, 'date', e.target.value)}
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Verification URL (optional)</span>
                        <input
                          value={cert.verifyUrl}
                          onChange={(e) => updateCertField(idx, 'verifyUrl', e.target.value)}
                          placeholder="https://..."
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs text-[var(--ink-muted)]">Image path / URL (optional)</span>
                        <input
                          value={cert.imageUrl}
                          onChange={(e) => updateCertField(idx, 'imageUrl', e.target.value)}
                          className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--rule-strong)]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--rule)]">
                      <div className="flex flex-wrap items-center gap-4 text-sm">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={cert.published}
                            onChange={(e) => updateCertField(idx, 'published', e.target.checked)}
                          />
                          <span>Published</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] cursor-pointer hover:underline">
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Upload image (~1600px)</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleCertImageUpload(idx, e.target.files?.[0])}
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
                        className="h-9 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                      >
                        Save certificate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ---- TAB: BACKUP ---- */}
            {activeTab === 'backup' && (
              <div className="border border-[var(--rule-strong)] bg-[var(--band)] p-6 space-y-5">
                <h2 className="font-display font-bold text-xl">JSON Backup & Restore</h2>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed max-w-[60ch]">
                  Download all site text, projects and certificates as a JSON snapshot before large edits, or import a saved JSON file into the editor to review before publishing.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Export JSON</span>
                  </button>
                  <label className="inline-flex items-center gap-2 h-10 px-4 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] cursor-pointer hover:border-[var(--accent)]">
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
              <p><strong>WhatsApp:</strong> {site.whatsappNumber || '(hidden — not set)'}</p>
              <p><strong>Stack:</strong> {stackText}</p>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--rule)]">
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="h-9 px-4 text-sm border border-[var(--rule-strong)] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  setConfirmPublishOpen(true);
                }}
                className="h-9 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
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
              This will immediately update the live public portfolio for all visitors via Firestore real-time sync.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmPublishOpen(false)}
                className="h-9 px-4 text-sm border border-[var(--rule-strong)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePublishSiteContent}
                className="h-9 px-4 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
              >
                Confirm publish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
