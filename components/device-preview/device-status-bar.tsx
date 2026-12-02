import { BatteryFull, Signal, Wifi } from "lucide-react";
import type { DevicePreview } from "@/lib/content";

export function DeviceStatusBar({ device }: { device: Exclude<DevicePreview, "desktop"> }) {
  return (
    <div className={`device-status-bar device-status-bar-${device}`} aria-hidden="true">
      <span className="device-status-time">9:41</span>
      <span className="device-status-cutout" />
      <span className="device-status-icons">
        <Signal size={15} strokeWidth={2.25} />
        <Wifi size={16} strokeWidth={2.25} />
        <BatteryFull size={18} strokeWidth={2.25} />
      </span>
    </div>
  );
}
