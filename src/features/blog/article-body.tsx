'use client';

import { createElement, useMemo, type ReactNode } from 'react';
import { ChevronDown, List } from 'lucide-react';
import Image from 'next/image';

const allowed = new Set(['p','strong','em','blockquote','ul','ol','li','br','hr','code','pre','del','a','img',
  'h1','h2','h3','h4','h5','h6']);

// Rebuild the CommonMark subset as React nodes. Never insert backend HTML or copy arbitrary attributes.
function parseArticle(html: string) {
  const headings: { id: string; label: string }[] = [];
  const template = document.createElement('template');
  template.innerHTML = html;
  function render(node: Node, key: number, depth = 0): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof Element) || depth > 40) return null;
    const tag = node.localName;
    if (!allowed.has(tag)) return null;
    if (tag === 'br' || tag === 'hr') return createElement(tag, { key });
    if (tag === 'img') {
      const src = node.getAttribute('src');
      return src && /^https:\/\/[^/]/i.test(src) ?
        <Image key={key} unoptimized src={src} alt={node.getAttribute('alt') ?? ''} referrerPolicy="no-referrer"
          width={900} height={500} className="my-6 h-auto max-w-full rounded-xl" /> : null;
    }
    const children = Array.from(node.childNodes, (child, index) => render(child, index, depth + 1));
    if (tag === 'a') {
      const href = node.getAttribute('href') ?? '';
      return /^(https?:\/\/|\/(?![\\/])|#)/i.test(href) ?
        <a key={key} href={href} rel="noreferrer" className="font-medium text-primary underline">{children}</a> : children;
    }
    if (/^h\d$/.test(tag)) {
      const id = 'muc-' + (headings.length + 1);
      headings.push({ id, label: node.textContent ?? '' });
      return createElement(tag === 'h1' ? 'h2' : tag, { key, id,
        className: 'mt-8 scroll-mt-24 text-xl leading-snug font-bold sm:text-2xl' }, children);
    }
    return createElement(tag, { key }, children);
  }
  const content = Array.from(template.content.childNodes, (node, key) => render(node, key));
  return { headings, content };
}

export function ArticleBody({ html }: { html: string }) {
  const article = useMemo(() => typeof document === 'undefined' ? null : parseArticle(html), [html]);
  if (!article) return null;
  return <>
    {article.headings.length > 0 && <details className="my-6 rounded-xl bg-muted px-5 text-sm">
      <summary className="flex cursor-pointer items-center gap-3 py-4 font-semibold"><List size={18} />Mục lục<ChevronDown className="ml-auto size-4" /></summary>
      <ol className="list-decimal space-y-2 pb-5 pl-5">{article.headings.map(h =>
        <li key={h.id}><a className="hover:text-primary hover:underline" href={'#' + h.id}>{h.label}</a></li>)}</ol>
    </details>}
    <div className="space-y-4 leading-[1.85] wrap-anywhere [&_blockquote]:border-l-4 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-auto [&_pre]:rounded-xl [&_pre]:bg-muted [&_pre]:p-4 [&_ul]:list-disc [&_ul]:pl-6">
      {article.content}
    </div>
  </>;
}
