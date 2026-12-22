import ComingSoonView from "@/components/coming-soon/ComingSoonView";
import { BRAND } from "@/lib/brand";

export const dynamic = "force-dynamic";

export const metadata = {
  title: `Launching Soon | ${BRAND.name}`,
  description:
    "Your Fitness. Your Space. Your Transformation. KP WELLORA (FitPro) is launching soon with personalized in-home fitness coaching.",
  robots: {
    index: true,
    follow: false,
  },
};

export default function ComingSoonPage() {
  return <ComingSoonView />;
}
