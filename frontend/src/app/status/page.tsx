import { Navigation } from "@/components/navigation";
import { CareNetwork } from "@/features/foundation/care-network";
import { SystemStatus } from "@/features/foundation/system-status";
import { version } from "../../../package.json";

export default function Home() {
  return (
    <div className="shell" id="overview">
      <a className="skip-link" href="#status-title">Skip to system status</a>
      <Navigation />
      <main className="wrap">
        <section className="hero" aria-labelledby="headline">
          <div className="hero-copy">
            <p className="eyebrow">Platform foundation</p>
            <h1 id="headline">Better care.{" "}<span>Beyond the{" "}<br />consultation.</span></h1>
          </div>
          <CareNetwork />
        </section>
        <SystemStatus />
      </main>
      <footer className="wrap">
        <span>CareNexus AI</span>
        <span>Development build <span className="build-version">v{version}</span></span>
      </footer>
    </div>
  );
}
