import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import type { Gym, GymUpdate } from "../api/types";
import { cityOptions, loadCities, loadCountries, loadStates, stateCode, type CitiesByState } from "../lib/geo";
import { useGymChains } from "../lib/queries";
import type { Option } from "../lib/typeahead";
import { toastError, toastInfo } from "../lib/toast";
import { errMsg, useAuth } from "../stores/auth";
import { Typeahead } from "./Typeahead";
import { btn, cx, field } from "../lib/ui";

/** What the form edits: every field is a string; blank means "none". */
export interface GymFormValues {
  name: string;
  chain: string;
  area: string;
  address: string;
  city: string;
  state: string;
  country_code: string;
  maps_url: string;
}

export const emptyGymForm = (name = ""): GymFormValues => ({
  name, chain: "", area: "", address: "", city: "", state: "", country_code: "", maps_url: "",
});

export const gymToForm = (g: Gym): GymFormValues => ({
  name: g.name,
  chain: g.chain ?? "",
  area: g.area ?? "",
  address: g.address ?? "",
  city: g.city ?? "",
  state: g.state ?? "",
  country_code: g.country_code ?? "",
  maps_url: g.maps_url ?? "",
});

/** Only what differs from `before`, trimmed; a field emptied by the user is sent blank, which clears it. */
export function formDiff(before: GymFormValues, after: GymFormValues): GymUpdate {
  const out: GymUpdate = {};
  for (const k of Object.keys(after) as (keyof GymFormValues)[]) {
    const v = after[k].trim();
    if (v !== before[k].trim()) out[k] = v;
  }
  return out;
}

/** The fields of a gym: used for adding one and for editing one. */
export function GymForm({ value, onChange }: { value: GymFormValues; onChange: (v: GymFormValues) => void }) {
  const set = (patch: Partial<GymFormValues>) => onChange({ ...value, ...patch });
  const [countries, setCountries] = useState<Option[]>([]);
  const [states, setStates] = useState<Option[]>([]);
  const [cities, setCities] = useState<CitiesByState>({});
  const [code, setCode] = useState<string | null>(null);
  const chains = useGymChains();
  const staff = useAuth((s) => s.user?.role !== undefined && s.user.role !== "user");

  useEffect(() => {
    let live = true;
    void loadCountries().then((c) => live && setCountries(c));
    return () => {
      live = false;
    };
  }, []);

  const country = value.country_code;
  useEffect(() => {
    let live = true;
    setStates([]);
    setCities({});
    if (country) {
      void loadStates(country).then((s) => live && setStates(s));
      void loadCities(country).then((c) => live && setCities(c));
    }
    return () => {
      live = false;
    };
  }, [country]);

  // Cities are filed under the state's code, the gym stores its name.
  useEffect(() => {
    let live = true;
    setCode(null);
    if (country && value.state) void stateCode(country, value.state).then((c) => live && setCode(c));
    return () => {
      live = false;
    };
  }, [country, value.state]);

  const cityList = useMemo(() => cityOptions(cities, code), [cities, code]);
  // A gym may still carry a chain that is not on the list; keep it selectable so it is not shown as blank.
  const chainList = useMemo(() => {
    const names = value.chain && !chains.some((c) => c.toLowerCase() === value.chain.toLowerCase()) ? [...chains, value.chain] : chains;
    return names.map((c) => ({ value: c, label: c }));
  }, [chains, value.chain]);

  return (
    <>
      <label className={field}>
        <span>Name</span>
        <input value={value.name} required maxLength={200} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <Typeahead
        label="Chain (optional)"
        // Anyone picks from the list; moderators may type a new chain, which adds it to the list.
        mode={staff ? "free" : "pick"}
        options={chainList}
        value={value.chain}
        onChange={(chain) => set({ chain })}
        placeholder={staff ? "e.g. Cult, Gold's Gym (new names are added)" : "Pick a chain"}
      />
      {!staff && <RequestChain />}
      <Typeahead
        label="Country (optional)"
        mode="pick"
        options={countries}
        value={value.country_code}
        // A different country makes the old state and city meaningless.
        onChange={(country_code) => set(country_code === value.country_code ? {} : { country_code, state: "", city: "" })}
      />
      {/* No states in the data for some countries: then there is nothing to pick, and no field. */}
      {(states.length > 0 || value.state) && (
        <Typeahead
          label="State (optional)"
          mode="pick"
          options={states.length ? states : [{ value: value.state, label: value.state }]}
          value={value.state}
          onChange={(state) => set(state === value.state ? {} : { state, city: "" })}
        />
      )}
      <Typeahead label="City (optional)" mode="free" options={cityList} value={value.city} onChange={(city) => set({ city })} />
      <label className={field}>
        <span>Area (optional)</span>
        <input value={value.area} maxLength={200} placeholder="Neighbourhood, e.g. Aundh" onChange={(e) => set({ area: e.target.value })} />
      </label>
      <label className={field}>
        <span>Address (optional)</span>
        <input value={value.address} maxLength={200} onChange={(e) => set({ address: e.target.value })} />
      </label>
      <label className={field}>
        <span>Google Maps link (optional)</span>
        <input type="url" inputMode="url" placeholder="https://maps.app.goo.gl/…" value={value.maps_url} onChange={(e) => set({ maps_url: e.target.value })} />
      </label>
    </>
  );
}

/** Not on the list: ask a moderator to add the chain. Inline rather than a form, because this sits inside the gym form. */
function RequestChain() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    try {
      await api.requestGymChain(n);
      toastInfo(`Asked for ${n}. A moderator will look at it.`);
      setName("");
      setOpen(false);
    } catch (e) {
      toastError(`Couldn't send the request: ${errMsg(e)}`);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <p className="text-dim text-[0.875rem]">
        Not listed? Leave it blank, or <button type="button" className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-accent underline" onClick={() => setOpen(true)}>ask for the chain</button>.
      </p>
    );
  }
  return (
    <div className="flex items-end gap-2">
      <label className={cx(field, "min-w-0 flex-1")}>
        <span className="sr-only">Chain to ask for</span>
        <input
          value={name}
          maxLength={200}
          autoFocus
          autoComplete="off"
          placeholder="Chain name, e.g. Gold's Gym"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void send();
            }
          }}
        />
      </label>
      <button type="button" className={btn()} disabled={busy || !name.trim()} onClick={() => void send()}>Ask</button>
    </div>
  );
}
