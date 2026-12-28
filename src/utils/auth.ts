// The host dashboard may supply a token. A local login lasts for this tab.
export function getToken(): string {
  return sessionStorage.getItem('token') || localStorage.getItem('token') || '';
}

export function isLogin() {
  return /^\/login\/?$/i.test(location.pathname);
}

export function redirectToLogin() {
  sessionStorage.removeItem('token');
  localStorage.removeItem('token');
  if (!isLogin()) {
    const next = location.pathname + location.search + location.hash;
    location.replace('/login?redirect=' + encodeURIComponent(next));
  }
}

export async function login(username: string, password: string) {
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
    redirect: 'error',
    mode: 'same-origin',
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || typeof body?.data !== 'string' || !body.data) {
    throw new Error(
      res.status === 417
        ? '账号或密码错误，或账号不可用'
        : body?.msg || '请检查登录服务',
    );
  }
  sessionStorage.setItem('token', body.data);
  const target = new URLSearchParams(location.search).get('redirect');
  if (target?.startsWith('/') && !target.startsWith('//')) {
    const next = new URL(target, location.origin);
    if (
      next.origin === location.origin &&
      !/^\/login\/?$/i.test(next.pathname) &&
      next.pathname !== '/'
    ) {
      location.replace(next.href);
      return;
    }
  }
  location.replace('/orbit');
}
