"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import ProfileAvatar from "@/components/ProfileAvatar";
import { PHOTO_TYPES, saveProfilePhoto, validateProfilePhoto } from "@/lib/profile-photo";

export default function EditableProfilePhoto({ userId, name, size = "size-10", showLabel = false }: {
  userId: number;
  name: string;
  size?: string;
  showLabel?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [selection, setSelection] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => () => {
    if (selection) URL.revokeObjectURL(selection.url);
  }, [selection]);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    const validationMessage = validateProfilePhoto(file);
    setError(validationMessage);
    setSelection(validationMessage ? null : { file, url: URL.createObjectURL(file) });
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  async function save() {
    if (!selection || saving) return;
    setSaving(true);
    setError("");
    try {
      await saveProfilePhoto(selection.file);
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile photo. Try again.");
      setSaving(false);
    }
  }

  return (
    <div className="inline-flex min-w-0 shrink-0 items-center">
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label="Change profile photo"
        title="Change profile photo"
        className="inline-flex min-h-11 min-w-11 cursor-pointer flex-wrap items-center justify-center gap-2 rounded-xl p-0.5 text-xs font-bold text-[#082f5b] hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <ProfileAvatar userId={userId} name={name} size={size} />
        {showLabel && <span className="underline">Change profile photo</span>}
      </button>
      <input ref={input} hidden type="file" accept={PHOTO_TYPES} onChange={choose} />
      <dialog
        ref={dialog}
        aria-labelledby={id}
        onCancel={(event) => { if (saving) event.preventDefault(); }}
        onClose={() => { setSelection(null); setError(""); }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-[#082f5b] shadow-xl backdrop:bg-slate-900/45 sm:p-6"
      >
        <h2 id={id} className="text-xl font-bold">Update profile photo</h2>
        {selection && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={selection.url} alt="Preview of your new profile photo" className="mx-auto mt-4 size-24 rounded-full bg-slate-100 object-cover" />
        )}
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          {selection && <button type="button" disabled={saving} onClick={save} className="min-h-11 rounded-xl bg-[#082f5b] px-4 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save photo"}</button>}
          <button type="button" disabled={saving} onClick={() => input.current?.click()} className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold">Choose another photo</button>
          <button type="button" disabled={saving} onClick={() => dialog.current?.close()} className="min-h-11 px-2 text-sm font-semibold underline">Cancel</button>
        </div>
      </dialog>
    </div>
  );
}
