const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const uploadToCloudinary = async (file) => {
  if (!file) return null;

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Please upload a JPG, PNG, or WebP image.");
  }
  if (typeof file.size === "number" && file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image must be smaller than 5 MB.");
  }

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "gmovi";
  const uploadPreset =
    process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "bookify_uploads";

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);

  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cloudName
      )}/image/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    if (!res.ok) {
      return null;
    }

    const data = await res.json();
    const secureUrl =
      typeof data?.secure_url === "string" &&
      data.secure_url.startsWith("https://")
        ? data.secure_url
        : null;

    return secureUrl;
  } catch (error) {
    console.error("Cloudinary upload failed:", error);
    return null;
  }
};
