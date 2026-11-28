import { attachmentContext } from "../social-services";
import type { S3Storage } from "./storage";
import { fileKind } from "../rules";

async function context(s: any, u: any, b: any) {
  if (b.lesson_id) {
    const { c, l } = await s.lesson(u, s.str(b.lesson_id), true);
    return {
      kind: "MATERIAL",
      course_id: c.id,
      lesson_id: l.id,
      post_id: null,
      message_id: null,
    };
  }
  const selected = await attachmentContext(s, u, b.post_id, b.message_id, true);
  return { kind: "COMMUNITY", lesson_id: null, ...selected };
}

export async function directUpload(
  s: any,
  req: Request,
  path: string[],
  u: any,
) {
  if (!["upload-url", "upload-complete"].includes(path[0])) return null;
  const storage: S3Storage = s.env.BUCKET;
  const b: any = await req.json();
  if (path[0] === "upload-url") {
    const ctx = await context(s, u, b);
    const name = s.str(b.name, 1, 200),
      size = b.size,
      mime = b.mime;
    if (
      !["application/pdf", "image/png", "image/jpeg"].includes(mime) ||
      !Number.isInteger(size) ||
      size < 1 ||
      size >
        (ctx.kind === "MATERIAL" && mime === "application/pdf" ? 10 : 5) *
          1024 *
          1024
    )
      s.fail(422, "Unsupported file type or size");
    const extension = name.split(".").pop()?.toLowerCase();
    if (
      ctx.kind === "COMMUNITY" &&
      !(mime === "application/pdf"
        ? extension === "pdf"
        : mime === "image/png"
          ? extension === "png"
          : ["jpg", "jpeg"].includes(extension || ""))
    )
      s.fail(422, "Invalid filename extension");
    if (
      typeof b.checksum !== "string" ||
      !/^[A-Za-z0-9+/]{43}=$/.test(b.checksum)
    )
      s.fail(422, "SHA-256 checksum is required");
    const id = s.uid(),
      stage = "materials/detached/" + id;
    await s.run(
      "INSERT INTO upload_intents(id,user_id,kind,course_id,lesson_id,post_id,message_id,object_key,name,mime,size,checksum,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id,
      u.id,
      ctx.kind,
      ctx.course_id,
      ctx.lesson_id,
      ctx.post_id,
      ctx.message_id,
      stage,
      name,
      mime,
      size,
      b.checksum,
      new Date(Date.now() + 300000).toISOString(),
    );
    return s.json(
      {
        id,
        url: await storage.upload(stage, size, mime, b.checksum),
        headers: { "Content-Type": mime, "x-amz-checksum-sha256": b.checksum },
        expires_in: 300,
      },
      201,
    );
  }
  const intent = await s.one(
    "SELECT * FROM upload_intents WHERE id=? AND user_id=?",
    s.str(b.id),
    u.id,
  );
  if (!intent) s.fail(404, "Upload not found");
  await context(s, u, intent);
  if (intent.status === "COMPLETED")
    return s.json({
      id: intent.id,
      status: intent.kind === "MATERIAL" ? "READY" : "PENDING",
    });
  if (intent.expires_at < s.now()) s.fail(410, "Upload expired");
  const head = await storage.head(intent.object_key);
  if (
    !head ||
    head.size !== intent.size ||
    head.checksum !== intent.checksum ||
    head.mime !== intent.mime
  )
    s.fail(422, "Upload metadata or checksum mismatch");
  // Only eight signature bytes are read. File transfer never traverses the app.
  if (fileKind(await storage.prefix(intent.object_key)) !== intent.mime)
    s.fail(422, "Invalid file signature");
  const key =
    (intent.kind === "MATERIAL" ? "materials/" : "community/") + intent.id;
  await storage.copy(intent.object_key, key, head!.etag!);
  try {
    await s.db().transaction(async () => {
      await context(s, u, intent);
      const claim = await s.run(
        "UPDATE upload_intents SET status='COMPLETED' WHERE id=? AND status='PENDING'",
        intent.id,
      );
      if (!claim.meta.changes) return;
      if (intent.kind === "MATERIAL") {
        await s.run(
          "INSERT INTO materials(id,lesson_id,object_key,name,mime,size,created_at) VALUES(?,?,?,?,?,?,?)",
          intent.id,
          intent.lesson_id,
          key,
          intent.name,
          intent.mime,
          intent.size,
          s.now(),
        );
      } else {
        const count = await s.one(
          "SELECT count(*) n FROM community_files WHERE (post_id=? OR message_id=?) AND status<>'DETACHED'",
          intent.post_id,
          intent.message_id,
        );
        if (count.n >= 3) s.fail(422, "Maximum three attachments");
        const daily = await s.one(
          "SELECT count(*) n FROM community_files WHERE owner_id=? AND created_at>?",
          u.id,
          new Date(Date.now() - 86400000).toISOString(),
        );
        if (daily.n >= 20) s.fail(429, "Daily attachment limit reached");
        await s.run(
          "INSERT INTO community_files(id,course_id,owner_id,post_id,message_id,object_key,name,mime,size,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
          intent.id,
          intent.course_id,
          u.id,
          intent.post_id,
          intent.message_id,
          key,
          intent.name,
          intent.mime,
          intent.size,
          s.now(),
        );
      }
    }, "upload:" + u.id);
  } catch (error) {
    await storage.delete(key);
    throw error;
  }
  await storage.delete(intent.object_key);
  return s.json(
    { id: intent.id, status: intent.kind === "MATERIAL" ? "READY" : "PENDING" },
    201,
  );
}
