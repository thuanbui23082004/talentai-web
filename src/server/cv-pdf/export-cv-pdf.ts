import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright";
import { CV_DOCUMENT_CSS, renderCvHtml } from "@/lib/cv-document/renderer";
import type { CvDocument } from "@/lib/cv-document/model";
import { apiError } from "@/server/bff/responses";

let browserPromise: Promise<Browser> | undefined;
let activeExports = 0;

export async function exportCvPdf(cvDocument: CvDocument): Promise<Response> {
  if (activeExports >= 2)
    return apiError(
      503,
      "CV_PDF_UNAVAILABLE",
      "Hệ thống đang xuất nhiều CV. Vui lòng thử lại.",
    );
  activeExports++;
  let context: Awaited<ReturnType<Browser["newContext"]>> | undefined;
  try {
    browserPromise ??= chromium.launch({ headless: true }).catch((error) => {
      browserPromise = undefined;
      throw error;
    });
    const browser = await browserPromise;
    if (!browser.isConnected()) {
      browserPromise = undefined;
      throw new Error("Browser disconnected");
    }
    context = await browser.newContext({ javaScriptEnabled: false });
    await context.route("**/*", (route) => route.abort());
    const page = await context.newPage();
    const font = await readFile(
      path.join(process.cwd(), "src/assets/fonts/inter-variable.ttf"),
    );
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/ttf;base64,${font.toString("base64")})}body{margin:0}${CV_DOCUMENT_CSS}</style></head><body>${renderCvHtml(cvDocument.content, cvDocument.assets)}</body></html>`;
    await page.setContent(html, { waitUntil: "load", timeout: 15_000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        Array.from(document.images).map((image) => image.decode()),
      );
      document.querySelectorAll<HTMLElement>(".cv-item").forEach((item) => {
        if (item.offsetHeight > 1000) item.classList.add("cv-long-item");
      });
    });
    const bytes = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="TalentAI-CV.pdf"; filename*=UTF-8''${encodeURIComponent(cvDocument.title)}.pdf`,
        "Cache-Control": "private, no-store",
        "X-CV-Version": String(cvDocument.version),
      },
    });
  } catch {
    return apiError(
      503,
      "CV_PDF_UNAVAILABLE",
      "Không thể xuất PDF. CV đã lưu vẫn được giữ nguyên.",
    );
  } finally {
    await context?.close().catch(() => undefined);
    activeExports--;
  }
}
