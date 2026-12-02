import { isCloudEnvironment } from "@/lib/network-guard";
import { NetPulseWorkspace } from "@/components/NetPulseWorkspace";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <NetPulseWorkspace initialCloudMode={isCloudEnvironment()} />;
}
