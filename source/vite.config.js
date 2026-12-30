import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const licenses = ['three','@fontsource/barlow'].map(name =>
  readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n\n')

export default defineConfig({
  plugins: [
    viteSingleFile(),
    { name: 'embed-licenses', transformIndexHtml(html){
      return html.replace('</body>', '<!--\n'+ licenses.replaceAll('--','==') +'\n-->\n</body>')
    }}
  ],
  build: {target:'es2020',modulePreload:false,reportCompressedSize:false}
})
