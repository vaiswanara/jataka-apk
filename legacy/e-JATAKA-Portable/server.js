// Standalone offline zero-dependency static file server for e-JATAKA
const port = 8000;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8"
};

Deno.serve({ port }, async (req) => {
  const url = new URL(req.url);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/" || pathname === "") {
    pathname = "/jataka.html";
  }

  const filePath = "." + pathname;
  try {
    const file = await Deno.open(filePath);
    const dotIdx = pathname.lastIndexOf(".");
    const ext = dotIdx !== -1 ? pathname.substring(dotIdx).toLowerCase() : "";
    const contentType = mimeTypes[ext] || "application/octet-stream";
    return new Response(file.readable, {
      headers: {
        "Content-Type": contentType,
        "Access-Control-Allow-Origin": "*"
      }
    });
  } catch {
    return new Response("Not Found", { status: 404 });
  }
});

