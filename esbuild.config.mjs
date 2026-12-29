import esbuild from 'esbuild';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const watch = process.argv.includes('--watch');

// 源码统一按 LF 喂给 esbuild。这样 Windows 上因编辑器或 Git 自动转换产生 CRLF 的工作区，
// 仍会得到与 Linux 干净检出（以及社区目录的构建校验）字节一致的 main.js 和内联 source map。
const normalizeSourceLineEndings = {
  name: 'normalize-source-line-endings',
  setup(build) {
    const loaders = {
      '.ts': 'ts',
      '.tsx': 'tsx',
      '.mts': 'ts',
      '.cts': 'ts',
      '.js': 'js',
      '.mjs': 'js',
      '.cjs': 'js',
    };
    build.onLoad({ filter: /\.(?:ts|tsx|mts|cts|js|mjs|cjs)$/ }, async (args) => {
      const source = await readFile(args.path, 'utf8');
      return {
        contents: source.replace(/\r\n?/g, '\n'),
        loader: loaders[extname(args.path)] ?? 'js',
      };
    });
  },
};

const options = {
  entryPoints: ['src/main.ts'],
  outfile: 'main.js',
  bundle: true,
  format: 'cjs',
  target: 'es2018',
  platform: 'browser',
  external: ['obsidian'],
  sourcemap: 'inline',
  treeShaking: true,
  logLevel: 'info',
  plugins: [normalizeSourceLineEndings],
};

if (watch) {
  const context = await esbuild.context(options);
  await context.watch();
  console.log('Watching src/ for changes...');
} else {
  await esbuild.build(options);
}
