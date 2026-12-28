import { getToken, redirectToLogin } from '@/utils/auth';

export interface RenderOptions {
  name: string;
  start: number;
  end: number;
  scale: number;
  samples: number;
  movie: boolean;
}

export interface Job extends RenderOptions {
  id: string;
  state: 'queued' | 'running' | 'done' | 'failed' | 'canceled';
  done: number;
  errors: number;
  created: number;
  note?: string;
  worker?: string;
}

export interface Queue {
  jobs: Job[];
  online: boolean;
  free: number;
}

const chunkSize = 2 * 1024 * 1024;
export const fileLimit = 2 * 1024 ** 3;

export class OrbitError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function send(path: string, options: RequestInit) {
  const token = getToken();
  if (!token) {
    redirectToLogin();
    throw new OrbitError('请先登录', 403);
  }
  const response = await fetch('/api/orbit' + path, {
    ...options,
    headers: { ...options.headers, 'x-token': token },
    cache: 'no-store',
    mode: 'same-origin',
    redirect: 'error',
  });
  if (response.ok) return response;
  if (response.status === 403) redirectToLogin();
  const body = await response.json().catch(() => null);
  const hint =
    response.status === 405 ? '没有操作权限' : `请求失败（${response.status}）`;
  throw new OrbitError(body?.msg || hint, response.status);
}

async function request<T>(path: string, options: RequestInit): Promise<T> {
  const response = await send(path, options);
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== 'object' || !('data' in result)) {
    throw new Error('未收到 Orbit 数据，请检查 API 转发设置');
  }
  return result.data;
}

export async function getQueue(signal: AbortSignal) {
  const queue = await request<Queue>('/jobs', { signal });
  if (
    !queue ||
    !Array.isArray(queue.jobs) ||
    typeof queue.online !== 'boolean'
  ) {
    throw new Error('任务列表格式有误，请检查 Orbit 服务版本');
  }
  return queue;
}

export function changeJob(id: string, action: 'cancel' | 'retry') {
  return request('/jobs/' + encodeURIComponent(id) + '/' + action, {
    method: 'POST',
  });
}

export async function getFile(
  id: string,
  filename: string,
  signal: AbortSignal,
) {
  const response = await send(
    `/jobs/${encodeURIComponent(id)}/files/${encodeURIComponent(filename)}`,
    { signal },
  );
  if (response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('文件接口返回了网页，请检查 API 转发设置');
  }
  return response;
}

export async function submitJob(
  file: File,
  options: RenderOptions,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
) {
  const upload = await request<{ id: string }>('/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...options, filename: file.name, size: file.size }),
    signal,
  });
  const path = '/uploads/' + encodeURIComponent(upload.id);
  try {
    let offset = 0;
    while (offset < file.size) {
      const end = Math.min(offset + chunkSize, file.size);
      const part = await request<{ offset: number }>(
        path + '?offset=' + offset,
        {
          method: 'PUT',
          body: file.slice(offset, end, 'application/octet-stream'),
          signal,
        },
      );
      if (part.offset !== end)
        throw new Error('上传进度与服务器不一致，请重新上传');
      offset = end;
      onProgress(Math.floor((100 * offset) / file.size));
    }
    // 发布请求可能已落盘，不自动重发，以免同一工程重复入队。
    return await request<{ id: string }>(path + '/submit', {
      method: 'POST',
      signal,
    });
  } catch (error) {
    void send(path, { method: 'DELETE' }).catch(() => {});
    throw error;
  }
}
