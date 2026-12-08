export default function SetupScreen() {
  return (
    <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
      <section className="mx-auto max-w-2xl rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl shadow-black/30 sm:p-10">
        <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 3 4.5 6v5.5c0 4.4 3.2 7.8 7.5 9.5 4.3-1.7 7.5-5.1 7.5-9.5V6L12 3Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-300">Operations Event Platform</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">Connect your identity provider</h1>
        <p className="mt-3 leading-7 text-slate-400">
          The dashboard uses your OIDC access token to call tenant-scoped API endpoints. Add the public SPA client settings to a local environment file to continue.
        </p>
        <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-950 p-5">
          <p className="text-sm font-medium text-slate-200">Create <code className="rounded bg-slate-800 px-2 py-1 text-cyan-200">frontend/.env.local</code></p>
          <pre className="mt-4 overflow-x-auto text-sm leading-7 text-slate-300"><code><span>VITE_OIDC_AUTHORITY=https://your-issuer.example.com</span><br /><span>VITE_OIDC_CLIENT_ID=your-spa-client-id</span></code></pre>
        </div>
        <p className="mt-5 text-sm leading-6 text-slate-500">
          Register <span className="font-mono text-slate-400">http://localhost:5173/</span> as a redirect URI and allow it as a browser origin in your OIDC provider. The client ID is public; never put a client secret in this file.
        </p>
      </section>
    </main>
  );
}
