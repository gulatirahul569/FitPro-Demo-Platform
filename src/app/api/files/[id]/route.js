import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { getFileById, canUserAccessFile } from "@/lib/models/file";
import { getPrivateFileStream } from "@/lib/privateStorage";
import { writeAuditLog } from "@/lib/models/auditLog";

export const runtime = "nodejs";

export async function GET(request, { params }) {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const file = await getFileById(id);

  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  let customerOwnerIds = [];
  if (user.role === "user" && file.ownerType === "customer") {
    const db = await getDb();
    const customers = await db
      .collection("customers")
      .find({ userId: String(user.id) })
      .project({ customerId: 1 })
      .toArray();
    customerOwnerIds = customers.map((c) => c.customerId);
  }

  if (!canUserAccessFile(file, user, { customerOwnerIds })) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const result = await getPrivateFileStream(file);

    if (!result) {
      return NextResponse.json({ error: "File unavailable." }, { status: 404 });
    }

    if (user.role === "admin") {
      await writeAuditLog({
        actor: user,
        action: "file.viewed",
        targetType: "file",
        targetId: file.fileId,
        meta: {
          kind: file.kind,
          ownerType: file.ownerType,
          ownerId: file.ownerId,
        },
      });
    }

    const disposition = file.ext === "zip" ? "attachment" : "inline";

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Content-Disposition": `${disposition}; filename="${file.fileId}.${file.ext || "bin"}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Private file download failed:", error?.code || error?.message);
    return NextResponse.json({ error: "Unable to load file." }, { status: 500 });
  }
}
