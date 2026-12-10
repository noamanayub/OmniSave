import { ComingSoonView } from "../../shared/components/ComingSoonView";
import { NAV_ITEMS } from "../../shared/config/navigation";

export function VideoGenerationView() {
  const item = NAV_ITEMS.find((i) => i.id === "video_generation");
  return (
    <ComingSoonView
      section="video_generation"
      item={item}
      title="Video Gen"
      subtitleLine1="Create videos from prompts and clips using local models."
      subtitleLine2="Arriving in OmniSave very soon!"
    />
  );
}
