import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, FileDown, Mail, MessageSquare } from 'lucide-react';
import type { ProfileSeed } from '../data/seed';
import { sanitizePathOrUrl } from '../lib/portfolioService';
import { MagneticAction } from './MagneticButton';

interface ContactSectionProps {
  profile: ProfileSeed;
}

type SubmitState = 'idle' | 'sending' | 'success' | 'error';

export function ContactSection({ profile }: ContactSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [feedback, setFeedback] = useState('');

  const buildMessageBody = () => {
    const lines = [
      message.trim(),
      '',
      name.trim() ? `Name: ${name.trim()}` : '',
      email.trim() ? `Email: ${email.trim()}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(profile.email);
      } else {
        const helper = document.createElement('textarea');
        helper.value = profile.email;
        helper.setAttribute('readonly', 'true');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setSubmitState('error');
      setFeedback(`Could not copy automatically. Email: ${profile.email}`);
    }
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedSubject || !trimmedMessage) {
      setSubmitState('error');
      setFeedback('Please fill in your name, email, subject, and message.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setSubmitState('error');
      setFeedback('Please enter a valid email address.');
      return;
    }

    setSubmitState('sending');
    setFeedback('Opening your email app with a prefilled draft…');

    try {
      const href = `mailto:${encodeURIComponent(profile.email)}?subject=${encodeURIComponent(
        trimmedSubject
      )}&body=${encodeURIComponent(buildMessageBody())}`;
      window.location.href = href;
      window.setTimeout(() => {
        setSubmitState('success');
        setFeedback(
          'Your email app should now be open with this draft prefilled. Review and press send yourself.'
        );
      }, 280);
    } catch {
      setSubmitState('error');
      setFeedback(`Could not launch your email app. Please email ${profile.email} directly.`);
    }
  };

  const cleanedWhatsapp = profile.whatsappNumber.replace(/[^\d]/g, '');
  const whatsappEnabled = profile.sectionVisibility?.whatsapp !== false;
  const hasWhatsapp = whatsappEnabled && cleanedWhatsapp.length >= 7;
  const cvUrl = sanitizePathOrUrl(profile.cvUrl);

  const whatsappHref = hasWhatsapp
    ? `https://wa.me/${cleanedWhatsapp}?text=${encodeURIComponent(
        [subject.trim(), buildMessageBody()].filter(Boolean).join('\n\n')
      )}`
    : '';

  return (
    <section
      id="contact"
      className="relative w-full bg-[var(--band)] band-ledger overflow-x-clip scroll-mt-16"
    >
      <div
        aria-hidden="true"
        className="hidden lg:block absolute top-0 bottom-0 left-2 w-5 sprocket-rail pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="hidden lg:block absolute top-0 bottom-0 right-2 w-5 sprocket-rail pointer-events-none"
      />

      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28 pb-24 sm:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left: Heading + direct links */}
          <div className="lg:col-span-5 space-y-6">
            <h2
              className="section-wdth-heading font-display font-extrabold text-[var(--ink)] tracking-[-0.03em] leading-[0.95]"
              style={{
                fontSize: 'clamp(2.3rem, 5vw, 4.2rem)',
                fontVariationSettings: "'wdth' 96",
              }}
            >
              Contact
            </h2>

            <p className="text-base sm:text-lg text-[var(--ink)] leading-relaxed max-w-[44ch]">
              {profile.status}. Reach out for software engineering roles, Django backend work or
              project collaborations.
            </p>

            <div className="pt-2 border-t border-[var(--rule-strong)] divide-y divide-[var(--rule)]">
              <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-xs text-[var(--ink-muted)] mb-0.5">Email</span>
                  <a
                    href={`mailto:${profile.email}`}
                    className="text-sm sm:text-base font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 break-all"
                  >
                    {profile.email}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-live="polite"
                  className="tactile-btn self-start sm:self-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                      <span className="text-[var(--accent)]">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Copy email</span>
                    </>
                  )}
                </button>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="text-sm text-[var(--ink-muted)]">Location</span>
                <span className="text-sm sm:text-base font-medium text-[var(--ink)]">
                  {profile.location}
                </span>
              </div>
              {profile.links.map((link) => (
                <div key={link.label} className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm text-[var(--ink-muted)]">{link.label}</span>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 min-h-[44px] text-sm sm:text-base font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              ))}
              {cvUrl && (
                <div className="py-4">
                  <a
                    href={cvUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tactile-btn inline-flex items-center gap-2 min-h-[44px] px-4 text-sm font-medium border border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap"
                  >
                    <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Download CV</span>
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Right: Prefill contact form */}
          <div className="lg:col-span-7 bg-[var(--paper)] border border-[var(--rule-strong)] p-5 sm:p-8 lg:p-10">
            <form onSubmit={handleSendEmail} noValidate className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-[var(--ink)]">Name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (submitState === 'error') setSubmitState('idle');
                    }}
                    placeholder="Your name"
                    className="w-full min-h-[44px] px-3.5 text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-[var(--ink)]">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (submitState === 'error') setSubmitState('idle');
                    }}
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] px-3.5 text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--ink)]">Subject</span>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (submitState === 'error') setSubmitState('idle');
                  }}
                  placeholder="Internship, project collaboration, or question"
                  className="w-full min-h-[44px] px-3.5 text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--ink)]">Message</span>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (submitState === 'error') setSubmitState('idle');
                  }}
                  placeholder="Write your message here"
                  className="w-full p-3.5 text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] resize-y"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitState === 'sending'}
                  className="tactile-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submitState === 'sending' ? 'Opening email…' : 'Send via Email'}</span>
                </button>

                {hasWhatsapp && (
                  <MagneticAction
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Send via WhatsApp</span>
                  </MagneticAction>
                )}
              </div>

              {submitState === 'error' && feedback && (
                <p
                  role="alert"
                  className="text-sm font-medium px-3.5 py-2.5 border border-[var(--rule-strong)] bg-[var(--highlight)] text-[var(--highlight-ink)]"
                >
                  {feedback}
                </p>
              )}

              {submitState === 'success' && feedback && (
                <p
                  role="status"
                  className="text-sm font-medium px-3.5 py-2.5 border border-[var(--accent)] text-[var(--accent)] bg-[var(--band)]"
                >
                  {feedback}
                </p>
              )}

              {submitState === 'idle' && (
                <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                  Opens your email app with this draft prefilled — review and press send yourself.
                </p>
              )}
              {submitState === 'sending' && feedback && (
                <p role="status" className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                  {feedback}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
