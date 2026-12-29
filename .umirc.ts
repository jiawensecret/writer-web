import { defineConfig } from '@umijs/max';

export default defineConfig({
  antd: {
    configProvider: {},
    dark: false,
    import: false,
    style: 'less',
    theme: {},
  },
  proxy: {
    '/api': {
      target: process.env.BEGIN_API || 'http://10.100.2.53:8002/',
      changeOrigin: true,
    },
  },
  conventionRoutes: {
    exclude: [/(^|\/)(orbit|mock-apis)\/components\//],
  },
  access: {},
  model: {},
  initialState: {},
  request: {
    dataField: 'data',
  },
  layout: {
    title: '管理后台',
  },
  npmClient: 'yarn',
});
