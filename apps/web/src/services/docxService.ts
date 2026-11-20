// @ts-ignore
import mammoth from 'mammoth';

export interface DocxDocument {
  name: string;
  html: string;
  messages?: any[];
}

const transformParagraph = (paragraph: any) => {
  if (paragraph.alignment) {
    const align = paragraph.alignment.toLowerCase();
    if (align === 'center') {
      return { ...paragraph, styleName: 'Centered' };
    }
    if (align === 'right') {
      return { ...paragraph, styleName: 'Right' };
    }
    if (align === 'both' || align === 'justify') {
      return { ...paragraph, styleName: 'Justify' };
    }
  }
  return paragraph;
};

const mammothOptions = {
  transformDocument: (mammoth as any).transforms?.paragraph?.(transformParagraph),
  styleMap: [
    "p[style-name='Centered'] => p.text-center:fresh",
    "p[style-name='Center'] => p.text-center:fresh",
    "p[style-name='centered'] => p.text-center:fresh",
    "p[style-name='center'] => p.text-center:fresh",
    "p[style-name='Title'] => h1.text-center:fresh",
    "p[style-name='Subtitle'] => h2.text-center:fresh",
    "p[style-name='Right'] => p.text-right:fresh",
    "p[style-name='right'] => p.text-right:fresh",
    "p[style-name='Justify'] => p.text-justify:fresh",
    "p[style-name='justify'] => p.text-justify:fresh",
    "r[style-name='Strong'] => strong",
    "r[style-name='Emphasis'] => em"
  ],
  convertImage: (mammoth as any).images?.imgElement?.((image: any) => {
    return image.read("base64").then((imageBuffer: string) => {
      return {
        src: `data:${image.contentType};base64,${imageBuffer}`
      };
    });
  })
};

export const docxService = {
  async loadFromUrl(url: string, customName: string = ''): Promise<DocxDocument> {
    if (!url) throw new Error('No URL provided');

    let normalizedUrl = url.trim();
    if (normalizedUrl.includes('epata-notes.dev') && !normalizedUrl.includes('epata-notes.pages.dev')) {
      normalizedUrl = normalizedUrl.replace('epata-notes.dev', 'epata-notes.pages.dev');
    }

    let response: Response | null = null;
    let lastError: any = null;

    // 1. Try direct fetch
    try {
      response = await fetch(normalizedUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (err) {
      lastError = err;
    }

    // 2. Try CORS proxy fallback if direct fetch fails (e.g. cross-origin restrictions in browser)
    if (!response || !response.ok) {
      const proxies = [
        (u: string) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
        (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`
      ];

      for (const proxyFn of proxies) {
        try {
          const proxyUrl = proxyFn(normalizedUrl);
          const proxyRes = await fetch(proxyUrl);
          if (proxyRes.ok) {
            response = proxyRes;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }
    }

    if (!response || !response.ok) {
      throw new Error(`Failed to load document: ${lastError ? lastError.message : 'Network error'}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const result = await (mammoth as any).convertToHtml({ arrayBuffer }, mammothOptions);
    const name = customName || url.split('/').pop()?.replace(/\.docx$/i, '') || 'Lesson Notes';

    return {
      name,
      html: result.value || '<p>No content found in document.</p>',
      messages: result.messages
    };
  }
};
