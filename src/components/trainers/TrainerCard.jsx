import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin, Star } from "lucide-react";
import PackageImage from "@/components/packages/PackageImage";

export default function TrainerCard({ trainer }) {
  const hasReviews =
    trainer.reviewCount !== undefined &&
    trainer.reviewCount !== null &&
    trainer.reviewCount > 0;

  const locationText = trainer.location || trainer.gymName;

  return (
    <Link
      href={`/trainers/${trainer.id}`}
      className="group relative isolate block h-[460px] w-full overflow-hidden rounded-3xl bg-ink shadow-lg shadow-slate-900/10 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/25 sm:h-[480px]"
    >
      {/* ===== Photo (fills the whole card) ===== */}
      {trainer.photo ? (
        <PackageImage
          src={trainer.photo}
          alt={trainer.name}
          variant="quarter"
          loading="eager"
          className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 -z-20 flex items-center justify-center bg-gradient-to-br from-slate-700 to-slate-900 text-8xl font-black text-white/20">
          {trainer.name?.charAt(0)?.toUpperCase()}
        </div>
      )}

      {/* Dark gradient so the text stays readable */}
      <div className="absolute inset-x-0 bottom-0 -z-10 h-[78%] bg-gradient-to-t from-black/95 via-black/65 to-transparent" />

      {/* ===== Top-left badge (category) ===== */}
      {trainer.category && (
        <span className="absolute left-4 top-4 rounded-md bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink shadow-sm">
          {trainer.category.replace(/-/g, " ")}
        </span>
      )}

      {/* ===== Content ===== */}
      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
        {/* Name */}
        <div className="flex items-center gap-1.5">
          <h3 className="line-clamp-1 text-xl font-black leading-tight">
            {trainer.name}
          </h3>

          {trainer.isVerified && (
            <BadgeCheck size={19} className="shrink-0 text-wellness-light" />
          )}
        </div>

        {/* Specialization and experience */}
        <p className="mt-1 line-clamp-1 text-sm font-semibold text-white/90">
          {trainer.specialization || "Personal fitness trainer"}
          {trainer.experience ? ` · ${trainer.experience}` : ""}
        </p>

        {/* Description */}
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-white/75">
          {trainer.description ||
            "Personalized training to help you stay consistent and reach your goals."}
        </p>

        {/* Small details row */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5">
            <Star size={14} className="fill-yellow-400 text-yellow-400" />
            {hasReviews ? (
              <>
                <span className="font-bold text-white">
                  {Number(trainer.rating || 0).toFixed(1)}
                </span>
                <span>
                  ({trainer.reviewCount} review
                  {trainer.reviewCount !== 1 ? "s" : ""})
                </span>
              </>
            ) : (
              <span className="font-bold text-white">New trainer</span>
            )}
          </span>

          {locationText && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin size={14} className="shrink-0 text-wellness-light" />
              <span className="line-clamp-1">{locationText}</span>
            </span>
          )}

          {trainer.firstSessionFree && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-wellness-light">
              <BadgeCheck size={14} />
              First session free
            </span>
          )}
        </div>

        {/* Button */}
        <span className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-bold text-ink transition-colors duration-300 group-hover:bg-wellness group-hover:text-white">
          Learn More
          <ArrowRight
            size={16}
            className="transition-transform duration-300 group-hover:translate-x-1"
          />
        </span>
      </div>
    </Link>
  );
}