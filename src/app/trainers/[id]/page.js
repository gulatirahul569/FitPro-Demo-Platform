import Link from "next/link";
import { notFound } from "next/navigation";
import { trainerOwnsProfile } from "@/lib/models/trainerProfile";
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Clock,
  CheckCircle2,
  BadgeCheck,
  Building2,
  MessageCircle,
  Star,
  ShieldCheck,
  Calendar,
  Video,
  Sparkles,
  Award,
  Zap,
} from "lucide-react";

import { trainers } from "@/data/trainers";
import { getTrainerProfile } from "@/lib/models/trainerProfile";
import { getTrainerRatingSummary } from "@/lib/models/review";
import {
  getReviewableBooking,
  hasUnlockedTrainerVideos,
} from "@/lib/models/booking";
import { getGymById } from "@/lib/models/gym";
import { getVideosByTrainer } from "@/lib/models/video";
import { auth } from "@/auth";
import { FEATURES } from "@/lib/features";
import { checkTrainerSelectable } from "@/lib/trainerEligibility";

import RateTrainerSection from "@/components/trainers/RateTrainerSection";
import TrainerVideoPreview from "@/components/trainers/TrainerVideoPreview";
import PackageImage from "@/components/packages/PackageImage";

async function getTrainer(id) {
  const numericId = Number(id);

  if (!Number.isNaN(numericId)) {
    return trainers.find((trainer) => trainer.id === numericId) || null;
  }

  const profile = await getTrainerProfile(id);
  const selectable = checkTrainerSelectable(profile, {
    requireListed: true,
    enforceVerification: FEATURES.trainerVerification,
  });

  if (!selectable.ok) {
    return null;
  }

  const ratingSummary = await getTrainerRatingSummary(id);

  let gym = null;

  if (profile.gymId && profile.gymStatus === "approved") {
    gym = await getGymById(profile.gymId);
  }

  return {
    id: profile.userId,
    name: profile.name,
    photo: profile.photo,
    rating: ratingSummary.averageRating,
    totalReviews: ratingSummary.totalReviews,
    specialization: profile.specialization,
    experience: profile.experience,
    location: profile.location,
    bio: profile.bio,
    specialties: profile.specialties || [],
    availability: profile.availability,
    gymId: profile.gymStatus === "approved" ? profile.gymId : null,
    gymName: gym?.name || null,
  };
}

