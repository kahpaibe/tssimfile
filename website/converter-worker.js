importScripts(new URL("../dist/simfiles.js", self.location.href).href);

self.addEventListener("message", ({ data }) => {
  try {
    const result = Simfiles.convertSimfile(
      data.source,
      data.sourceFormat,
      data.outputFormat,
    );
    const requestId =
      data.batchId === undefined
        ? { requestId: data.requestId }
        : { batchId: data.batchId };
    self.postMessage({
      ...requestId,
      text: result.text,
      warnings: result.warnings,
    });
  } catch (error) {
    const requestId =
      data.batchId === undefined
        ? { requestId: data.requestId }
        : { batchId: data.batchId };
    self.postMessage({
      ...requestId,
      error: error instanceof Error ? error.message : "Conversion failed.",
    });
  }
});
