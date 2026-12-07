import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { Gym, NewGym } from "../api/types";
import { gymLine } from "../lib/gyms";
import { gymChanged } from "../lib/invalidate";
import { emptyGymForm, GymForm } from "./GymForm";
import { errMsg } from "../stores/auth";
import { btn, rowCard } from "../lib/ui";

export function CreateGym({ initialName, onCreated }: { initialName: string; onCreated: (g: Gym) => void }) {
  const [form, setForm] = useState(emptyGymForm(initialName));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similar, setSimilar] = useState<Gym[] | null>(null);

  async function create(force: boolean) {
    const body: NewGym = { name: form.name.trim() };
    if (form.chain.trim()) body.chain = form.chain.trim();
    if (form.area.trim()) body.area = form.area.trim();
    if (form.city.trim()) body.city = form.city.trim();
    if (form.maps_url.trim()) body.maps_url = form.maps_url.trim();
    if (form.address.trim()) body.address = form.address.trim();
    if (form.state.trim()) body.state = form.state.trim();
    if (form.country_code) body.country_code = form.country_code;
    if (force) body.force = true;
    setBusy(true);
    setError(null);
    try {
      const gym = await api.createGym(body);
      void gymChanged();
      onCreated(gym);
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.status === 409) {
        const list = (e.data as { similar?: Gym[] } | undefined)?.similar;
        setSimilar(Array.isArray(list) ? list : []);
      } else {
        setError(errMsg(e));
      }
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (form.name.trim()) void create(false);
  };
  if (similar) {
    return (
      <div className="flex flex-col gap-4 text-left">
        <h3 className="text-[0.8125rem] font-[650] tracking-[0.06em] text-dim uppercase">{similar.length ? "Did you mean…?" : "Possible duplicate"}</h3>
        <ul className="flex flex-col gap-2">
          {similar.map((g) => (
            <li key={g.id}>
              <button className={rowCard} onClick={() => onCreated(g)}>
                <span className="font-[650]">{g.name}</span>
                <span className="text-dim text-[0.875rem]">{[gymLine(g), g.address].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
        <button className={btn()} onClick={() => void create(true)} disabled={busy}>Create anyway</button>
        <button className={btn("quiet")} onClick={() => setSimilar(null)}>Edit details</button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4 text-left" onSubmit={onSubmit}>
      <GymForm value={form} onChange={setForm} />
      {error && <p className="text-danger" role="alert">{error}</p>}
      <button className={btn("primary", "big")} disabled={busy || !form.name.trim()}>
        {busy ? "Creating…" : "Create gym"}
      </button>
    </form>
  );
}
