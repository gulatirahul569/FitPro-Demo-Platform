import DemoRequestForm from "@/components/booking/DemoRequestForm";
import MobileBookDemoView from "@/components/mobile/MobileBookDemoView";
import { listPackages } from "@/lib/models/package";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Request a Demo",
  description:
    "Request an in-home fitness demo. Our team will contact you to check trainer availability and agree a time.",
};

export default async function BookDemoPage({ searchParams }) {
  const params = await searchParams;

  const pick = (key) =>
    typeof params?.[key] === "string" ? params[key] : "";

  // Active packages only, straight from the database.
  const packages = await listPackages();

  return (
    <>
      <MobileBookDemoView
        packages={packages}
        initialPackage={pick("package")}
        initialDate={pick("date")}
        initialTime={pick("time")}
        source={pick("utm_source") || pick("source")}
        medium={pick("utm_medium")}
        campaign={pick("utm_campaign")}
      />

      <main className="hidden min-h-screen bg-[#070d17] px-4 py-10 text-ink sm:px-6 md:block md:py-16">
        <div className="mx-auto max-w-6xl">
          <DemoRequestForm
            packages={packages}
            initialPackage={pick("package")}
            initialDate={pick("date")}
            initialTime={pick("time")}
            source={pick("utm_source") || pick("source")}
            medium={pick("utm_medium")}
            campaign={pick("utm_campaign")}
          />
        </div>
      </main>
    </>
  );
}
