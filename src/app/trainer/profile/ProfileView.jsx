"use client";

import { useState } from "react";
import Link from "next/link";
import { Star, MapPin, Clock, CheckCircle2, BadgeCheck, Pencil, Globe, EyeOff, Building2 } from "lucide-react";
import ProfileEditForm from "./ProfileEditForm";

export default function ProfileView({ initialData }) {
  const [data, setData] = useState(initialData);
  const [isEditing, setIsEditing] = useState(false);
  const [listingLoading, setListingLoading] = useState(false);
  const [listingError, setListingError] = useState("");
  const [reapplyLoading, setReapplyLoading] = useState(false);

  const handleReapplyToGym = async () => {
    setReapplyLoading(true);
    try {
      const res = await fetch("/api/trainer/profile/reapply-gym", { method: "POST" });
      const result = await res.json();
      if (!res.ok) {
        alert(result.error || "Something went wrong.");
        return;
      }
      setData({ ...data, gymStatus: result.profile.gymStatus });
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setReapplyLoading(false);
    }
  };

  const hasProfileData = data.specialization || data.bio;

  const handleToggleListing = async () => {
    setListingLoading(true);
    setListingError("");

    try {
      const res = await fetch("/api/trainer/profile/toggle-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listed: !data.isListed }),
      });

      const result = await res.json();

      if (!res.ok) {
        setListingError(result.error || "Something went wrong.");
        return;
      }

      setData({
        ...data,
        isListed: result.profile.isListed,
        listingStatus: result.profile.listingStatus,
        listingAdminNote: result.profile.listingAdminNote,
      });
    } catch {
      setListingError("Something went wrong. Please try again.");
    } finally {
      setListingLoading(false);
    }
  };

  if (isEditing) {
    return (
      <ProfileEditForm
        initialData={data}
        onCancel={() => setIsEditing(false)}
        onSaved={(updated) => {
          setData(updated);
          setIsEditing(false);
        }}
      />
    );
  }

  if (!hasProfileData) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center">
        <p className="text-gray-500 text-sm mb-4">
          You haven&apos;t completed your trainer profile yet — clients can&apos;t find you until you do.
        </p>
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-black text-white text-sm font-medium hover:bg-gray-800 transition-colors"
        >
          <Pencil size={15} />
          Complete Your Profile
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2">
          <div className="flex flex-col sm:flex-row gap-6 mb-10">
            <div className="w-full sm:w-56 h-64 rounded-2xl overflow-hidden shrink-0 bg-gray-100">
              {data.photo ? (
                <img src={data.photo} alt={data.name} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-4xl font-bold text-gray-300">
                  {data.name?.charAt(0)?.toUpperCase()}
                </div>
              )}
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <h2 className="text-2xl font-bold text-black">{data.name}</h2>
                <BadgeCheck size={20} className="text-black" />
                {data.isVerifiedTrainer && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Verified trainer
                  </span>
                )}
              </div>
              <p className="text-lg text-gray-600 mb-4">{data.specialization}</p>

              <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                <div className="flex items-center gap-1.5">
                  <Star size={16} className="text-yellow-500" fill="currentColor" />
                  <span className="font-medium text-black">New</span> — no ratings yet
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin size={16} />
                  {data.location || "Not set"}
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock size={16} />
                  {data.experience || "Not set"}
                </div>
                {data.gymName && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Building2 size={16} />
                    {data.gymName}
                    {data.gymStatus === "pending" && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-yellow-50 text-yellow-700">
                        Pending approval
                      </span>
                    )}
                    {data.gymStatus === "rejected" && (
                      <>
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700">
                          Rejected
                        </span>
                        <button
                          type="button"
                          onClick={handleReapplyToGym}
                          disabled={reapplyLoading}
                          className="text-xs font-medium text-black underline hover:no-underline disabled:opacity-60"
                        >
                          {reapplyLoading ? "Sending..." : "Reapply"}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mb-8">
            <h3 className="text-lg font-semibold text-black mb-3">About</h3>
            <p className="text-gray-700 leading-relaxed">{data.bio || "No bio added yet."}</p>
          </div>

          {data.specialties?.length > 0 && (
            <div className="mb-8">
              <h3 className="text-lg font-semibold text-black mb-4">Specialties</h3>
              <div className="flex flex-wrap gap-3">
                {data.specialties.map((s) => (
                  <div
                    key={s}
                    className="flex items-center gap-2 px-4 py-2 rounded-full border border-gray-200 bg-gray-50"
                  >
                    <CheckCircle2 size={15} className="text-black" />
                    <span className="text-sm font-medium text-black">{s}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 mb-8">
            <div className="rounded-2xl border border-gray-200 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Languages
              </div>
              <p className="mt-1 text-sm text-black">
                {data.languages?.length ? data.languages.join(", ") : "Not set"}
              </p>
            </div>
            <div className="rounded-2xl border border-gray-200 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Areas Served
              </div>
              <p className="mt-1 text-sm text-black">
                {data.areasServed?.length ? data.areasServed.join(", ") : "Not set"}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-black mb-3">Availability</h3>
            <div className="rounded-2xl border border-gray-200 p-5 flex items-center gap-3">
              <Clock size={18} className="text-gray-500" />
              <p className="text-gray-700">{data.availability || "Not set"}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-8 rounded-2xl border border-gray-200 p-6">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-black text-white font-medium hover:bg-gray-800 transition-colors mb-3"
            >
              <Pencil size={16} />
              Edit Profile
            </button>

            <Link
              href="/trainer/onboarding"
              className="w-full flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors mb-3"
            >
              Manage KYC &amp; Compliance
            </Link>

            <div className="mb-3">
              {data.listingStatus === "pending" ? (
                <div className="w-full px-4 py-2.5 rounded-lg bg-yellow-50 text-yellow-700 text-sm font-medium text-center">
                  Awaiting Admin Review
                </div>
              ) : data.isListed ? (
                <div className="w-full px-4 py-2.5 rounded-lg bg-green-50 text-green-700 text-sm font-medium text-center">
                  Live on the public Trainers page
                </div>
              ) : data.listingStatus === "approved" ? (
                <div className="w-full px-4 py-2.5 rounded-lg bg-gray-100 text-gray-600 text-sm font-medium text-center">
                  Approved, currently unlisted
                </div>
              ) : data.listingStatus === "rejected" ? (
                <div className="w-full px-4 py-2.5 rounded-lg bg-red-50 text-red-700 text-sm font-medium text-center">
                  Listing request rejected
                </div>
              ) : (
                <div className="w-full px-4 py-2.5 rounded-lg bg-gray-100 text-gray-500 text-sm font-medium text-center">
                  Not yet listed
                </div>
              )}
            </div>

            {data.listingStatus !== "pending" && (
              <button
                type="button"
                onClick={handleToggleListing}
                disabled={listingLoading}
                className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors mb-3 disabled:opacity-60 ${
                  data.isListed
                    ? "border border-gray-300 text-gray-700 hover:border-gray-400"
                    : "bg-green-600 text-white hover:bg-green-700"
                }`}
              >
                {data.isListed ? <EyeOff size={16} /> : <Globe size={16} />}
                {listingLoading
                  ? "Updating..."
                  : data.isListed
                    ? "Unlist from Trainers Page"
                    : data.listingStatus === "approved"
                      ? "Go Live"
                      : "Request to Go Live"}
              </button>
            )}

            {data.listingStatus === "rejected" && data.listingAdminNote && (
              <p className="text-xs text-gray-500 text-center mb-3">
                Admin note: &ldquo;{data.listingAdminNote}&rdquo;
              </p>
            )}

            {listingError && (
              <p className="text-xs text-red-600 text-center mb-3">{listingError}</p>
            )}

            <div className="border-t border-gray-100 mt-6 pt-6 space-y-3 text-sm text-gray-500">
              <div className="flex justify-between">
                <span>Phone</span>
                <span className="text-black font-medium">{data.phone || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span>Gender</span>
                <span className="text-black font-medium capitalize">{data.gender || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span>Certification</span>
                <span className="text-black font-medium text-right">{data.certification || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span>Email</span>
                <span className="text-black font-medium">{data.email}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
