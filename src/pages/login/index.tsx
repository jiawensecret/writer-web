import { login } from '@/utils/auth';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input } from 'antd';
import { useState } from 'react';
import styles from './index.less';

export default function LoginPage() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  return (
    <main className={styles.login}>
      <Card className={styles.card}>
        <h1>登录管理后台</h1>
        <Form<{ username: string; password: string }>
          layout="vertical"
          size="large"
          onFinish={async ({ username, password }) => {
            if (pending) return;
            setError('');
            setPending(true);
            try {
              await login(username.trim(), password);
            } catch (err) {
              setError(err instanceof Error ? err.message : '登录失败');
              setPending(false);
            }
          }}
        >
          <Form.Item
            label="账号"
            name="username"
            rules={[
              {
                required: true,
                whitespace: true,
                message: '请输入用户名或手机号',
              },
            ]}
          >
            <Input
              prefix={<UserOutlined />}
              autoComplete="username"
              placeholder="用户名或手机号"
            />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              autoComplete="current-password"
              placeholder="登录密码"
            />
          </Form.Item>
          {error && (
            <Alert role="alert" message={error} type="error" showIcon />
          )}
          <Button block type="primary" htmlType="submit" loading={pending}>
            登录
          </Button>
        </Form>
      </Card>
    </main>
  );
}
