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

export const dynamic = "force-dynamic";

const isPlaceholderName = (name) =>
  !name || /^(test\s*\d*|trainer|main(\s*\d+)?)$/i.test(String(name).trim());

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
      .limit(12)
      .toArray();
    dbVideos = docs
      .filter((v) => v.title && !/^main(\s*\d+)?$/i.test(v.title.trim()))
      .map((v, idx) => ({
        id: v._id.toString(),
        title: v.title,
        trainer: isPlaceholderName(v.trainerName)
          ? mockTrainers[idx % mockTrainers.length]?.name || "Coach Neha"
          : v.trainerName,
        trainerId: v.trainerId ? String(v.trainerId) : "",
        thumbnail:
          v.thumbnail || mockVideos[idx % mockVideos.length]?.thumbnail || "",
        videoUrl: v.videoUrl || "",
        category: v.category || "fitness-cardio",
        duration:
          v.duration || mockVideos[idx % mockVideos.length]?.duration || "20 Mins",
        description: v.description || "",
        isDbVideo: true,
      }));
  } catch {}

  try {
    const profiles = await listPublicTrainerProfiles();
    dbTrainers = profiles
      .filter((p) => !isPlaceholderName(p.name) && (p.profileImage || p.photo))
      .map((p) => ({
        id: p.userId,
        name: p.name,
        photo: p.profileImage || p.photo,
        rating: 5.0,
        category: p.category || "",
        specialization: p.specialization || "Personal Training",
        experience: p.experience || "",
        location: p.location || "At Home",
        bio: p.bio || p.description || "",
        specialties: p.specialties || [],
        isDbTrainer: true,
      }));
  } catch {}

  // Combine real DB records + curated local trainers/videos (matching /trainers and /videos)
  const trainers = [...dbTrainers, ...mockTrainers.map((t) => ({ ...t, id: String(t.id) }))];
  const videos = [...mockVideos.map((v) => ({ ...v, id: String(v.id), trainerId: String(v.trainerId) })), ...dbVideos];

  return { packages, videos, trainers };
}

export default async function Home() {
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
