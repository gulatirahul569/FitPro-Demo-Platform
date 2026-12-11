import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getVideosByTrainer } from "@/lib/models/video";
import VideosManager from "./VideosManager";
import Reveal from "@/components/ui/Reveal";

export const metadata = {
  title: "My Videos | KP WELLORA Trainer",
  description: "Upload, preview, and manage your training videos.",
};

export default async function TrainerVideosPage() {
  const session = await auth();

  if (
    !session?.user ||
    (session.user.role !== "trainer" && session.user.role !== "admin")
  ) {
    redirect("/login");
  }

  const videos = await getVideosByTrainer(session.user.id);

  const serialized = videos.map((v) => ({
    ...v,
    _id: v._id.toString(),
  }));

  return (
    <div>
      <Reveal>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-black">My Videos</h1>
          <p className="text-gray-500 text-sm mt-1">
            Upload and manage your workout videos. One can be your free demo; the rest are
            unlocked for clients in paid coaching packages.
          </p>
        </div>
      </Reveal>

      <VideosManager initialVideos={serialized} />
    </div>
  );
}
