"use client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center sm:py-24">
      <h1 className="text-2xl font-bold text-ink-950 sm:text-3xl">Le catalogue est momentanément indisponible</h1>
      <p className="mt-4 text-ink-500">Nous n&apos;arrivons pas à joindre le serveur. Réessayez dans quelques instants.</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-8 min-h-11">
        Réessayer
      </button>
    </div>
  );
}
