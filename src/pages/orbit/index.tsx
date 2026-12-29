import { getQueue, OrbitError, type Job, type Queue } from '@/services/orbit';
import {
  CloudServerOutlined,
  HddOutlined,
  PictureOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useModel } from '@umijs/max';
import { Alert, Button, Input, Result, Spin, message } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import Preview, { Status } from './components/Preview';
import SubmitPanel from './components/SubmitPanel';
import styles from './index.less';

function useQueue() {
  const [queue, setQueue] = useState<Queue>();
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const timer = useRef<number>();
  const pending = useRef<AbortController>();

  const refresh = useCallback(async function poll() {
    window.clearTimeout(timer.current);
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    let delay = 3000;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    try {
      const next = await getQueue(controller.signal);
      if (pending.current !== controller) return;
      setQueue(next);
      setError('');
    } catch (err) {
      if (pending.current !== controller) return;
      setError(
        controller.signal.aborted
          ? '队列响应超时'
          : err instanceof Error
          ? err.message
          : '无法读取队列',
      );
      if (err instanceof OrbitError && [403, 405].includes(err.status)) {
        setForbidden(true);
        delay = 0;
      } else {
        delay = 10000;
      }
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller && delay && !document.hidden) {
        timer.current = window.setTimeout(poll, delay);
      }
    }
  }, []);

  useEffect(() => {
    if (forbidden) return;
    const stop = () => {
      window.clearTimeout(timer.current);
      pending.current?.abort();
      pending.current = undefined;
    };
    const toggle = () => (document.hidden ? stop() : void refresh());
    toggle();
    document.addEventListener('visibilitychange', toggle);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', toggle);
    };
  }, [refresh, forbidden]);
  return { queue, error, forbidden, refresh };
}

function History({
  jobs,
  selected,
  select,
}: {
  jobs: Job[];
  selected?: string;
  select: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const visible = jobs.filter((job) =>
    job.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className={styles.panel}>
      <div className={styles.historyHead}>
        <h2>
          任务记录 <small>{jobs.length}</small>
        </h2>
        <span>
          {jobs.filter((job) => job.state === 'running').length} 渲染中 ·{' '}
          {jobs.filter((job) => job.state === 'queued').length} 排队中
        </span>
        <Input
          prefix={<SearchOutlined />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="查找任务"
          allowClear
          aria-label="查找任务"
        />
      </div>
      <div className={styles.history}>
        {visible.length === 0 && (
          <div className={styles.empty}>
            {jobs.length ? '没有匹配的任务' : '还没有任务记录'}
          </div>
        )}
        {visible.map((job) => (
          <button
            key={job.id}
            type="button"
            aria-pressed={job.id === selected}
            onClick={() => select(job.id)}
            className={styles.record}
          >
            <strong className={styles.name} title={job.name}>
              {job.name}
            </strong>
            <span className={styles.created}>
              {new Date(job.created * 1000).toLocaleString('zh-CN', {
                hour12: false,
              })}
            </span>
            <span className={styles.format}>
              {job.movie ? 'PNG + MP4' : 'PNG'} · {job.scale}%
            </span>
            <span>
              {job.done} / {job.end - job.start + 1} 帧
            </span>
            <Status job={job} />
          </button>
        ))}
      </div>
    </section>
  );
}

function Workspace({ canManage }: { canManage: boolean }) {
  const { queue, error, forbidden, refresh } = useQueue();
  const [selected, select] = useState<string>();
  const [toast, holder] = message.useMessage();
  const jobs = queue?.jobs ?? [];
  const job =
    jobs.find((item) => item.id === selected) ??
    jobs.find((item) => item.state === 'running') ??
    jobs[0];
  useEffect(() => {
    if (!selected && job) select(job.id);
  }, [selected, job?.id]);

  function onCreated(id: string) {
    select(id);
    toast.success('任务已加入队列');
    refresh();
  }

  if (forbidden) return <Result status="403" title={error} />;
  return (
    <div className={styles.root}>
      {holder}
      <div className={styles.top}>
        <h1>
          <i aria-hidden="true" />
          Orbit <span>渲染工作台</span>
        </h1>
        <div className={styles.stats}>
          <span className={!error && queue?.online ? styles.online : ''}>
            <CloudServerOutlined />{' '}
            {error
              ? '连接异常'
              : !queue
              ? '连接中'
              : queue.online
              ? '节点在线'
              : '节点离线'}
          </span>
          {queue && (
            <span>
              <HddOutlined /> 可用 {queue.free} GB
            </span>
          )}
          <Button
            icon={<ReloadOutlined />}
            aria-label="刷新队列"
            title="刷新队列"
            type="text"
            onClick={refresh}
          />
        </div>
      </div>
      {error && (
        <Alert
          showIcon
          type="error"
          message={error}
          description={
            queue
              ? '正在展示上次成功获取的记录，将自动重连。'
              : '请检查后台配置，稍后将自动重试。'
          }
        />
      )}
      <div className={canManage ? styles.grid : styles.viewer}>
        {job ? (
          <Preview
            key={job.id}
            job={job}
            canManage={canManage && !error}
            onChange={refresh}
          />
        ) : (
          <section className={styles.panel}>
            <h2>渲染预览</h2>
            <div className={styles.stage}>
              {!queue && !error ? (
                <Spin />
              ) : (
                <div className={styles.placeholder}>
                  <PictureOutlined />
                  {error ? '无法加载预览' : '完成首帧后可在这里查看结果'}
                </div>
              )}
            </div>
          </section>
        )}
        {canManage && <SubmitPanel onCreated={onCreated} />}
      </div>
      {queue && <History jobs={jobs} selected={job?.id} select={select} />}
    </div>
  );
}

export default function Orbit() {
  const { initialState, loading } = useModel('@@initialState');
  if (loading) return <Spin />;
  const allowed = (code: string) =>
    initialState?.id === 1 ||
    initialState?.permission?.includes(code) ||
    initialState?.permissions?.some((p) => p.code === code);
  if (!allowed('orbit:read'))
    return <Result status="403" title="没有查看渲染任务的权限" />;
  return <Workspace canManage={!!allowed('orbit:manage')} />;
}
