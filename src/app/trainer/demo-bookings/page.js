import { redirect } from "next/navigation";

export default function DemoBookingsRedirect() {
  redirect("/trainer/sessions");
}
