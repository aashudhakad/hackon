'use client';

import Link from 'next/link';
import { ArrowRight, ListChecks, MessageSquareText, ShoppingBag } from 'lucide-react';

const STEPS = [
  {
    number: '01',
    title: 'Tell us what you need',
    description:
      'Type a dish, craving, or errand, speak into the mic, or snap a quick photo of a list or product.',
    icon: MessageSquareText,
  },
  {
    number: '02',
    title: 'Review your basket',
    description:
      'Pick an instant Budget, Balanced, or Premium basket in Flash Mode, or swap individual brands in Quick Mode.',
    icon: ListChecks,
  },
  {
    number: '03',
    title: 'Fast checkout',
    description:
      'Adjust quantities, add any extras, and place your order in a couple of taps with your basket saved automatically.',
    icon: ShoppingBag,
  },
];

const TEAM = [
  {
    initials: 'AD',
    name: 'Aayush Dhakad',
    role: 'Backend & AI/ML Developer',
  },
  {
    initials: 'SG',
    name: 'Shreshtha Garg',
    role: 'Backend & AI/ML Developer',
  },
  {
    initials: 'YR',
    name: 'Yash Rathore',
    role: 'Frontend Developer & Data Analyst',
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 pb-20 sm:px-6 sm:py-14">
      {/* 1. Intro */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <span className="inline-flex items-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
          About ClickOn
        </span>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Skip the search bar. Shop in one step.
        </h1>

        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          ClickOn turns everyday plans like cooking dinner, hosting movie night, or restocking breakfast
          into a ready-to-buy grocery basket. Instead of adding ten items one by one, you describe what
          you need and tweak the basket in seconds.
        </p>

        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)]"
          >
            Start shopping
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        </div>
      </section>

      {/* 2. How it works */}
      <section className="mt-10 sm:mt-12">
        <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">How it works</h2>
        <p className="mt-1 text-sm text-slate-600">Three quick steps from idea to checkout.</p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map(({ number, title, description, icon: Icon }) => (
            <article
              key={number}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <span className="text-xs font-bold tabular-nums text-slate-500">{number}</span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Team */}
      <section id="team" className="mt-10 scroll-mt-24 sm:mt-12">
        <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Team</h2>
        <p className="mt-1 text-sm text-slate-600">The people behind ClickOn.</p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEAM.map((member) => (
            <article
              key={member.name}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-base font-bold text-white">
                {member.initials}
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-slate-900">{member.name}</h3>
                <p className="mt-0.5 text-sm font-medium text-slate-600">{member.role}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
