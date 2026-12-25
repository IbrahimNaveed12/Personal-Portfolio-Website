import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import type { CertificationItem } from '../data/seed';

interface CertificationsSectionProps {
  items: CertificationItem[];
  surface?: 'paper' | 'band';
  excludeIds?: string[];
}

/**
 * Archival certificate gallery with white document mattes (eliminates dark/black
 * letterbox bars in both light and dark themes) and a full-screen zoomable viewer.
 */
export function CertificationsSection({
  items,
  surface = 'band',
  excludeIds = [],
}: CertificationsSectionProps) {
  const sectionBg = surface === 'band' ? 'bg-[var(--band)] band-ledger' : 'bg-[var(--paper)]';
  const cardBg = surface === 'band' ? 'bg-[var(--paper)]' : 'bg-[var(--band)]';
  const published = items
    .filter((item) => item.published && item.hidden !== true && !excludeIds.includes(item.id))
    .sort((a, b) => a.order - b.order);

  const featuredCerts = published.filter((c) => c.featured !== false);
  const extraCerts = published.filter((c) => c.featured === false);

  const [activeCert, setActiveCert] = useState<CertificationItem | null>(null);
  const [portraitMap, setPortraitMap] = useState<Record<string, boolean>>({});
  const [showMoreCerts, setShowMoreCerts] = useState(false);

  const isPortrait = (cert: CertificationItem) => {
    if (cert.id in portraitMap) return portraitMap[cert.id];
    return cert.id === 'cert-jamwah-offer';
  };

  const openCert = (cert: CertificationItem) => {
    setActiveCert(cert);
  };

  const closeCert = () => {
    setActiveCert(null);
  };

  const handleImgLoad = (id: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const isTall = img.naturalHeight > img.naturalWidth * 1.05;
    setPortraitMap((prev) => (prev[id] === isTall ? prev : { ...prev, [id]: isTall }));
  };

  const renderCertGroup = (group: CertificationItem[]) => {
    const portraitItems = group.filter((c) => isPortrait(c));
    const landscapeItems = group.filter((c) => !isPortrait(c));

    return (
      <>
        {portraitItems.length > 0 && (
          <div className="mt-10 space-y-6">
            {portraitItems.map((cert) => (
              <article
                key={cert.id}
                className={`${cardBg} border border-[var(--rule-strong)] p-5 sm:p-6 lg:p-7 flex flex-col sm:flex-row items-start sm:items-center gap-6 sm:gap-8`}
              >
                <button
                  type="button"
                  onClick={() => openCert(cert)}
                  aria-label={`Open ${cert.title}`}
                  className="w-full max-w-[240px] sm:w-44 md:w-48 shrink-0 aspect-[800/1130] bg-white border border-[var(--rule)] p-1.5 overflow-hidden cursor-pointer focus-visible:outline-2 mx-auto sm:mx-0"
                >
                  {cert.imageUrl ? (
                    <img
                      src={cert.imageUrl}
                      alt={`${cert.title}${cert.issuer ? ` issued by ${cert.issuer}` : ''} — Muhammad Ibrahim Naveed`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onLoad={(e) => handleImgLoad(cert.id, e)}
                      className="w-full h-full object-contain bg-white"
                    />
                  ) : (
                    <div className="w-full h-full p-4 flex flex-col justify-between border border-double border-[var(--rule)]">
                      <span className="text-[10px] font-code text-[var(--ink-muted)]">DOCUMENT</span>
                      <p className="font-display font-bold text-sm text-[var(--ink)]">{cert.title}</p>
                      <span className="text-[11px] text-[var(--ink-muted)]">No image yet</span>
                    </div>
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-3">
                  {(cert.issuer || cert.date) && (
                    <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
                      {cert.issuer}
                      {cert.issuer && cert.date && <span className="mx-2">·</span>}
                      {cert.date}
                    </p>
                  )}

                  <h3 className="font-display font-bold text-xl sm:text-2xl lg:text-[1.7rem] text-[var(--ink)] leading-snug [text-wrap:balance]">
                    <button
                      type="button"
                      onClick={() => openCert(cert)}
                      className="text-left hover:text-[var(--accent)] transition-colors cursor-pointer"
                    >
                      {cert.title}
                    </button>
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
                    <button
                      type="button"
                      onClick={() => openCert(cert)}
                      className="tactile-btn inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                    >
                      <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>View full letter</span>
                    </button>

                    {cert.verifyUrl && (
                      <a
                        href={cert.verifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
                      >
                        <span>Verify certificate</span>
                        <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {landscapeItems.length > 0 && (
          <div className="mt-6 sm:mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {landscapeItems.map((cert) => (
              <article
                key={cert.id}
                className={`h-full flex flex-col ${cardBg} border border-[var(--rule-strong)]`}
              >
                <button
                  type="button"
                  onClick={() => openCert(cert)}
                  className="w-full text-left flex-1 flex flex-col p-4 sm:p-5 cursor-pointer group focus-visible:outline-2"
                >
                  <div className="w-full aspect-[1.41/1] bg-white border border-[var(--rule)] overflow-hidden flex items-center justify-center mb-4 p-1.5">
                    {cert.imageUrl ? (
                      <img
                        src={cert.imageUrl}
                        alt={`${cert.title}${cert.issuer ? ` issued by ${cert.issuer}` : ''} — Muhammad Ibrahim Naveed`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onLoad={(e) => handleImgLoad(cert.id, e)}
                        className="w-full h-full object-contain bg-white"
                      />
                    ) : (
                      <div className="w-full h-full p-5 flex flex-col justify-between border-[3px] border-double border-neutral-300 bg-white">
                        <span className="text-[11px] font-code text-neutral-500">
                          CERTIFICATE
                        </span>
                        <p className="font-display font-bold text-base sm:text-lg text-neutral-900 leading-snug [text-wrap:balance]">
                          {cert.title}
                        </p>
                        <span className="text-xs text-neutral-500">
                          Image not uploaded yet
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 w-full mt-auto">
                    <div className="flex items-start justify-between gap-2.5">
                      <h3 className="font-display font-bold text-base sm:text-lg text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug">
                        {cert.title}
                      </h3>
                      <Maximize2
                        className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                    </div>

                    {(cert.issuer || cert.date) && (
                      <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-snug">
                        {cert.issuer}
                        {cert.issuer && cert.date && <span className="mx-1.5">·</span>}
                        {cert.date}
                      </p>
                    )}
                  </div>
                </button>

                {cert.verifyUrl && (
                  <div className="mt-auto px-4 sm:px-5 py-2 border-t border-[var(--rule)]">
                    <a
                      href={cert.verifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-medium text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
                    >
                      <span>Verify certificate</span>
                      <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </>
    );
  };

  return (
    <section
      id="certifications"
      className={`relative w-full ${sectionBg} overflow-x-clip scroll-mt-16`}
    >
      <div
        aria-hidden="true"
        className="hidden lg:block absolute top-0 bottom-0 left-2 w-5 sprocket-rail pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="hidden lg:block absolute top-0 bottom-0 right-2 w-5 sprocket-rail pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[var(--rule-strong)]">
          <div className="space-y-3">
            <h2
              className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
              style={{
                fontSize: 'clamp(2.2rem, 4.8vw, 4rem)',
                fontVariationSettings: "'wdth' 96",
              }}
            >
              Certifications
            </h2>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] max-w-[54ch]">
              Tap any document to open it full screen and zoom in.
            </p>
          </div>
          <p className="text-sm text-[var(--ink-muted)] tabular-nums shrink-0">
            {extraCerts.length > 0
              ? `${featuredCerts.length} featured · ${extraCerts.length} more`
              : `${published.length} listed`}
          </p>
        </div>

        {/* Main featured certificates */}
        {featuredCerts.length > 0 && renderCertGroup(featuredCerts)}

        {/* Collapsible non-featured certificates ("Show more" / "Show less") */}
        {extraCerts.length > 0 && (
          <div className="mt-10 space-y-2">
            <div className="flex justify-center sm:justify-start">
              <button
                type="button"
                aria-expanded={showMoreCerts}
                aria-controls="more-certifications-list"
                onClick={() => setShowMoreCerts((prev) => !prev)}
                className="tactile-btn inline-flex items-center gap-2 min-h-[44px] px-5 text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:border-[var(--accent)] active:text-[var(--accent)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>
                  {showMoreCerts ? 'Show less' : `Show more (${extraCerts.length})`}
                </span>
                {showMoreCerts ? (
                  <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>

            {showMoreCerts && (
              <div id="more-certifications-list">{renderCertGroup(extraCerts)}</div>
            )}
          </div>
        )}
      </div>

      {/* Full-screen zoomable viewer with archival white document backing */}
      {activeCert && <CertificateLightbox cert={activeCert} onClose={closeCert} />}
    </section>
  );
}

interface CertificateLightboxProps {
  cert: CertificationItem;
  onClose: () => void;
}

/**
 * Reusable full-screen archival document viewer with keyboard zoom controls.
 */
export function CertificateLightbox({ cert, onClose }: CertificateLightboxProps) {
  const [zoom, setZoom] = useState<number>(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      if (e.key === '-') setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--paper)] text-[var(--ink)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-safe py-3 border-b border-[var(--rule-strong)] shrink-0">
        <div className="min-w-0">
          <h3
            id="cert-modal-title"
            className="font-display font-bold text-base sm:text-lg text-[var(--ink)] truncate"
          >
            {cert.title}
          </h3>
          {(cert.issuer || cert.date) && (
            <p className="text-xs text-[var(--ink-muted)] truncate">
              {cert.issuer}
              {cert.issuer && cert.date && ' · '}
              {cert.date}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="tactile-btn inline-flex items-center justify-center w-10 h-10 border border-[var(--rule-strong)] disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="text-xs font-code tabular-nums w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 3}
            aria-label="Zoom in"
            className="tactile-btn inline-flex items-center justify-center w-10 h-10 border border-[var(--rule-strong)] disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset zoom"
              className="tactile-btn inline-flex items-center justify-center w-10 h-10 border border-[var(--rule-strong)] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {cert.verifyUrl && (
            <a
              href={cert.verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn inline-flex items-center gap-1.5 h-10 px-3 text-xs sm:text-sm font-medium bg-[var(--accent)] text-[var(--accent-ink)] whitespace-nowrap"
            >
              <span>Verify certificate</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close certificate viewer"
            className="tactile-btn inline-flex items-center justify-center w-10 h-10 border border-[var(--rule-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 sm:p-8 flex items-center justify-center bg-[var(--band)]">
        <div
          className="transition-transform duration-150 ease-out origin-center"
          style={{ transform: `scale(${zoom})` }}
        >
          {cert.imageUrl ? (
            <div className="bg-white p-2 sm:p-3 border border-[var(--rule-strong)]">
              <img
                src={cert.imageUrl}
                alt={`${cert.title}${cert.issuer ? ` issued by ${cert.issuer}` : ''} — Muhammad Ibrahim Naveed`}
                referrerPolicy="no-referrer"
                className="block max-w-[90vw] max-h-[76svh] w-auto h-auto object-contain bg-white"
              />
            </div>
          ) : (
            <div className="w-[min(88vw,760px)] aspect-[1.41/1] bg-white border-4 border-double border-neutral-300 p-8 sm:p-12 flex flex-col justify-between">
              <div className="text-xs font-code text-neutral-500">CERTIFICATE RECORD</div>
              <div className="space-y-3">
                <h4 className="font-display font-extrabold text-2xl sm:text-4xl text-neutral-900 leading-tight [text-wrap:balance]">
                  {cert.title}
                </h4>
                {(cert.issuer || cert.date) && (
                  <p className="text-sm sm:text-base text-neutral-600">
                    {cert.issuer}
                    {cert.issuer && cert.date && ' · '}
                    {cert.date}
                  </p>
                )}
              </div>
              <p className="text-xs sm:text-sm text-neutral-500">
                Certificate image has not been uploaded yet.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
