import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    modulePreload: {
      resolveDependencies: (_url, dependencies) => (
        dependencies.filter((dependency) => !dependency.includes('/3d-viewer-'))
      ),
    },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: '3d-viewer',
              test: /node_modules[\\/](?:@google[\\/]model-viewer|@monogrid[\\/]gainmap-js|@lit[\\/]|lit(?:-element|-html)?|three)(?:[\\/]|$)/,
              priority: 20,
            },
            {
              name: 'vendor',
              test: /node_modules[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
