import Link from "next/link";

import { LEGAL_LINKS, LEGAL_UPDATED, type LegalField } from "@/lib/site";

import { PageHeader } from "./PageHeader";

export type LegalSection = { id: string; title: string; content: React.ReactNode };

type Props = {
  title: string;
  description: string;
  sections: LegalSection[];
  current: (typeof LEGAL_LINKS)[number]["href"];
};

/** Mise en page commune des pages légales : sommaire, sections numérotées, liens entre pages. */
export function LegalPage({ title, description, sections, current }: Props) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[260px_1fr] lg:gap-12">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav aria-label="Sommaire" className="rounded-2xl border border-ink-200 bg-ink-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-500">Sommaire</p>
            <ol className="mt-3 space-y-1 text-sm">
              {sections.map((section, i) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex gap-2 rounded-lg px-2 py-1.5 text-ink-700 transition-colors hover:bg-white hover:text-primary-600"
                  >
                    <span className="font-bold text-primary-600">{i + 1}.</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <nav aria-label="Autres informations légales" className="mt-4 space-y-1 text-sm">
            {LEGAL_LINKS.filter((link) => link.href !== current).map((link) => (
              <Link key={link.href} href={link.href} className="block px-2 py-1.5 font-semibold text-primary-600 hover:underline">
                {link.label} →
              </Link>
            ))}
          </nav>
        </aside>

        <article className="min-w-0 max-w-3xl">
          <p className="text-sm text-ink-500">Dernière mise à jour : {LEGAL_UPDATED}</p>
          {sections.map((section, i) => (
            <section key={section.id} id={section.id} className="scroll-mt-28 border-b border-ink-200 py-7 last:border-0">
              <h2 className="text-xl font-extrabold text-ink-950 sm:text-2xl">
                <span className="text-primary-600">{i + 1}.</span> {section.title}
              </h2>
              <div className="mt-4 space-y-3 leading-relaxed text-ink-700 [&_a]:font-semibold [&_a]:text-primary-600 [&_a:hover]:underline [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-ink-950">
                {section.content}
              </div>
            </section>
          ))}
        </article>
      </div>
    </>
  );
}

/**
 * Information légale lue dans la configuration. Absente : signalée en développement
 * (à compléter avant la mise en ligne), rien n'est affiché en production.
 */
export function LegalValue({ field }: { field: LegalField }) {
  if (field.value) return <>{field.value}</>;
  if (process.env.NODE_ENV === "production") return null;
  return (
    <mark className="rounded bg-amber-100 px-1.5 py-0.5 text-sm font-semibold text-amber-900">
      À compléter : {field.env}
    </mark>
  );
}

/** Tableau « libellé : valeur » ; en production, les lignes sans valeur sont omises. */
export function LegalFacts({ fields }: { fields: LegalField[] }) {
  const shown = process.env.NODE_ENV === "production" ? fields.filter((f) => f.value) : fields;
  if (shown.length === 0) return null;
  return (
    <dl className="divide-y divide-ink-200 overflow-hidden rounded-2xl border border-ink-200">
      {shown.map((field) => (
        <div key={field.env} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[40%_1fr] sm:gap-4">
          <dt className="font-medium text-ink-500">{field.label}</dt>
          <dd className="font-semibold text-ink-900">
            <LegalValue field={field} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
