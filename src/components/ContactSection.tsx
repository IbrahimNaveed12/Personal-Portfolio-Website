import React, { useState } from 'react';
import { ArrowUpRight, Mail, MessageSquare } from 'lucide-react';
import type { ProfileSeed } from '../data/seed';
import { MagneticAction } from './MagneticButton';

interface ContactSectionProps {
  profile: ProfileSeed;
}

export function ContactSection({ profile }: ContactSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');

  const buildMessageBody = () => {
    const lines = [
      message.trim(),
      '',
      name.trim() ? `Name: ${name.trim()}` : '',
      email.trim() ? `Email: ${email.trim()}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const mailSubject = subject.trim() || `Inquiry from ${name.trim() || 'portfolio visitor'}`;
    const body = buildMessageBody();
    const href = `mailto:${encodeURIComponent(profile.email)}?subject=${encodeURIComponent(
      mailSubject
    )}&body=${encodeURIComponent(body)}`;
    setNotice(
      'Your email app should open with this draft prefilled. Review it and press send yourself.'
    );
    window.location.href = href;
  };

  const cleanedWhatsapp = profile.whatsappNumber.replace(/[^\d]/g, '');
  const hasWhatsapp = cleanedWhatsapp.length >= 7;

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

      <div className="relative z-10 w-full max-w-[1360px] mx-auto px-safe py-20 sm:py-24 lg:py-28">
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
              <div className="py-3.5 flex items-center justify-between gap-4">
                <span className="text-sm text-[var(--ink-muted)]">Email</span>
                <a
                  href={`mailto:${profile.email}`}
                  className="text-sm sm:text-base font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 break-all text-right"
                >
                  {profile.email}
                </a>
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
                    className="inline-flex items-center gap-1 text-sm sm:text-base font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Prefill contact form */}
          <div className="lg:col-span-7 bg-[var(--paper)] border border-[var(--rule-strong)] p-6 sm:p-8 lg:p-10">
            <form onSubmit={handleSendEmail} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-[var(--ink)]">Name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full h-11 px-3.5 text-sm sm:text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-[var(--ink)]">Email</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3.5 text-sm sm:text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--ink)]">Subject</span>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Internship, project collaboration, or question"
                  className="w-full h-11 px-3.5 text-sm sm:text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-medium text-[var(--ink)]">Message</span>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your message here"
                  className="w-full p-3.5 text-sm sm:text-base bg-transparent border border-[var(--rule-strong)] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none resize-y"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="tactile-btn inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Send via Email</span>
                </button>

                {hasWhatsapp && (
                  <MagneticAction
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-medium border border-[var(--rule-strong)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Send via WhatsApp</span>
                  </MagneticAction>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                This opens your email app with the message prefilled — you must press send yourself.
                {notice ? ` ${notice}` : ''}
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
