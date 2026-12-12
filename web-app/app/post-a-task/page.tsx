"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import RegionSelector from "@/components/RegionSelector";
import { formatMoney, getStoredUser, REGIONS } from "@/lib/regions";
import { API_URL } from "@/lib/api";
import SiteLogo from "@/components/SiteLogo";
import { coordinatesFromMapPin, currentJobLocation, jobDirections } from "@/lib/job-location";

type Category = { id: number; name: string; slug: string; description?: string | null };
type ScheduleTimezones = {
  canada: { default: string; provinces: Record<string, string> };
  default: string;
};

function calendarDate(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);

  return ["year", "month", "day"].map((part) => parts.find(({ type }) => type === part)?.value).join("-");
}

type FormState = {
  service_category_id: number | null; title: string; description: string;
  address_line_1: string; city: string; province: string; postal_code: string; country: string;
  latitude: string; longitude: string; share_phone: boolean;
  scheduled_date: string; scheduled_start_time: string; scheduled_end_time: string;
  is_time_flexible: boolean; pricing_type: "hourly" | "fixed" | "flexible";
  budget_min: string; budget_max: string;
};

const initialForm: FormState = {
  service_category_id: null, title: "", description: "", address_line_1: "",
  city: "Toronto", province: "Ontario", postal_code: "", country: "Canada",
  latitude: "", longitude: "", share_phone: false,
  scheduled_date: "", scheduled_start_time: "09:00", scheduled_end_time: "12:00",
  is_time_flexible: false, pricing_type: "flexible", budget_min: "", budget_max: "",
};

function getToken() {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("urbanhelphub_token") || localStorage.getItem("urbanhelphub_token");
}

function firstError(errors?: Record<string, string[]>) {
  return errors ? Object.values(errors).flat()[0] : undefined;
}

