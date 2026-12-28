import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** 빌드한 파일 목록으로 sw.js를 만든다. 인터넷이 없어도 열리게 하는 파일이다. woff는 woff2를 못 읽는 옛 브라우저용이라 뺀다. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const still = readdirSync('public')
      const files = [...Object.keys(bundle).filter(name => /\.(js|css|woff2)$/.test(name)), ...still].sort()
      const template = readFileSync('scripts/sw.template.js', 'utf8')
      const hash = createHash('sha256').update(template).update(files.join('\n')).update(readFileSync('index.html'))
      for (const name of still) hash.update(readFileSync(`public/${name}`))
      const source = template.replace('__FILES__', () => JSON.stringify(files)).replace('__VERSION__', hash.digest('hex').slice(0, 12))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

/** 물려받은 옛 태블릿에서도 열리게 한다. 적지 않으면 Vite를 올릴 때마다 기본값이 새 브라우저로 올라간다(Vite 8은 Safari 16.4부터). */
const BROWSERS = ['es2020', 'chrome87', 'edge88', 'firefox78', 'safari14']

export default defineConfig({
  build: { target: BROWSERS },
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(version) },
  plugins: [react(), tailwindcss(), offline()],
})
