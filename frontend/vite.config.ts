import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const basePath = '/shabda-brahma'

export default defineConfig({
  base: `${basePath}/`,
  plugins: [
    react(),
    {
      name: 'redirect-base-path-without-trailing-slash',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const [pathname, query] = (request.url ?? '').split('?')
          if (pathname !== basePath) {
            next()
            return
          }

          response.statusCode = 308
          response.setHeader(
            'Location',
            `${basePath}/${query ? `?${query}` : ''}`,
          )
          response.end()
        })
      },
    },
  ],
})