export default function PostATaskPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormState>(initialForm);
  const [scheduleTimezones, setScheduleTimezones] = useState<ScheduleTimezones | null>(null);
  const [clock, setClock] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [mapPin, setMapPin] = useState("");
  const [pendingProfileId, setPendingProfileId] = useState<number | null>(null);
  const [eligibility, setEligibility] = useState<{ ready: boolean; missing: string[] } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ message: string; matches: number } | null>(null);
  const [editTask, setEditTask] = useState<{ id: number; updatedAt: string } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const locationRequest = useRef<AbortController | null>(null);
  useEffect(() => () => locationRequest.current?.abort(), []);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const [currency, setCurrency] = useState("CAD");

  useEffect(() => {
    async function load() {
      const token = getToken();
      if (!token) { router.replace("/login"); return; }
      try {
        const storedUser = getStoredUser();
        const storedCountryCode = typeof storedUser?.country_code === "string" ? storedUser.country_code : "CA";
        const region = REGIONS.find((item) => item.countryCode === storedCountryCode);
        if (region) {
          setCurrency(region.currency);
          setForm((current) => ({ ...current, country: region.country }));
        }
        const response = await fetch(`${API_URL}/service-categories`, { headers: { Accept: "application/json" }, cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to load services.");
        setCategories(result.data || []);
        setScheduleTimezones(result.schedule_timezones ?? null);
        setClock(new Date());
        const requestedTask = new URLSearchParams(window.location.search).get("edit");
        const profileResponse = await fetch(`${API_URL}/customer/profile`, {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const profile = await profileResponse.json();
        if (!profileResponse.ok) throw new Error(profile.message || "Unable to check your Customer profile.");
        setEligibility(profile.data.eligibility);
        const pendingId = Number(profile.data.pending?.id);
        if (Number.isSafeInteger(pendingId) && pendingId > 0) setPendingProfileId(pendingId);
        if (requestedTask !== null) {
          const taskResponse = await fetch(`${API_URL}/customer/tasks`, {
            headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
            cache: "no-store",
          });
          const taskResult = await taskResponse.json();
          if (!taskResponse.ok) throw new Error(taskResult.message || "Unable to load your task.");
          const task = taskResult.data?.find((item: { id: number }) => String(item.id) === requestedTask);
          if (!task?.can_edit) throw new Error("This task is unavailable for editing.");
          setEditTask({ id: task.id, updatedAt: task.updated_at });
          setCurrency(task.currency || "CAD");
          setForm({
            service_category_id: task.service_category_id, title: task.title || "", description: task.description || "",
            address_line_1: task.address_line_1 || "", city: task.city || "", province: task.province || "",
            postal_code: task.postal_code || "", country: task.country || "",
            latitude: String(task.latitude ?? ""), longitude: String(task.longitude ?? ""), share_phone: Boolean(Number(task.share_phone)),
            scheduled_date: task.scheduled_date || "", scheduled_start_time: task.scheduled_start_time?.slice(0, 5) || "",
            scheduled_end_time: task.scheduled_end_time?.slice(0, 5) || "", is_time_flexible: Boolean(task.is_time_flexible),
            pricing_type: task.pricing_type, budget_min: String(task.budget_min ?? ""), budget_max: String(task.budget_max ?? ""),
          });
        }

      } catch (err) {
        setLoadFailed(true);
        setError(err instanceof Error ? err.message : "Unable to load services.");
      } finally { setLoading(false); }
    }
    load();
  }, [router]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const isCanadianTask = ["canada", "ca"].includes(form.country.trim().toLowerCase());
  const timezone = isCanadianTask
    ? scheduleTimezones?.canada.provinces[form.province.trim().toLowerCase()] ?? scheduleTimezones?.canada.default
    : scheduleTimezones?.default;
  const minimumDate = clock && timezone ? calendarDate(clock, timezone) : undefined;

  const selectedCategory = useMemo(() => categories.find((item) => item.id === form.service_category_id), [categories, form.service_category_id]);
  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    const addressChanged = ["address_line_1", "city", "province", "postal_code", "country"].includes(key);
    if (addressChanged || key === "latitude" || key === "longitude") setLocationConfirmed(false);
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function setPin(latitude: number, longitude: number) {
    setLocationConfirmed(false);
    setForm((current) => ({ ...current, latitude: latitude.toFixed(7), longitude: longitude.toFixed(7) }));
  }

  async function locateTask() {
    const request = new AbortController();
    locationRequest.current = request;
    setLocating(true);
    setLocationError("");
    try {
      const position = await currentJobLocation(request.signal);
      setPin(position.latitude, position.longitude);
    } catch (err) {
      if (!request.signal.aborted) setLocationError(err instanceof Error ? err.message : "Could not get the task location.");
    } finally {
      locationRequest.current = null;
      setLocating(false);
    }
  }

  function useMapPin() {
    const pin = coordinatesFromMapPin(mapPin);
    if (!pin) {
      setLocationError("Paste decimal coordinates or a full Google Maps URL containing the pin. For a short link, open it in a browser and copy the full URL, or copy the pin’s coordinates.");
      return;
    }

    setLocationError("");
    setPin(pin.latitude, pin.longitude);
  }

  function selectCategory(categoryId: number) {
    setForm((current) => {
      if (current.service_category_id === categoryId) return current;

      return {
        ...current,
        service_category_id: categoryId,
        title: editTask ? current.title : "",
        description: editTask ? current.description : "",
      };
    });
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || loading || loadFailed || locating || !eligibility?.ready) return;
    if (!jobDirections(form.latitude, form.longitude) || !locationConfirmed) { setError("Confirm the task GPS location before submitting."); return; }
    const token = getToken();
    if (!token) { router.replace("/login"); return; }
    setSubmitting(true); setError("");
    try {
      const response = await fetch(`${API_URL}/customer/tasks${editTask ? `/${editTask.id}/details` : ""}`, {
        method: editTask ? "PUT" : "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...form, expected_updated_at: editTask?.updatedAt, budget_min: form.budget_min || null, budget_max: form.budget_max || null, scheduled_end_time: form.scheduled_end_time || null }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(firstError(result.errors) || result.message || "Unable to publish this task.");
      setSuccess({ message: result.message, matches: Number(result.data?.matched_helpers || 0) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to publish this task.");
    } finally { setSubmitting(false); }
  }

  if (success) {
    return <main className="grid min-h-screen place-items-center bg-slate-50 px-5"><section className="w-full max-w-xl rounded-[32px] border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12"><SiteLogo href="/dashboard/" /><div className="mx-auto mt-6 grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-3xl text-emerald-700">✓</div><p className="mt-6 text-sm font-black uppercase tracking-[0.16em] text-[var(--green)]">Task submitted</p><h1 className="mt-2 text-3xl font-black text-[var(--navy)]">Your request is awaiting approval.</h1><p role="status" className="mt-4 leading-7 text-emerald-700">{success.message}</p><div className="mt-6 rounded-2xl bg-slate-50 p-4 font-bold text-[var(--navy)]">Verified matching Helpers will be notified after Admin approval.</div><button type="button" onClick={() => router.replace("/dashboard")} className="mt-7 w-full rounded-2xl bg-[var(--navy)] px-6 py-4 font-black text-white">View my tasks →</button></section></main>;
  }

  return <main className="min-h-screen bg-slate-50 text-slate-950">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4 sm:px-5 lg:px-8"><button type="button" className="min-w-0" onClick={() => router.push("/dashboard")}><img src="/UrbanHelpHub-logo.png" alt="UrbanHelpHub" className="h-auto w-36 sm:w-44" /></button><div className="flex shrink-0 items-center gap-2 sm:gap-3"><RegionSelector /><button type="button" onClick={() => router.push("/dashboard")} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-black text-[var(--navy)]">← Dashboard</button></div></div></header>
    <section className="bg-[var(--navy)] text-white"><div className="mx-auto max-w-6xl px-5 py-10 lg:px-8"><p className="text-sm font-black uppercase tracking-[0.16em] text-emerald-300">Customer request</p><h1 className="mt-2 text-4xl font-black tracking-tight">{editTask ? "Edit task" : "Post a task"}</h1><p className="mt-3 max-w-2xl text-slate-200">Tell us what you need. UrbanHelpHub will securely match your task with verified Helpers in the same service area.</p></div></section>
    <form onSubmit={submit} onInvalidCapture={(event) => {
      event.preventDefault();
      const firstInvalid = event.currentTarget.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input:invalid, textarea:invalid, select:invalid");
      if (firstInvalid === event.target && firstInvalid) {
        setError(firstInvalid.validationMessage);
        firstInvalid.focus();
      }
    }} className="mx-auto grid max-w-6xl gap-6 px-5 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,26%)] lg:px-8 lg:py-10">
      <div className="space-y-6">
        {error && <div ref={errorRef} tabIndex={-1} role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 font-semibold text-red-700">{error}</div>}
        {eligibility && !eligibility.ready && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
            <h2 className="text-lg font-bold">{pendingProfileId ? "Your Customer profile is awaiting Admin approval" : "Complete your profile to post a task"}</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">{eligibility.missing.map((item) => <li key={item}>{item}</li>)}</ul>
            <div className="mt-3 flex flex-wrap gap-3 font-bold underline">
              {eligibility.missing.includes("A profile photo") && <a href="/account/photo/">Upload profile photo</a>}
              <a href={pendingProfileId ? `/customer/profile/#request-${pendingProfileId}` : "/customer/profile/"}>{pendingProfileId ? "View pending profile request" : "Edit Customer profile"}</a>
            </div>
          </section>
        )}
        <a href="#task-location" className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-[#082f5b]">
          Go to task location
        </a>
        <Card number="1" title="Choose a service" subtitle="Only active UrbanHelpHub services are shown.">{loading ? <p className="text-slate-500">Loading services...</p> : <div className="grid gap-3 sm:grid-cols-2">{categories.map((category) => { const active = form.service_category_id === category.id; return <button type="button" key={category.id} onClick={() => selectCategory(category.id)} className={`rounded-2xl border p-4 text-left transition ${active ? "border-[var(--green)] bg-emerald-50 ring-2 ring-emerald-100" : "border-slate-200 hover:bg-slate-50"}`}><span className="font-black text-[var(--navy)]">{category.name}</span><span className="mt-1 block text-sm leading-5 text-slate-500">{category.description}</span></button>; })}</div>}</Card>
        <Card number="2" title="Task details" subtitle="Give Helpers enough information to make a confident decision."><Field label="Short task title"><input required maxLength={180} value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="Example: Deep clean a two-bedroom apartment" className="input" /></Field><Field label="Description"><textarea required minLength={10} maxLength={5000} rows={6} value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="Describe the work, size, access, equipment and anything the Helper should know." className="input resize-none" /></Field></Card>
        <Card id="task-location" number="3" title="Task location" subtitle="Matched Helpers can see the GPS pin before accepting. The written street address is shared after you confirm a Helper.">
          {locating && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <p role="status">Waiting for a precise GPS fix…</p>
              <button type="button" onClick={() => locationRequest.current?.abort()} className="min-h-11 rounded-xl border border-slate-300 px-3 font-semibold">Cancel GPS</button>
            </div>
          )}
          <fieldset disabled={locating} className="min-w-0 space-y-4">
            <Field label="Task address"><input required autoComplete="street-address" value={form.address_line_1} onChange={(e) => update("address_line_1", e.target.value)} placeholder="Street address and unit" className="input" /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City"><input required value={form.city} onChange={(e) => update("city", e.target.value)} className="input" /></Field>
              <Field label="Province / state"><input required value={form.province} onChange={(e) => update("province", e.target.value)} className="input" /></Field>
              <Field label="Postal code"><input required value={form.postal_code} onChange={(e) => update("postal_code", e.target.value.toUpperCase())} className="input" /></Field>
              <Field label="Country"><input required value={form.country} onChange={(e) => update("country", e.target.value)} className="input" /></Field>
            </div>
            <div className="space-y-3 rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-bold text-[var(--navy)]">Confirm the task GPS location</p>
              <p className="text-sm text-slate-600">Use your phone’s GPS if you’re at the task address. For a different address, find it on Google Maps and paste the pin.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={locateTask} className="min-h-11 rounded-xl bg-[#082f5b] px-3 text-sm font-bold text-white">
                  {locating ? "Finding location…" : "Use my current location"}
                </button>
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([form.address_line_1, form.city, form.province, form.postal_code, form.country].filter(Boolean).join(", "))}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-3 text-sm font-bold text-[#082f5b]">
                  Find address in Google Maps
                </a>
              </div>
              <Field label="Google Maps link or coordinates">
                <input value={mapPin} onChange={(event) => setMapPin(event.target.value)} className="input min-w-0" placeholder="Paste a full URL or latitude, longitude" onKeyDown={(event) => {
                  if (event.key === "Enter") { event.preventDefault(); useMapPin(); }
                }} />
              </Field>
              <button type="button" onClick={useMapPin} disabled={!mapPin.trim()} className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-bold text-[#082f5b] disabled:opacity-50">Use this pin</button>
              {locationError && <p role="alert" className="text-sm text-red-700">{locationError} You can also add the task pin from Google Maps.</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Latitude"><input required type="number" min={-90} max={90} step="any" value={form.latitude} onChange={(e) => update("latitude", e.target.value)} className="input" /></Field>
                <Field label="Longitude"><input required type="number" min={-180} max={180} step="any" value={form.longitude} onChange={(e) => update("longitude", e.target.value)} className="input" /></Field>
              </div>
              {jobDirections(form.latitude, form.longitude) && (
                <div className="space-y-2">
                  <a href={jobDirections(form.latitude, form.longitude) ?? undefined} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-[#087138] underline">Check pin in Google Maps</a>
                  <label className="flex items-start gap-3 text-sm text-slate-700">
                    <input type="checkbox" checked={locationConfirmed} onChange={(e) => setLocationConfirmed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--green)]" />
                    I confirm this pin is where the task will take place.
                  </label>
                </div>
              )}
            </div>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input type="checkbox" checked={form.share_phone} onChange={(e) => update("share_phone", e.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--green)]" />
              Let my confirmed Helper call the phone number on my profile for this task.
            </label>
          </fieldset>
        </Card>
        <Card number="4" title="Schedule and budget" subtitle="Choose the preferred time and pricing range."><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Field label="Date"><input required type="date" min={minimumDate} value={form.scheduled_date} onChange={(e) => update("scheduled_date", e.target.value)} className="input" /></Field><Field label="Start time"><input required type="time" value={form.scheduled_start_time} onChange={(e) => update("scheduled_start_time", e.target.value)} className="input" /></Field><Field label="End time"><input type="time" value={form.scheduled_end_time} onChange={(e) => update("scheduled_end_time", e.target.value)} className="input" /></Field></div><label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-50 p-4 font-semibold text-slate-700"><input type="checkbox" checked={form.is_time_flexible} onChange={(e) => update("is_time_flexible", e.target.checked)} className="h-4 w-4 accent-[var(--green)]" />My time is flexible</label><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><Field label="Pricing"><select value={form.pricing_type} onChange={(e) => update("pricing_type", e.target.value as FormState["pricing_type"])} className="input"><option value="flexible">Flexible</option><option value="hourly">Hourly</option><option value="fixed">Fixed price</option></select></Field><Field label={`Minimum budget (${currency})`}><input type="number" min="0" step="0.01" value={form.budget_min} onChange={(e) => update("budget_min", e.target.value)} className="input" /></Field><Field label={`Maximum budget (${currency})`}><input type="number" min="0" step="0.01" value={form.budget_max} onChange={(e) => update("budget_max", e.target.value)} className="input" /></Field></div></Card>
      </div>
      <aside className="h-fit rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-6"><p className="text-xs font-black uppercase tracking-[0.16em] text-[var(--green)]">Task summary</p><Summary label="Service" value={selectedCategory?.name || "Choose a service"} /><Summary label="Location" value={[form.city, form.province, form.country].filter(Boolean).join(", ")} /><Summary label="Date" value={form.scheduled_date || "Choose a date"} /><Summary label="Time" value={`${form.scheduled_start_time}${form.scheduled_end_time ? `–${form.scheduled_end_time}` : ""}`} /><Summary label="Budget" value={form.budget_min || form.budget_max ? `${form.budget_min ? formatMoney(form.budget_min, currency) : "0"}–${form.budget_max ? formatMoney(form.budget_max, currency) : "open"}` : "Flexible"} /><div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">Your task will be offered only to verified Helpers with an approved matching service in this city.</div><button type="submit" disabled={submitting || loading || loadFailed || locating || !eligibility?.ready || !form.service_category_id} className="mt-6 w-full rounded-2xl bg-[var(--green)] px-6 py-4 font-black text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting ? "Submitting task…" : editTask ? "Resubmit for approval" : "Submit for approval"}</button></aside>
    </form>
  </main>;
}

function Card({ id, number, title, subtitle, children }: { id?: string; number: string; title: string; subtitle: string; children: React.ReactNode }) { return <section id={id} className="scroll-mt-4 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><div className="mb-6 flex gap-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--navy)] font-black text-white">{number}</span><div><h2 className="text-xl font-black text-[var(--navy)]">{title}</h2><p className="mt-1 text-sm text-slate-500">{subtitle}</p></div></div><div className="space-y-4">{children}</div></section>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block min-w-0"><span className="mb-2 block text-sm font-black text-slate-700">{label}</span>{children}</label>; }
function Summary({ label, value }: { label: string; value: string }) { return <div className="mt-5 border-b border-slate-100 pb-4"><p className="text-xs font-black uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 font-black text-[var(--navy)]">{value}</p></div>; }
