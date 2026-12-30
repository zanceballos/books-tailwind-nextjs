import type { NextApiRequest, NextApiResponse } from "next";

/**
 * Pluggable "Snap & Sync" Physical Book Page-Number OCR Stub.
 *
 * Disabled by default (`SNAP_SYNC_VISION_ENABLED !== "true"`) so free-tier quotas
 * stay untouched until a Vision AI provider or native SwiftUI camera pipeline is
 * attached. Returns a clean deterministic fallback cue for manual confirmation.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.setHeader("Cache-Control", "no-store");
    return res.status(405).json({ message: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");
  const enabled = process.env.SNAP_SYNC_VISION_ENABLED === "true";

  if (!enabled) {
    return res.status(200).json({
      enabled: false,
      detectedPage: null,
      confidence: 0,
      message:
        "Auto-OCR is turned off on this server. Confirm your page number manually below — ready for Vision AI or SwiftUI camera integration.",
    });
  }

  // Future Vision AI hook goes here when SNAP_SYNC_VISION_ENABLED=true
  return res.status(200).json({
    enabled: true,
    detectedPage: null,
    confidence: 0,
    message:
      "Snap & Sync Vision provider hook is enabled. Confirm your page number below.",
  });
}
