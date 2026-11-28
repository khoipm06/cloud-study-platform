import { readPdfText } from "./pdf-text";

type Document = { id: string; name: string; content: string };

export const tutorDocuments = {
  async list(
    s: any,
    thread: { id: string },
  ): Promise<{ id: string; name: string }[]> {
    return s.all(
      "SELECT id,name FROM tutor_documents WHERE thread_id=? ORDER BY created_at,id",
      thread.id,
    );
  },

  async sources(
    s: any,
    thread: { id: string },
    user: { id: string },
  ): Promise<Document[]> {
    return s.all(
      "SELECT d.id,d.name,d.content FROM tutor_documents d JOIN tutor_threads t ON t.id=d.thread_id WHERE t.id=? AND t.user_id=? ORDER BY d.created_at,d.id",
      thread.id,
      user.id,
    );
  },

  async upload(
    s: any,
    thread: { id: string },
    user: { id: string },
    form: FormData,
  ) {
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0)
      return s.fail(422, "Chọn một tệp PDF, TXT hoặc Markdown.");
    if (file.size > 2 * 1024 * 1024)
      return s.fail(413, "Tài liệu tối đa 2 MB.");
    const extension = file.name.split(".").at(-1)?.toLowerCase();
    const bytes = new Uint8Array(await file.arrayBuffer());
    let content: string;
    try {
      if (
        extension === "pdf" &&
        new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-"
      ) {
        content = await readPdfText(bytes);
      } else if (extension === "txt" || extension === "md") {
        content = new TextDecoder("utf-8", { fatal: true })
          .decode(bytes)
          .trim();
      } else {
        return s.fail(422, "Chỉ hỗ trợ PDF có văn bản, TXT và Markdown UTF-8.");
      }
    } catch {
      return s.fail(422, "Không đọc được văn bản trong tài liệu.");
    }
    if (
      content.length < 10 ||
      content.length > 60000 ||
      content.includes("\x00")
    ) {
      return s.fail(
        422,
        "Tài liệu phải có từ 10 đến 60.000 ký tự văn bản đọc được.",
      );
    }
    const saved = await s.run(
      `INSERT INTO tutor_documents(id,thread_id,name,content,created_at)
       SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM tutor_threads WHERE id=? AND user_id=?)
       AND (SELECT count(*) FROM tutor_documents WHERE thread_id=?) < 5`,
      s.uid(),
      thread.id,
      file.name.slice(0, 255),
      content,
      s.now(),
      thread.id,
      user.id,
      thread.id,
    );
    if (!saved.meta.changes)
      return s.fail(409, "Mỗi cuộc trò chuyện chứa tối đa 5 tài liệu.");
  },

  async remove(
    s: any,
    thread: { id: string },
    user: { id: string },
    id: string,
  ) {
    await s.db().transaction(async () => {
      const removed = await s.run(
        "DELETE FROM tutor_documents WHERE id=? AND thread_id=? AND EXISTS(SELECT 1 FROM tutor_threads WHERE id=? AND user_id=?)",
        id,
        thread.id,
        thread.id,
        user.id,
      );
      if (!removed.meta.changes) return s.fail(404, "Không tìm thấy tài liệu.");
      // Answers can quote the deleted document, so remove turns that cite it.
      await s.run(
        "DELETE FROM tutor_messages WHERE thread_id=? AND EXISTS(SELECT 1 FROM jsonb_array_elements(citations::jsonb) citation WHERE citation->>'document_id'=?)",
        thread.id,
        id,
      );
      await s.run(
        "UPDATE tutor_threads SET version=version+1 WHERE id=?",
        thread.id,
      );
    });
  },
};
