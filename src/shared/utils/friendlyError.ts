/** Turns raw backend/tool errors into plain words for customers; the raw text goes to the console. */
export function friendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  console.error(raw);
  // Our own validation messages already speak to the customer.
  if (raw.startsWith("Please")) return raw;
  if (/confirm you.*not a bot|not a bot/i.test(raw))
    return "YouTube asked to sign in to verify your session. Click Sign in to YouTube in the right sidebar, then reload the link.";
  if (/requested format|format is not available|no video formats/i.test(raw))
    return "That quality isn't available for this video. Please choose a different quality.";
  if (/private|sign in|log in|login|members only|age/i.test(raw))
    return "This video is private or needs a sign-in, so it can't be downloaded.";
  if (/video unavailable|this video is unavailable|has been removed|does not exist|account associated with this video/i.test(raw))
    return "This video isn't available anymore.";
  if (/ssl|certificate|tls|issuer/i.test(raw))
    return "Secure connection failed. Please sync your Windows date and time or check VPN/antivirus HTTPS scanning.";
  if (/429|too many requests|403|forbidden/i.test(raw))
    return "The site temporarily blocked this request. Please wait a moment and try again.";
  if (/network|timed? ?out|connection|resolve|offline/i.test(raw))
    return "Couldn't connect. Please check your internet and try again.";
  if (/already exists|permission denied|being used by another process|access is denied/i.test(raw))
    return "A file with the same name is currently open or locked. Please close it or try again.";
  if (/postprocessing|merger|codec/i.test(raw))
    return "Could not finish combining the video and audio. Try MKV or another quality.";
  if (/spawn|not found|yt-dlp|ffmpeg/i.test(raw))
    return "The app needs a quick setup before it can download. Open Settings to check.";
  return "Something went wrong. Please check the link and try again.";
}

// Self-check: friendly text passes through, tool errors never leak, format errors never masquerade as unavailable.
console.assert(friendlyError(new Error("Please enter a YouTube link to inspect.")) === "Please enter a YouTube link to inspect.");
console.assert(!friendlyError("Failed to spawn yt-dlp process: os error 2").includes("yt-dlp"));
console.assert(
  friendlyError("ERROR: [youtube] abc: Requested format is not available. Use --list-formats for a list of available formats") ===
    "That quality isn't available for this video. Please choose a different quality.",
);
