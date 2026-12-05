import { auth } from "../../../auth";
import { redirect } from "next/navigation";
import {
  getTrainerProfile,
  sanitizeTrainerProfileForRole,
} from "@/lib/models/trainerProfile";
import { getGymById } from "@/lib/models/gym";
import ProfileView from "./ProfileView";

export default async function TrainerProfilePage() {
  const session = await auth();

  if (!session?.user || (session.user.role !== "trainer" && session.user.role !== "admin")) {
    redirect("/login");
  }

  const existingProfile = await getTrainerProfile(session.user.id);
  const safeProfile = existingProfile
    ? sanitizeTrainerProfileForRole(
        existingProfile,
        session.user.role === "admin" ? "admin" : "trainer"
      )
    : null;

  let gym = null;
  if (existingProfile?.gymId) {
    gym = await getGymById(existingProfile.gymId);
  }

  const initialData = {
    name: session.user.name || "",
    email: session.user.email || "",
    photo: safeProfile?.photo || "",
    phone: safeProfile?.phone || "",
    gender: safeProfile?.gender || "",
    hasDob: Boolean(existingProfile?.dob),
    specialization: safeProfile?.specialization || "",
    category: safeProfile?.category || "",
    experience: safeProfile?.experience || "",
    certification: safeProfile?.certification || "",
    location: safeProfile?.location || "",
    price: safeProfile?.price || "",
    bio: safeProfile?.bio || "",
    specialties: safeProfile?.specialties || [],
    languages: safeProfile?.languages || [],
    areasServed: safeProfile?.areasServed || [],
    availability: safeProfile?.availability || "",
    emergencyContact: safeProfile?.emergencyContact || { name: "", phone: "", relation: "" },
    payoutDetails: safeProfile?.payoutDetails || {
      method: "upi",
      upiId: "",
      bankName: "",
      accountHolder: "",
      accountNumber: "",
      ifsc: "",
    },
    consentAt: safeProfile?.consentAt || null,
    isListed: safeProfile?.isListed || false,
    listingStatus: safeProfile?.listingStatus || "draft",
    listingAdminNote: safeProfile?.listingAdminNote || "",
    onboardingStage: safeProfile?.onboardingStage || "",
    isVerifiedTrainer: Boolean(safeProfile?.eligibility?.eligible),
    aadhaarMasked: safeProfile?.aadhaarMasked || "",
    certificateFileIds: safeProfile?.verification?.certificateFileIds || [],
    gymId: safeProfile?.gymId || "",
    gymStatus: safeProfile?.gymStatus || null,
    gymName: gym?.name || null,
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-black mb-1">My Profile</h1>
      <p className="text-gray-500 mb-8">
        Keep your public trainer bio, service areas, emergency contact, and payout details up to date.
      </p>

      <ProfileView initialData={initialData} />
    </div>
  );
}
