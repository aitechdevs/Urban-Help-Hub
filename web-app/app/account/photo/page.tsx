"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import SiteLogo from "@/components/SiteLogo";
import { API_URL } from "@/lib/api";

function returnAfterSave(role: string) {
  const from = new URLSearchParams(window.location.search).get("from");
  if (role === "helper") return from === "helper-profile" ? "/helper/profile/#profile-photo" : "/helper/dashboard/";
  if (from === "customer-profile") return "/customer/profile/";
  if (from === "customer-dashboard") return "/dashboard/";
  return "/post-a-task/";
}

export default function AccountPhotoPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const token = sessionStorage.getItem("urbanhelphub_token") || localStorage.getItem("urbanhelphub_token");
    if (!token) { router.replace("/login/"); return; }

    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${API_URL}/profile-photos`, {
        method: "POST", body: form, headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) { router.replace("/login/"); return; }
      const result = await response.json();
      if (!response.ok) throw new Error(result.errors?.profile_photo?.[0] || result.message || "Could not save your profile photo.");
      window.location.assign(returnAfterSave(result.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your profile photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-[#082f5b]">
      <div className="mx-auto max-w-lg">
        <SiteLogo />
        <form onSubmit={save} className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <h1 className="text-2xl font-bold">Update profile photo</h1>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Preview of your new profile photo" className="size-24 rounded-full bg-slate-100 object-cover" />
          )}
          <label className="block space-y-2 text-sm font-semibold">
            <span>Choose a photo of yourself</span>
            <input
              required name="profile_photo" type="file" accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                setError("");
                if (!file) { setPreview(""); return; }
                if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
                  event.target.value = "";
                  setPreview("");
                  setError("Choose a JPG, PNG or WebP photo up to 2 MB.");
                  return;
                }
                setPreview(URL.createObjectURL(file));
              }}
              className="block w-full min-w-0 rounded-xl border border-slate-200 p-2 file:mr-2 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2"
            />
          </label>
          <p className="text-sm text-slate-600">JPG, PNG or WebP, up to 2 MB.</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy} className="min-h-11 rounded-xl bg-[#082f5b] px-4 text-sm font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save photo"}</button>
            <a href="/dashboard/" className="text-sm font-semibold underline">Back to dashboard</a>
          </div>
        </form>
      </div>
    </main>
  );
}
