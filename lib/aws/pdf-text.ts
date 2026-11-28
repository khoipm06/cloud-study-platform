export async function readPdfText(bytes: Uint8Array) {
  if (!globalThis.DOMMatrix) {
    Object.defineProperty(globalThis, "DOMMatrix", {
      value: class DOMMatrix {},
      configurable: true,
    });
  }
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({
    data: bytes,
    isEvalSupported: false,
    stopAtErrors: true,
  });
  try {
    return (await parser.getText({ first: 25 })).text
      .replaceAll("\x00", "")
      .trim()
      .slice(0, 60000);
  } finally {
    await parser.destroy();
  }
}
