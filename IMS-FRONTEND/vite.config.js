


import process from 'node:process'

import { defineConfig, loadEnv } from 'vite'

import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {

  const env = loadEnv(mode, process.cwd(), '')

  const apiProxyTarget =

    env.VITE_API_PROXY_TARGET || 'http://localhost:5237'

  const proxyOptions = {

    target: apiProxyTarget,

    changeOrigin: true,

    secure: true,

    ws: true,

    timeout: 120000,

    proxyTimeout: 120000,

  }

  const staticPaths = [

    '/uploads',

    '/images',

    '/static',

    '/media',

    '/wwwroot',

    '/assets',

    '/files',

  ]

  const staticProxies = Object.fromEntries(

    staticPaths.map(path => [path, proxyOptions]),

  )

  return {

    plugins: [react()],

    server: {

      host: '0.0.0.0',

      port: 5173,

      proxy: {

        '/api': proxyOptions,

        ...staticProxies,

      },

    },

  }

})
