"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";

export default function ProfileAvatar({ userId, name, size = "size-10" }: { userId?: number; name: string; size?: string }) {
  const [preview, setPreview] = useState<{ id: number; url: string } | null>(null);

  useEffect(() => {
    const token = sessionStorage.getItem("urbanhelphub_token") || localStorage.getItem("urbanhelphub_token");
    if (!token || !userId) return;
    const request = new AbortController();
    let url: string | undefined;

    async function load() {
      try {
        const response = await fetch(`${API_URL}/profile-photos/${userId}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: request.signal,
          cache: "no-store",
        });
        if (!response.ok) return;
        const photo = await response.blob();
        if (request.signal.aborted || !userId) return;
        url = URL.createObjectURL(photo);
        setPreview({ id: userId, url });
      } catch {
        // Initials remain visible if the photo is unavailable.
      }
    }

    void load();
    return () => {
      request.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [userId]);

  return (
    <span aria-hidden="true" className={`inline-flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-50 font-bold text-[#07842b]`}>
      {preview && preview.id === userId ? (
        /* The URL is a local blob from the authenticated endpoint. */
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview.url} alt="" className="size-full object-cover" />
      ) : name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