export default async function TrainerProfilePage({ params }) {
  const { id } = await params;

  const trainer = await getTrainer(id);

  if (!trainer) {
    notFound();
  }

  const session = await auth();

  let canPreviewAllVideos = false;

  if (session?.user) {
    const isAdmin = session.user.role === "admin";

    const isTrainerOwner =
      session.user.role === "trainer" &&
      trainerOwnsProfile(session.user.id, String(trainer.id));

    canPreviewAllVideos = isAdmin || isTrainerOwner;
  }

  const isMockTrainer = !Number.isNaN(Number(id));

  let reviewableBooking = null;

  if (
    FEATURES.directBooking &&
    session?.user &&
    !isMockTrainer &&
    session.user.id !== String(trainer.id)
  ) {
    const rawBooking = await getReviewableBooking(
      session.user.id,
      String(trainer.id)
    );

    if (rawBooking) {
      reviewableBooking = {
        ...rawBooking,
        _id: rawBooking._id?.toString?.() || rawBooking._id,
        createdAt: rawBooking.createdAt?.toISOString?.() || rawBooking.createdAt,
        updatedAt: rawBooking.updatedAt?.toISOString?.() || rawBooking.updatedAt,
      };
    }
  }

  let trainerVideos = [];
  let hasUnlocked = false;

  if (!isMockTrainer) {
    const allVideos = await getVideosByTrainer(String(trainer.id));

    trainerVideos = allVideos
      .filter((video) => video.status === "approved")
      .sort((firstVideo, secondVideo) => {
        const firstVideoDate = new Date(
          firstVideo.createdAt || firstVideo.uploadedAt || 0
        ).getTime();

        const secondVideoDate = new Date(
          secondVideo.createdAt || secondVideo.uploadedAt || 0
        ).getTime();

        return firstVideoDate - secondVideoDate;
      })
      .map((video) => ({
        ...video,
        _id: video._id.toString(),
      }));

    if (session?.user) {
      hasUnlocked = await hasUnlockedTrainerVideos(
        session.user.id,
        String(trainer.id)
      );
    }
  }

  return (
    <div className="min-h-screen bg-gray-50/50">
      {/* Top Navigation for Mobile */}
      <div className="sticky top-0 z-30 w-full border-b border-gray-200/60 bg-white/85 backdrop-blur-md md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/trainers" className="flex items-center gap-2 text-sm font-bold text-black">
            <ArrowLeft size={18} />
            Back to Trainers
          </Link>
        </div>
      </div>

      <main className="mx-auto max-w-full px-4 pb-20 pt-4 sm:px-6 md:pt-12 lg:px-8">
        {/* Desktop Breadcrumb Navigation */}
        <div className="mb-8 hidden md:block">
          <Link
            href="/trainers"
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-500 transition-colors hover:text-black"
          >
            <ArrowLeft size={16} />
            Back to All Trainers
          </Link>
        </div>

        {/* Hero Section */}
        <section className="mb-10 lg:mb-12">
          <div className="overflow-hidden rounded-3xl border border-gray-200/80 bg-white shadow-sm sm:rounded-[2.5rem]">
            <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr]">
              {/* Profile Image Column */}
              <div className="relative aspect-[4/5] overflow-hidden lg:aspect-auto">
                {trainer.photo ? (
                  <PackageImage
                    src={trainer.photo}
                    alt={trainer.name}
                    sizes="(min-width: 1024px) 440px, 100vw"
                    priority
                    className="object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gray-100 text-8xl font-black text-gray-300">
                    {trainer.name?.charAt(0)?.toUpperCase()}
                  </div>
                )}
                
                {/* Image Gradient Overlays */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                
                {/* Overlay Badges */}
                <div className="absolute bottom-6 left-6 right-6 flex flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 rounded-full bg-black/80 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
                    <ShieldCheck size={14} className="text-white" />
                    Verified Coach
                  </div>
                  {trainer.gymName && (
                    <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-black shadow-md backdrop-blur-md">
                      <Building2 size={14} />
                      {trainer.gymName}
                    </div>
                  )}
                </div>
              </div>

              {/* Profile Details Column */}
              <div className="flex flex-col justify-center p-6 sm:p-12 lg:p-14">
                <div className="mb-3 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-700">
                    <Sparkles size={12} className="text-black" /> Pro Trainer
                  </span>
                </div>

                <div className="mb-2 flex items-center gap-3">
                  <h1 className="text-3xl font-black tracking-tight text-black sm:text-5xl lg:text-6xl">
                    {trainer.name}
                  </h1>
                  <BadgeCheck size={28} className="shrink-0 text-black sm:h-8 sm:w-8" />
                </div>

                <p className="text-lg font-bold text-gray-500 sm:text-xl">
                  {trainer.specialization}
                </p>

                {/* Quick Stats Ribbon */}
                <div className="mt-8 grid grid-cols-2 gap-4 border-y border-gray-200/80 py-6 sm:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Rating</span>
                    <div className="flex items-center gap-2">
                      <Star className="fill-black text-black" size={17} />
                      <span className="text-lg font-black text-black">
                        {trainer.rating ? trainer.rating.toFixed(1) : "New"}
                      </span>
                      <span className="text-xs text-gray-400">({trainer.totalReviews || 0})</span>
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Experience</span>
                    <div className="flex items-center gap-2">
                      <Clock className="text-black" size={17} />
                      <span className="text-lg font-black text-black">{trainer.experience}</span>
                    </div>
                  </div>

                  <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Location</span>
                    <div className="flex items-center gap-2">
                      <MapPin className="text-black" size={17} />
                      <span className="text-lg font-black text-black truncate">{trainer.location}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-black">About Coach</h3>
                  <p className="max-w-full text-base leading-relaxed text-gray-600 sm:text-lg">
                    {trainer.bio}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Quick Book Banner (avoids colliding with global BottomNav) */}
        <div className="mb-10 flex items-center justify-between gap-4 rounded-3xl border border-gray-200/80 bg-white p-5 shadow-sm lg:hidden">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Train with {trainer.name?.split(" ")[0] || trainer.name}
            </p>
            <p className="text-base font-black text-black">In-Home Fitness Demo</p>
          </div>
          <Link
            href="/book-demo"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-bold text-white shadow-md transition-transform active:scale-95"
          >
            Book Demo
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Content & Sidebar Grid */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_380px]">
          {/* Left Main Content */}
          <div className="space-y-14">
            {/* Specialties Section */}
            {trainer.specialties?.length > 0 && (
              <section>
                <div className="mb-6">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">Core Disciplines</span>
                  <h2 className="text-3xl font-black text-black">Specialties</h2>
                </div>
                <div className="flex flex-wrap gap-3">
                  {trainer.specialties.map((specialty) => (
                    <div
                      key={specialty}
                      className="group flex items-center gap-3 rounded-2xl border border-gray-200 bg-white px-5 py-3.5 shadow-sm transition-all hover:border-black hover:shadow-md"
                    >
                      <div className="rounded-lg bg-gray-100 p-1.5 text-black group-hover:bg-black group-hover:text-white transition-colors">
                        <CheckCircle2 size={16} />
                      </div>
                      <span className="text-sm font-bold text-black">{specialty}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Video Showcase Section */}
            {trainerVideos.length > 0 && (
              <section>
                <div className="mb-6 flex items-end justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">Workout Library</span>
                    <h2 className="text-3xl font-black text-black">Featured Videos</h2>
                  </div>
                  <div className="hidden sm:block">
                    <Link 
                      href={`/trainers/${trainer.id}/videos`} 
                      className="flex items-center gap-2 text-sm font-bold text-black hover:text-gray-600 transition-colors"
                    >
                      View All Library <Video size={16} />
                    </Link>
                  </div>
                </div>
                <TrainerVideoPreview
                  trainerId={String(trainer.id)}
                  trainerName={trainer.name}
                  videos={trainerVideos}
                  hasUnlocked={hasUnlocked}
                  canPreviewAllVideos={canPreviewAllVideos}
                />
              </section>
            )}

            {/* Availability Section */}
            <section>
              <div className="mb-6">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-gray-400">Training Schedule</span>
                <h2 className="text-3xl font-black text-black">Availability</h2>
              </div>
              <div className="rounded-[2.5rem] bg-white p-8 border border-gray-200/80 shadow-sm">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-black text-white shadow-xl shadow-black/10">
                    <Calendar size={28} />
                  </div>
                  <div>
                    <h4 className="text-xl font-bold text-black">Weekly Availability</h4>
                    <p className="mt-1 text-lg font-medium text-gray-600">
                      {trainer.availability}
                    </p>
                    <div className="mt-3 flex items-center gap-2 text-sm font-bold text-black">
                      <div className="h-2 w-2 rounded-full bg-black animate-pulse" />
                      Accepting new in-home clients
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Sticky Booking Sidebar */}
          <aside>
            <div className="sticky top-28 space-y-6">
              <div className="overflow-hidden rounded-[2.5rem] border border-gray-200/80 bg-white p-8 shadow-xl shadow-black/5">
                <div className="mb-6">
                  <h3 className="text-2xl font-black text-black">Book a Session</h3>
                  <p className="mt-1 text-sm font-medium text-gray-500">
                    Reserve a demo or connect directly with our sales team.
                  </p>
                </div>

                <div className="space-y-3.5">
                  <Link
                    href="/book-demo"
                    className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-black py-4 text-center font-bold text-white shadow-xl shadow-black/15 transition-all hover:bg-gray-800 active:scale-[0.98]"
                  >
                    Request Free Demo
                    <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                  </Link>

                  <Link
                    href={
                      process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
                        ? `https://wa.me/${process.env.NEXT_PUBLIC_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                            `Hi! I'd like to inquire about training with ${trainer.name}.`
                          )}`
                        : "/contact"
                    }
                    target={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ? "_blank" : undefined}
                    rel={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ? "noopener noreferrer" : undefined}
                    className="flex w-full items-center justify-center gap-3 rounded-full border border-gray-300 bg-white py-3.5 font-bold text-black transition-all hover:border-black hover:bg-gray-50 active:scale-[0.98]"
                  >
                    <MessageCircle size={18} />
                    Chat with Sales
                  </Link>
                </div>

                {reviewableBooking && (
                  <div className="mt-8 border-t border-gray-200/80 pt-8">
                    <RateTrainerSection booking={reviewableBooking} />
                  </div>
                )}

                {/* Trust Badges */}
                <div className="mt-8 space-y-3.5 border-t border-gray-200/80 pt-8">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Training Format</span>
                    <span className="text-sm font-bold text-black">In-Home &amp; Personal</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Demo Session</span>
                    <span className="flex items-center gap-1.5 text-sm font-bold text-black">
                      <Zap size={14} fill="currentColor" />
                      Available
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Coordination</span>
                    <span className="text-sm font-bold text-black">Dedicated Team</span>
                  </div>
                </div>
              </div>

              {/* Platform Promise Card */}
              <div className="rounded-[2.5rem] bg-black p-8 text-white shadow-lg">
                <div className="flex items-center gap-3 mb-3">
                  <Award size={20} className="text-white" />
                  <h4 className="text-base font-extrabold">KP WELLORA Guarantee</h4>
                </div>
                <p className="text-sm text-gray-300 leading-relaxed">
                  Vetted certified coaches, custom workout plans, and coordinated in-home demo scheduling.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
