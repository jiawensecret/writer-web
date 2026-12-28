// 运行时配置
import { RuntimeAntdConfig, RequestConfig } from 'umi';
import { theme } from 'antd';
import services from '@/services/global';
import { getToken, isLogin, redirectToLogin } from '@/utils/auth';
import { RunTimeLayoutConfig } from '@@/plugin-layout/types';

export const antd: RuntimeAntdConfig = (memo) => {
  memo.theme ||= {};
  memo.theme.algorithm = theme.darkAlgorithm;
  return memo;
};

export const request: RequestConfig = {
  timeout: 5000,
  errorConfig: {
    errorHandler() {},
    errorThrower() {},
  },
  requestInterceptors: [
    [
      (url, options) => {
        const token = getToken();
        if (token && new URL(url, location.origin).origin === location.origin) {
          options.headers = options.headers || {};
          options.headers['x-token'] = token;
        }
        return { url, options };
      },
      (error: any) => {
        return Promise.reject(error);
      },
    ],
  ],
  responseInterceptors: [
    [
      (response) => {
        return response;
      },
      (error: any) => {
        if (error.response?.status === 403) redirectToLogin();
        return Promise.reject(error);
      },
    ],
  ],
};
// 全局初始化数据配置，用于 Layout 用户信息和权限初始化
// 更多信息见文档：https://umijs.org/docs/api/runtime-config#getinitialstate
export async function getInitialState(): Promise<Common.Me> {
  if (isLogin()) return {};
  if (!getToken()) {
    redirectToLogin();
    return {};
  }
  const res = await services.GlobalController.getCurrentUser();

  if (!res.data) return {};

  if (res.data.permissions) {
    let k: any[] = [];
    res.data.permissions.forEach((v) => {
      k.push(v.code);
    });
    res.data.permission = k;
  }
  return res.data;
}

export const layout: RunTimeLayoutConfig = () => {
  return {
    pure: isLogin(),
    logout: async () => {
      try {
        await fetch('/api/logout', { headers: { 'x-token': getToken() } });
      } finally {
        redirectToLogin();
      }
    },
    menu: {
      request: async () => {
        if (isLogin() || !getToken()) return [];
        const menuData = await services.GlobalController.getMenus();
        return menuData.data || [];
      },
    },
  };
};

// export const layout = () => {
//   return {
//     menu: {
//       locale: false,
//     },
//     menuDataRender: () => {
//       return [
//         {
//           name: '首页',
//           path: '/home',
//           component: './Home',
//         },
//         {
//           name: '权限演示',
//           path: '/access',
//           component: './Access',
//         },
//         {
//           name: '通用管理',
//           path: '/test',
//           component: '',
//           routes : [
//             {
//               name: ' CRUD 示例',
//               path: '/table',
//               component: './Table',
//             }
//           ]
//         },
//         {
//           name: '通用管理',
//           path: '/test',
//           component: '',
//           routes : [
//             {
//               name: ' CRUD 示例',
//               path: '/table',
//               component: './Table',
//             }
//           ]
//         },
//       ];
//     }
//   };
// };
