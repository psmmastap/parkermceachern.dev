import * as pdfjsLib from "./vendor/pdf.min.mjs";

const container = document.getElementById("pdf-viewer");

if (container) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    new URL("./vendor/pdf.worker.min.mjs", import.meta.url).href;

  const dpr = window.devicePixelRatio || 1;

  try {
    const pdf = await pdfjsLib.getDocument({url: "../resume.pdf", isEvalSupported: false}).promise;
    container.replaceChildren();

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const cssWidth = Math.min(container.clientWidth, 860);
      const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });

      const canvas = document.createElement("canvas");
      canvas.className = "pdf-page";
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${cssWidth}px`;

      await page.render({
        canvasContext: canvas.getContext("2d"),
        viewport,
      }).promise;

      container.appendChild(canvas);
    }
  } catch (err) {
    // Keep the fallback link visible if rendering fails.
    if (!container.querySelector(".pdf-fallback")) {
      const p = document.createElement("p");
      p.className = "pdf-fallback";
      p.textContent = "Preview unavailable. Use the PDF links above.";
      container.appendChild(p);
    }
    console.error("PDF viewer failed:", err);
  }
}
