const DRIVE_FILE_ID_RE = /^[a-zA-Z0-9_-]{10,120}$/;

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const fileId = (url.searchParams.get("id") || "").trim();

  if (!DRIVE_FILE_ID_RE.test(fileId)) {
    return new Response(
      JSON.stringify({ error: "Invalid or missing Google Drive file ID." }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
        },
      },
    );
  }

  const downloadUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;

  try {
    const upstream = await fetch(downloadUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": "e-Jataka-Profile-Importer/1.0",
        Accept: "application/json, text/plain, */*",
      },
    });

    if (!upstream.ok) {
      return new Response(
        JSON.stringify({
          error: `Google Drive returned ${upstream.status} ${upstream.statusText}. Make sure the file is shared as "Anyone with the link".`,
        }),
        {
          status: upstream.status === 404 ? 404 : 502,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
          },
        },
      );
    }

    const text = await upstream.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return new Response(
        JSON.stringify({
          error: "Google Drive did not return valid JSON. Make sure the file is shared as \"Anyone with the link\" and is a valid .json profile.",
        }),
        {
          status: 422,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
          },
        },
      );
    }

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Failed to fetch from Google Drive.",
      }),
      {
        status: 502,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
        },
      },
    );
  }
}
