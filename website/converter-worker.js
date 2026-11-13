importScripts(new URL("../dist/simfiles.js", self.location.href).href);

self.addEventListener("message", ({ data }) => {
  try {
    const result = Simfiles.convertSimfile(
      data.source,
      data.sourceFormat,
      data.outputFormat,
    );
    self.postMessage({
      requestId: data.requestId,
      text: result.text,
      warnings: result.warnings,
    });
  } catch (error) {
    self.postMessage({
      requestId: data.requestId,
      error: error instanceof Error ? error.message : "Conversion failed.",
    });
  }
});
