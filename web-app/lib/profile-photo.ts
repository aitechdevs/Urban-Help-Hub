import { API_URL } from "@/lib/api";

export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

export function validateProfilePhoto(file: File) {
  if (!PHOTO_TYPES.split(",").includes(file.type) || file.size > 2 * 1024 * 1024) {
    return "Choose a JPG, PNG or WebP photo up to 2 MB.";
  }
  return "";
}

export async function saveProfilePhoto(file: File): Promise<string> {
  const token = sessionStorage.getItem("urbanhelphub_token") || localStorage.getItem("urbanhelphub_token");
  if (!token) {
    window.location.assign("/login/");
    throw new Error("Sign in to change your profile photo.");
  }

  const form = new FormData();
  form.set("profile_photo", file);
  const response = await fetch(`${API_URL}/profile-photos`, {
    method: "POST",
    body: form,
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) window.location.assign("/login/");
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.errors?.profile_photo?.[0] || result?.message || "Could not save your profile photo. Try again.");
  }
  return result.role;
}
