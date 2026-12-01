"use client";

// Enlaces personales recién creados: solo se ven una vez (en la base queda el hash), así que se copian aquí.
export function Enlaces({ enlaces, aviso, copiar }: { enlaces: { nombre: string; rol: string; url: string }[]; aviso: string; copiar: string }) {
  if (!enlaces.length) return null;
  return (
    <div className="mt-3 rounded-xl bg-[var(--color-bone)] p-3">
      <p className="mb-2 text-xs text-ink-soft">{aviso}</p>
      {enlaces.map((e) => (
        <div key={e.url} className="flex items-center gap-2 py-1 text-xs">
          <span className="min-w-0 flex-1 truncate">
            <b>{e.nombre}</b> <span className="text-ink-soft">({e.rol})</span> · <span className="text-ink-soft">{e.url}</span>
          </span>
          <button className="chip cursor-pointer" onClick={() => navigator.clipboard?.writeText(e.url)}>
            {copiar}
          </button>
        </div>
      ))}
    </div>
  );
}
