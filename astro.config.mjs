import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

function rehypeScrollableRegions() {
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'element') {
      const cls = node.properties?.className;
      const classList = Array.isArray(cls) ? cls : typeof cls === 'string' ? cls.split(/\s+/) : [];
      if (node.tagName === 'pre') {
        node.properties = {
          ...node.properties,
          tabIndex: 0,
          role: 'region',
          'aria-label': '代码块',
        };
      } else if (classList.includes('katex-display')) {
        node.properties = {
          ...node.properties,
          tabIndex: 0,
          role: 'region',
          'aria-label': '数学公式',
        };
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) visit(child);
    }
  }

  return (tree) => {
    visit(tree);
  };
}

export default defineConfig({
  site: 'https://kingvamp.asia',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex, rehypeScrollableRegions],
    }),
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
    },
  },
});
