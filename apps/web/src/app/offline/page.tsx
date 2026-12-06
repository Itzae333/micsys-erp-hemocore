export default function OfflinePage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-6 text-center px-6 bg-white">
      <div className="w-20 h-20 rounded-2xl bg-brand-50 flex items-center justify-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#C8102E"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="2" y1="2" x2="22" y2="22" />
          <path d="M8.5 16.5a5 5 0 0 1 7 0" />
          <path d="M2 8.82a15 15 0 0 1 4.17-2.65" />
          <path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76" />
          <path d="M16.85 11.25a10 10 0 0 1 2.22 1.68" />
          <path d="M5 12.99a10 10 0 0 1 5.24-2.38" />
          <line x1="12" y1="20" x2="12.01" y2="20" />
        </svg>
      </div>

      <div className="flex flex-col gap-2 max-w-xs">
        <h1 className="text-display-md font-bold text-ink-900">Sin conexión</h1>
        <p className="text-body text-ink-500">
          No hay conexión a internet. Los datos de las sesiones activas de hoy siguen disponibles.
        </p>
      </div>

      <a
        href="/sala"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition-colors"
      >
        Ver sala de hoy
      </a>
    </div>
  );
}
