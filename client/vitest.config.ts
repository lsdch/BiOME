import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default defineConfig((env) => {
  const resolvedViteConfig = typeof viteConfig === 'function' ? viteConfig(env) : viteConfig

  const plugins = resolvedViteConfig.plugins?.filter(
    (plugin) => plugin && 'name' in plugin && plugin.name !== 'vite:plugin:mkcert'
  )

  return mergeConfig(
    { ...resolvedViteConfig, plugins },
    {
      test: {
        environment: 'jsdom',
        server: { deps: { inline: ['vuetify'] } },
        exclude: [...configDefaults.exclude, 'e2e/*'],
        root: fileURLToPath(new URL('./', import.meta.url))
        // transformMode: {
        //   web: [/\.[jt]sx$/]
        // }
      }
    }
  )
})
