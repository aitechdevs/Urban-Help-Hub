import { API_URL } from "@/lib/api";

const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp", "image/avif", "image/heic", "image/heif"];
const photoExtension = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;
const uploadLimit = 2 * 1024 * 1024;

export const PHOTO_TYPES = [...imageTypes, ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif", ".heic", ".heif"].join(",");

export function validateProfilePhoto(file: File) {
  if (!file.size || (!imageTypes.includes(file.type) && !photoExtension.test(file.name))) {
    return "Choose a JPG, PNG, WebP, GIF, BMP, AVIF or HEIC photo.";
  }
  return "";
}

async function originalMimeType(file: File) {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => head[index] === byte)) return "image/png";
  const text = String.fromCharCode(...head);
  if (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function prepareProfilePhoto(file: File): Promise<File> {
  const validationMessage = validateProfilePhoto(file);
  if (validationMessage) throw new Error(validationMessage);

  const mime = await originalMimeType(file);
  const photo = mime && file.type !== mime ? new File([file], file.name, { type: mime }) : file;
  const url = URL.createObjectURL(photo);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error("This photo could not be opened by your browser. Try exporting it as JPG, PNG or WebP.");
    }

    const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
    if (mime && photo.size <= uploadLimit && longestSide <= 4096) return photo;

    const scale = Math.min(1, 1600 / longestSide);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser could not resize your photo.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.86, 0.65]) {
      const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (jpeg?.type === "image/jpeg" && jpeg.size <= uploadLimit) {
        return new File([jpeg], `${file.name.replace(photoExtension, "")}.jpg`, { type: "image/jpeg" });
      }
    }

    throw new Error("Could not resize this photo. Try a smaller image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function saveProfilePhoto(file: File): Promise<string> {
  const token = sessionStorage.getItem("urbanhelphub_token") || localStorage.getItem("urbanhelphub_token");
  if (!token) {
    window.location.assign("/login/");
    throw new Error("Sign in to change your profile photo.");
  }

  const form = new FormData();
  form.set("profile_photo", await prepareProfilePhoto(file));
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
