import React, { useEffect, useState } from 'react';
import { MessageSquareText, Search, X } from 'lucide-react';
import type { ProfileSeed } from '../data/seed';

interface AskPanelProps {
  profile: ProfileSeed;
}

interface LookupEntry {
  topic: string;
  keywords: string[];
  answer: string;
  custom?: boolean;
}

function buildIndex(profile: ProfileSeed): LookupEntry[] {
  const featuredNames = profile.featuredProjects.map((p) => p.title).join(', ');
  const moreNames = profile.moreWork.map((m) => m.title).join(', ');
  const certNames = profile.certifications.map((c) => c.title).join('; ');
  const commText = profile.community.map((c) => c.text).join('. ');
  const eduText = profile.education
    .map((e) => `${e.degree} at ${e.institution} (${e.period}${e.status ? `, ${e.status}` : ''})`)
    .join('; ');
  const expText = profile.experience
    .map((e) => `${e.role} at ${e.company} (${e.mode}, ${e.period}). ${e.summary}`)
    .join(' ');

  const showEdu = profile.sectionVisibility?.education !== false;
  const showCerts = profile.sectionVisibility?.certifications !== false;

  const customEntries: LookupEntry[] = (profile.customAskFaqs || [])
    .filter((item) => item.answer.trim() && item.keywords.length > 0)
    .map((item, idx) => ({
      topic: item.keywords[0] || `Custom ${idx + 1}`,
      keywords: item.keywords.map((k) => k.trim().toLowerCase()).filter(Boolean),
      answer: item.answer.trim(),
      custom: true,
    }));

  const builtInEntries: LookupEntry[] = [
    {
      topic: 'Projects',
      keywords: [
        'project',
        'projects',
        'built',
        'build',
        'app',
        'apps',
        'nts',
        'nat',
        'hiretrack',
        'bookstore',
        'api',
        'task',
        'nexus',
        'bank',
        'calculator',
        'java',
        'portfolio',
      ],
      answer: `Featured projects: ${featuredNames}. More work: ${moreNames}.`,
    },
    {
      topic: 'Internship',
      keywords: ['intern', 'internship', 'experience', 'work', 'job', 'jamwah', 'django', 'role'],
      answer: expText,
    },
    {
      topic: 'Stack',
      keywords: [
        'stack',
        'tech',
        'technology',
        'technologies',
        'skill',
        'skills',
        'language',
        'languages',
        'framework',
        'database',
        'tool',
        'tools',
        'python',
        'javascript',
        'firebase',
        'next',
        'tailwind',
        'three',
        'sqlite',
        'mongodb',
      ],
      answer: `Tools and languages listed on this site: ${profile.stack.join(', ')}.`,
    },
    ...(showEdu
      ? [
          {
            topic: 'Education',
            keywords: [
              'study',
              'studies',
              'education',
              'degree',
              'university',
              'comsats',
              'college',
              'school',
              'fccu',
              'matric',
              'ics',
              'bs',
            ],
            answer: `Education: ${eduText}.`,
          },
        ]
      : []),
    ...(showCerts
      ? [
          {
            topic: 'Certifications',
            keywords: [
              'cert',
              'certificate',
              'certificates',
              'certification',
              'certifications',
              'workshop',
              'microsoft',
              'git',
              'genai',
              'generative',
            ],
            answer: `Certifications listed: ${certNames}.`,
          },
        ]
      : []),
    {
      topic: 'Community',
      keywords: ['community', 'hackathon', 'codelogix', 'robotics', 'booklet', 'revision', 'session', 'freshers', 'volunteer'],
      answer: `${commText}.`,
    },
    {
      topic: 'Contact',
      keywords: ['contact', 'email', 'reach', 'hire', 'available', 'availability', 'linkedin', 'github', 'discord', 'instagram', 'location', 'lahore'],
      answer: `${profile.name} is based in ${profile.location} and is ${profile.status.toLowerCase()}. Email: ${profile.email}.`,
    },
  ];

  return [...customEntries, ...builtInEntries];
}

function findAnswer(query: string, entries: LookupEntry[]): string {
  const q = query.trim().toLowerCase();
  if (!q) return '';

  const tokens = q.split(/[^a-z0-9]+/).filter(Boolean);
  let bestEntry: LookupEntry | null = null;
  let bestScore = 0;

  for (const entry of entries) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (!kw) continue;
      if (q.includes(kw)) score += 2;
      if (tokens.includes(kw)) score += 2;
    }
    // Owner-defined custom replies take precedence on matches/ties
    if (score > 0 && entry.custom) {
      score += 3;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry && bestScore > 0) {
    return bestEntry.answer;
  }

  return 'No matching detail was found on this page. Try asking about projects, internship, stack, education, certifications, community or contact.';
}

export function AskPanel({ profile }: AskPanelProps) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ question: string; answer: string } | null>(null);

  const entries = buildIndex(profile);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 300);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const runQuery = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setResult({ question: trimmed, answer: findAnswer(trimmed, entries) });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runQuery(query);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!visible && !open) return null;

  return (
    <div
      className="fixed z-40 transition-opacity duration-200"
      style={{
        right: 'max(1rem, env(safe-area-inset-right))',
        bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
      }}
    >
      {open ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Ask about Ibrahim"
          className="w-[min(calc(100vw-2rem),372px)] bg-[var(--paper)] border-2 border-[var(--rule-strong)] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--rule)] pb-3">
            <div>
              <h3 className="font-display font-bold text-base text-[var(--ink)]">
                Ask about Ibrahim
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 leading-snug">
                Keyword lookup from this page’s content — not an AI model.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close panel"
              className="tactile-btn w-11 h-11 border border-[var(--rule-strong)] inline-flex items-center justify-center text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <label htmlFor="ask-ibrahim-input" className="sr-only">
              Search site content
            </label>
            <input
              id="ask-ibrahim-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. internship, stack, contact"
              className="flex-1 min-w-0 h-11 px-3 text-base bg-[var(--band)] border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              aria-label="Look up answer"
              className="tactile-btn h-11 w-11 inline-flex items-center justify-center bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {entries
              .filter((e) => !e.custom)
              .slice(0, 6)
              .map((entry) => (
                <button
                  key={entry.topic}
                  type="button"
                  onClick={() => runQuery(entry.topic)}
                  className="tactile-btn min-h-[38px] px-3 text-xs font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                >
                  {entry.topic}
                </button>
              ))}
          </div>

          {result && (
            <div className="pt-3 border-t border-[var(--rule)] space-y-1.5 max-h-44 overflow-y-auto">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Topic: {result.question}
              </p>
              <p className="text-sm text-[var(--ink)] leading-relaxed">{result.answer}</p>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="tactile-btn inline-flex items-center gap-2 min-h-[44px] px-4 text-sm font-semibold bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] border border-[var(--rule-strong)] cursor-pointer whitespace-nowrap"
        >
          <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Ask about Ibrahim</span>
        </button>
      )}
    </div>
  );
}
