"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import SiteLogo from "@/components/SiteLogo";
import ProfileAvatar from "@/components/ProfileAvatar";
import { API_URL } from "@/lib/api";
import { PHOTO_TYPES, saveProfilePhoto, validateProfilePhoto } from "@/lib/profile-photo";

function returnAfterSave(role: string) {
  const from = new URLSearchParams(window.location.search).get("from");
  if (role === "helper") return from === "helper-profile" ? "/helper/profile/#profile-photo" : "/helper/dashboard/";
  if (from === "customer-profile") return "/customer/profile/";
  if (from === "customer-dashboard") return "/dashboard/";
  return "/post-a-task/";
}

export default function AccountPhotoPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [account, setAccount] = useState<{ id: number; name: string; role: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const token = sessionStorage.getItem("urbanhelphub_token") || localStorage.getItem("urbanhelphub_token");
    if (!token) return;
    const controller = new AbortController();
    async function loadAccount() {
      try {
        const response = await fetch(`${API_URL}/user`, {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.ok) {
          const result = await response.json();
          if (!controller.signal.aborted && result.data?.user) setAccount(result.data.user);
        }
      } catch {
        // The file field remains usable if the current photo cannot be loaded.
      }
    }
    void loadAccount();
    return () => controller.abort();
  }, []);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const file = new FormData(event.currentTarget).get("profile_photo");
    if (!(file instanceof File) || !file.size) return;
    setError("");
    setBusy(true);
    try {
      const role = await saveProfilePhoto(file);
      window.location.assign(returnAfterSave(role));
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
          <button
            type="button" disabled={busy} onClick={() => picker.current?.click()}
            className="inline-flex min-h-11 cursor-pointer flex-wrap items-center gap-3 rounded-xl p-1 text-left text-sm font-bold text-[#082f5b] hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-24 rounded-full bg-slate-100 object-cover" />
            ) : <ProfileAvatar userId={account?.id} name={account?.name || "Profile"} size="size-24" />}
            <span className="underline">{preview ? "Choose a different photo" : "Change profile photo"}</span>
          </button>
          <label className="block space-y-2 text-sm font-semibold">
            <span>Choose a photo of yourself</span>
            <input
              ref={picker} required name="profile_photo" type="file" accept={PHOTO_TYPES}
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                setError("");
                if (!file) { setPreview(""); return; }
                const validationMessage = validateProfilePhoto(file);
                if (validationMessage) {
                  event.target.value = "";
                  setPreview("");
                  setError(validationMessage);
                  return;
                }
                setPreview(URL.createObjectURL(file));
              }}
              className="block w-full min-w-0 rounded-xl border border-slate-200 p-2 file:mr-2 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2"
            />
          </label>
          <p className="text-sm text-slate-600">{preview ? "Preview selected. Save to update your profile." : "JPG, PNG and WebP work across devices. Larger photos are resized before upload."}</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy || !preview} className="min-h-11 rounded-xl bg-[#082f5b] px-4 text-sm font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save photo"}</button>
            <a href={account?.role === "helper" ? "/helper/dashboard/" : "/dashboard/"} className="text-sm font-semibold underline">Back to dashboard</a>
          </div>
        </form>
      </div>
    </main>
  );
}
