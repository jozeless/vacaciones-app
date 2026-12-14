import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { client } from "./client";
import "./style.css";

function Login() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        setBusy(true);
        try {
          const { error } = await client!.auth.signInWithPassword({
            email: String(fields.get("email")),
            password: String(fields.get("password")),
          });
          setError(!!error);
        } catch {
          setError(true);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1>Iniciar sesión</h1>
      <p>Accede a los viajes que compartes con tu familia.</p>
      <label>
        Correo electrónico
        <input name="email" autoComplete="email" required type="email" />
      </label>
      <label>
        Contraseña
        <input
          name="password"
          autoComplete="current-password"
          required
          type="password"
        />
      </label>
      {error && (
        <p role="alert">
          No se pudo iniciar sesión. Revisa tus datos y la conexión.
        </p>
      )}
      <button disabled={busy || !client}>
        {busy ? "Conectando…" : "Entrar →"}
      </button>
      {!client && (
        <aside>
          Para activar el acceso, configura la URL y la clave pública de
          Supabase en .env.local.
        </aside>
      )}
    </form>
  );
}
type Trip = { id: string; name: string };
function Trips() {
  const [list, setList] = useState<Trip[]>([]),
    [id, select] = useState(""),
    [counts, setCounts] = useState<Record<string, number>>({}),
    [status, setStatus] = useState("Cargando…");
  useEffect(() => {
    let live = true;
    async function refresh() {
      if (!id) {
        const { data, error } = await client!
          .from("vac_trips")
          .select("id,name")
          .order("name");
        if (error) throw error;
        if (live) setList(data);
      } else {
        const totals: Record<string, number> = {};
        for (let start = 0; live;) {
          const { data, error } = await client!
            .from("vac_records")
            .select("kind")
            .eq("trip_id", id)
            .order("id")
            .range(start, start + 499);
          if (error) throw error;
          for (const row of data)
            totals[row.kind] = (totals[row.kind] ?? 0) + 1;
          if (!data.length) break;
          start += data.length;
        }
        if (live) setCounts(totals);
      }
      if (live) setStatus("");
    }
    refresh().catch(() => {
      if (live) setStatus("Error de lectura. Recarga la página.");
    });
    return () => {
      live = false;
    };
  }, [id]);
  return (
    <section>
      <h1>Mis viajes</h1>
      <select
        aria-label="Viaje"
        value={id}
        onChange={(e) => {
          setStatus("Cargando…");
          select(e.target.value);
        }}
      >
        <option value="">Selecciona un viaje</option>
        {list.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      {status ? (
        <p role="status">{status}</p>
      ) : !list.length ? (
        <p>Sin viajes asignados.</p>
      ) : (
        id && (
          <>
            <h2>Diagnóstico de importación</h2>
            {Object.keys(counts).length ? (
              Object.entries(counts)
                .sort()
                .map(([kind, n]) => (
                  <div className="row" key={kind}>
                    {kind}
                    <strong>{n}</strong>
                  </div>
                ))
            ) : (
              <p>Sin registros.</p>
            )}
          </>
        )
      )}
      <button onClick={() => client!.auth.signOut({ scope: "local" })}>
        Cerrar sesión
      </button>
    </section>
  );
}
function App() {
  const [user, setUser] = useState<string | null | undefined>(
    client ? undefined : null,
  );
  useEffect(() => {
    const sub = client?.auth.onAuthStateChange((_, session) =>
      setUser(session?.user.id ?? null),
    );
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  return (
    <main>
      <header>
        <svg
          width="34"
          height="34"
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="16" cy="16" r="14" />
          <path d="M22 9l-3 10-10 4 4-10z" />
          <path d="M13 13l6 6" />
        </svg>
        Viajes en familia
      </header>
      {user === undefined ? (
        <p>Cargando…</p>
      ) : user ? (
        <Trips key={user} />
      ) : (
        <Login />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
