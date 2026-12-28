import { changeJob, getFile, OrbitError, type Job } from '@/services/orbit';
import {
  CodeOutlined,
  DownloadOutlined,
  FileImageOutlined,
  LeftOutlined,
  PictureOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  RightOutlined,
} from '@ant-design/icons';
import {
  Button,
  Image,
  Modal,
  Popconfirm,
  Progress,
  Spin,
  message,
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import styles from '../index.less';

const labels = {
  queued: '排队中',
  running: '渲染中',
  done: '已完成',
  failed: '失败',
  canceled: '已取消',
};

export function Status({ job }: { job: Job }) {
  return (
    <span className={styles.state} data-state={job.state}>
      {labels[job.state]}
    </span>
  );
}

function openDownload(url: string, name: string) {
  const link = document.createElement('a');
  link.download = name;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
}

// 切换任务或帧时取消旧请求并释放 Blob，避免二次下载已经预览的文件。
function usePreview(id: string, file: string) {
  const [revision, setRevision] = useState(0);
  const [asset, setAsset] = useState<{
    file: string;
    url?: string;
    error?: string;
  }>();
  useEffect(() => {
    setAsset(undefined);
    if (!file) return;
    let url = '';
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await getFile(id, file, controller.signal);
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setAsset({ file, url });
      } catch (error) {
        if (!controller.signal.aborted) {
          setAsset({
            file,
            error: error instanceof Error ? error.message : '加载失败',
          });
        }
      }
    }, 150);
    return () => {
      controller.abort();
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, file, revision]);
  return {
    ...(asset?.file === file ? asset : {}),
    reload() {
      setAsset(undefined);
      setRevision((v) => v + 1);
    },
  };
}

function JobLog({ id, close }: { id: string; close: () => void }) {
  const [revision, setRevision] = useState(0);
  const [log, setLog] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    setLog(undefined);
    getFile(id, 'log.txt', controller.signal)
      .then((r) => r.text())
      .then((text) => {
        if (!controller.signal.aborted) setLog(text || '暂无日志');
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setLog(
          error instanceof OrbitError && error.status === 404
            ? '节点尚未上传日志'
            : error.message,
        );
      });
    return () => controller.abort();
  }, [id, revision]);
  return (
    <Modal
      title="渲染日志"
      open
      width={780}
      onCancel={close}
      footer={
        <Button
          icon={<ReloadOutlined />}
          onClick={() => setRevision((v) => v + 1)}
        >
          刷新日志
        </Button>
      }
    >
      {log === undefined ? <Spin /> : <pre className={styles.log}>{log}</pre>}
    </Modal>
  );
}

interface Props {
  job: Job;
  canManage: boolean;
  onChange: () => void;
}

