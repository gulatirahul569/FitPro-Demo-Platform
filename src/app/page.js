import Hero from "@/components/home/Hero";
import FeaturedTrainers from "@/components/home/FeaturedTrainers";
import HowItWorks from "@/components/home/HowItWorks";
import Categories from "@/components/home/Categories";
import VideoSection from "@/components/home/VideoSection";
import WhyChooseUs from "@/components/home/WhyChooseUs";
import Testimonials from "@/components/home/Testimonials";
import BecomeTrainer from "@/components/home/BecomeTrainer";
import FinalCta from "@/components/home/FinalCta";
import OurStory from "@/components/home/Ourstory";
import { FEATURES } from "@/lib/features";
import PackagesPreview from "@/components/home/PackagesPreview";
import DemoJourney from "@/components/about/DemoJourney";
import MobileAppShell from "@/components/mobile/MobileAppShell";
import { DEMO_PACKAGES, MAIN_PACKAGES } from "@/lib/packages";
import { listPackages } from "@/lib/models/package";
import { listPublicTrainerProfiles } from "@/lib/models/trainerProfile";
import { getDb } from "@/lib/db";
import { videos as mockVideos } from "@/data/videos";
import { trainers as mockTrainers } from "@/data/trainers";

import ComingSoonView from "@/components/coming-soon/ComingSoonView";
import { BRAND } from "@/lib/brand";
import { isComingSoonEnabled } from "@/lib/launchMode";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  if (isComingSoonEnabled()) {
    return {
      title: `Launching Soon | ${BRAND.name}`,
      description:
        "Your Fitness. Your Space. Your Transformation. KP WELLORA (FitPro) is launching soon with personalized in-home fitness coaching.",
    };
  }
  return {};
}

async function loadMobileHomeData() {
  let packages = [];
  let dbVideos = [];
  let dbTrainers = [];

  try {
    packages = await listPackages({ activeOnly: true });
  } catch {}

  if (packages.length === 0) {
    packages = [...DEMO_PACKAGES, ...MAIN_PACKAGES];
  }

  try {
    const db = await getDb();
    const docs = await db
      .collection("trainerVideos")
      .find({ status: "approved" })
      .sort({ createdAt: -1 })
      .toArray();
    dbVideos = docs.map((v, idx) => ({
      id: v._id.toString(),
      title: v.title,
      trainer: v.trainerName || "KP Wellora Coach",
      trainerId: v.trainerId ? String(v.trainerId) : "",
      thumbnail:
        v.thumbnail || mockVideos[idx % mockVideos.length]?.thumbnail || "",
      videoUrl: v.videoUrl || "",
      category: v.category || "",
      duration: v.duration || "—",
      description: v.description || "",
      isDbVideo: true,
    }));
  } catch {}

  try {
    const profiles = await listPublicTrainerProfiles();
    dbTrainers = profiles.map((p) => ({
      id: String(p.userId),
      name: p.name,
      photo: p.profileImage || p.photo || "",
      rating: 5.0,
      category: p.category || "",
      specialization: p.specialization || "Personal Training",
      experience: p.experience || "",
      location: p.location || "At Home",
      description: p.bio?.slice(0, 120) || "",
      bio: p.bio || "",
      specialties: p.specialties || [],
      isDbTrainer: true,
    }));
  } catch {}

  // Match desktop /trainers and /videos ordering: curated local list + real DB records
  const trainers = [
    ...mockTrainers.map((t) => ({ ...t, id: String(t.id) })),
    ...dbTrainers,
  ];
  const videos = [
    ...mockVideos.map((v) => ({
      ...v,
      id: String(v.id),
      trainerId: String(v.trainerId),
    })),
    ...dbVideos,
  ];

  return { packages, videos, trainers };
}

export default async function Home() {
  if (isComingSoonEnabled()) {
    return <ComingSoonView />;
  }

  const mobileData = await loadMobileHomeData();

  return (
    <>
      {/* Mobile-only Glassmorphism App View (< 768px) */}
      <MobileAppShell
        initialPackages={mobileData.packages}
        initialVideos={mobileData.videos}
        initialTrainers={mobileData.trainers}
        whatsappNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || ""}
      />

      {/* Desktop & Tablet Landing View (>= 768px) — unchanged */}
      <main className="hidden min-h-screen bg-white text-slate-900 md:block">
        <Hero />

        {/* Hidden for Phase 1 (flip the flag in lib/features.js to bring back) */}
        {/* {FEATURES.publicTrainerDirectory && <FeaturedTrainers />} */}

        <OurStory />
        <DemoJourney />

        <PackagesPreview />

        <HowItWorks />

        {/* {FEATURES.publicVideoLibrary && <VideoSection />} */}

        <WhyChooseUs />
        <Testimonials />

        {FEATURES.becomeTrainer && <BecomeTrainer />}
        {FEATURES.homeCategories && <Categories />}

        <FinalCta />
      </main>
    </>
  );
}