export default function Preview({ job, canManage, onChange }: Props) {
  const [toast, holder] = message.useMessage();
  const total = job.end - job.start + 1;
  const last = job.start + job.done - 1;
  // 固定当前预览帧，轮询进度只更新滑块可选范围。
  const [frame, setFrame] = useState(Math.max(job.start, last));
  const [video, setVideo] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const download = useRef<AbortController>();
  useEffect(() => () => download.current?.abort(), []);
  const hasVideo = job.movie && job.state === 'done';
  const canCancel = job.state === 'running' || job.state === 'queued';
  const filename = video ? 'video.mp4' : job.done ? `${frame}.png` : '';
  const media = usePreview(job.id, filename);
  const stem =
    job.name.replace(/\.blend$/i, '').replace(/[\\/:*?"<>|]/g, '_') || 'Orbit';

  async function downloadSource() {
    const controller = new AbortController();
    download.current = controller;
    setDownloading(true);
    try {
      const response = await getFile(job.id, 'source.blend', controller.signal);
      const url = URL.createObjectURL(await response.blob());
      openDownload(url, stem + '.blend');
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      if (!controller.signal.aborted)
        toast.error(error instanceof Error ? error.message : '下载失败');
    } finally {
      setDownloading(false);
      download.current = undefined;
    }
  }

  async function change(action: 'cancel' | 'retry') {
    setChanging(true);
    try {
      await changeJob(job.id, action);
      toast.success(action === 'cancel' ? '已取消任务' : '已加入队列');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '任务操作失败');
    } finally {
      setChanging(false);
      onChange();
    }
  }

  return (
    <section className={styles.panel}>
      {holder}
      <div className={styles.line}>
        <h2 title={job.name} className={styles.name}>
          {job.name}
        </h2>
        <Status job={job} />
      </div>
      <div className={styles.stage}>
        {!filename ? (
          <div className={styles.placeholder}>
            <PictureOutlined />
            {canCancel ? '等待首帧' : '暂无已完成帧'}
          </div>
        ) : media.error ? (
          <div className={styles.placeholder}>
            {media.error}
            <Button icon={<ReloadOutlined />} onClick={media.reload}>
              重新加载
            </Button>
          </div>
        ) : !media.url ? (
          <Spin tip={video ? '正在下载视频' : '加载画面'}>
            <div className={styles.loader} />
          </Spin>
        ) : video ? (
          <video src={media.url} controls playsInline />
        ) : (
          <Image
            wrapperClassName={styles.image}
            src={media.url}
            alt={`第 ${frame} 帧`}
            preview={{ mask: '放大查看' }}
          />
        )}
      </div>
      {!video && job.done > 1 && (
        <div className={styles.seek}>
          <Button
            size="small"
            aria-label="上一帧"
            icon={<LeftOutlined />}
            onClick={() => setFrame(frame - 1)}
            disabled={frame <= job.start}
          />
          <input
            aria-label="选择预览帧"
            type="range"
            min={job.start}
            max={last}
            value={frame}
            onChange={(e) => setFrame(Number(e.target.value))}
          />
          <Button
            size="small"
            aria-label="下一帧"
            icon={<RightOutlined />}
            onClick={() => setFrame(frame + 1)}
            disabled={frame >= last}
          />
          <span>第 {frame} 帧</span>
          {frame < last && (
            <Button size="small" type="link" onClick={() => setFrame(last)}>
              最新帧
            </Button>
          )}
        </div>
      )}
      <div className={styles.info}>
        <div className={styles.line}>
          <span>
            {job.start === job.end
              ? `第 ${job.start} 帧`
              : `帧 ${job.start}–${job.end}`}{' '}
            · {job.scale}% · {job.samples ? job.samples + ' 采样' : '工程采样'}
            {job.worker && ' · ' + job.worker}
          </span>
          <strong>
            {job.done} / {total} 帧
          </strong>
        </div>
        <Progress
          size="small"
          showInfo={false}
          percent={Math.floor((100 * job.done) / total)}
          status={job.state === 'failed' ? 'exception' : undefined}
        />
        {job.note && (
          <div className={styles.note} role="status">
            {job.note}
          </div>
        )}
      </div>
      <div className={styles.actions}>
        {filename && (
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            disabled={!media.url}
            onClick={() =>
              media.url &&
              openDownload(
                media.url,
                video ? stem + '.mp4' : `${stem}-${frame}.png`,
              )
            }
          >
            {video ? '下载 MP4' : '下载 PNG'}
          </Button>
        )}
        {hasVideo && (
          <Button
            icon={video ? <FileImageOutlined /> : <PlayCircleOutlined />}
            onClick={() => setVideo(!video)}
          >
            {video ? '返回帧预览' : '查看 MP4'}
          </Button>
        )}
        <Button onClick={() => setLogOpen(true)} icon={<CodeOutlined />}>
          日志
        </Button>
        <Button loading={downloading} onClick={downloadSource}>
          下载工程
        </Button>
        {canManage &&
          (canCancel ? (
            <Popconfirm
              title="取消当前任务？"
              description="已完成的帧会保留，之后可以继续渲染。"
              okText="取消任务"
              cancelText="返回"
              onConfirm={() => change('cancel')}
            >
              <Button danger loading={changing}>
                取消任务
              </Button>
            </Popconfirm>
          ) : (
            job.state !== 'done' && (
              <Button
                icon={<ReloadOutlined />}
                loading={changing}
                onClick={() => change('retry')}
              >
                {job.done ? '继续渲染' : '重新排队'}
              </Button>
            )
          ))}
      </div>
      {logOpen && <JobLog id={job.id} close={() => setLogOpen(false)} />}
    </section>
  );
}
