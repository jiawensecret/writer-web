import { fileLimit, submitJob, type RenderOptions } from '@/services/orbit';
import {
  CloudUploadOutlined,
  FileOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Progress,
  Upload,
} from 'antd';
import { useEffect, useRef, useState } from 'react';
import styles from '../index.less';

const defaults = { start: 1, end: 1, samples: 0, scale: 100, movie: true };

function integer(min: number, max: number) {
  return [
    {
      type: 'integer' as const,
      required: true,
      min,
      max,
      message: `请输入 ${min}–${max} 的整数`,
    },
  ];
}

function bytes(n: number) {
  return n < 1024 ** 2
    ? Math.ceil(n / 1024) + ' KiB'
    : (n / 1024 ** 2).toFixed(1) + ' MiB';
}

export default function SubmitPanel({
  onCreated,
}: {
  onCreated: (id: string) => void;
}) {
  const [form] = Form.useForm<RenderOptions>();
  const start = Form.useWatch('start', form);
  const end = Form.useWatch('end', form);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number>();
  const submission = useRef<AbortController>();
  const busy = progress !== undefined;
  useEffect(() => () => submission.current?.abort(), []);

  function selectFile(next: File) {
    setFile(undefined);
    form.resetFields(['name']);
    if (!/\.blend$/i.test(next.name)) {
      setError('请选择 .blend 格式的 Blender 工程');
    } else if (next.size < 8 || next.size > fileLimit) {
      setError('工程文件过小或超过上限，最大 2 GiB');
    } else {
      setFile(next);
      setError('');
      form.setFieldValue('name', next.name.slice(0, 100));
    }
    return Upload.LIST_IGNORE;
  }

  async function submit(values: RenderOptions) {
    if (!file || submission.current) return;
    const controller = new AbortController();
    submission.current = controller;
    setError('');
    setProgress(0);
    let publishing = false;
    try {
      const job = await submitJob(
        file,
        {
          ...values,
          name: values.name.trim(),
          movie: values.end > values.start && values.movie,
        },
        (percent) => {
          publishing = percent === 100;
          setProgress(percent);
        },
        controller.signal,
      );
      setFile(undefined);
      form.resetFields(['name']);
      onCreated(job.id);
    } catch (err) {
      if (!controller.signal.aborted) {
        const message = err instanceof Error ? err.message : '上传失败';
        setError(
          publishing
            ? message + '。请先核对任务记录，再决定是否重试。'
            : message,
        );
      }
    } finally {
      submission.current = undefined;
      setProgress(undefined);
    }
  }

  return (
    <section className={styles.panel}>
      <h2>新建任务</h2>
      <Form
        form={form}
        layout="vertical"
        initialValues={defaults}
        onFinish={submit}
        requiredMark={false}
        disabled={busy}
        className={styles.form}
      >
        <Upload.Dragger
          accept=".blend"
          beforeUpload={selectFile}
          maxCount={1}
          disabled={busy}
          showUploadList={false}
        >
          <div className={styles.target}>
            {file ? <FileOutlined /> : <CloudUploadOutlined />}
            <div>
              <strong>{file ? file.name : '选择或拖入 .blend 工程'}</strong>
              <small>
                {file ? bytes(file.size) + ' · 点击更换' : '单个文件最大 2 GiB'}
              </small>
            </div>
          </div>
        </Upload.Dragger>
        <Form.Item
          label="任务名称"
          name="name"
          rules={[
            {
              required: true,
              whitespace: true,
              max: 100,
              message: '请输入任务名称，最多 100 字',
            },
          ]}
        >
          <Input maxLength={100} placeholder="默认使用工程文件名" />
        </Form.Item>
        <div className={styles.pair}>
          <Form.Item label="起始帧" name="start" rules={integer(1, 1048574)}>
            <InputNumber min={1} max={1048574} />
          </Form.Item>
          <Form.Item
            label="结束帧"
            name="end"
            dependencies={['start']}
            rules={[
              ...integer(1, 1048574),
              ({ getFieldValue }) => ({
                async validator(_, value) {
                  const count = value - getFieldValue('start') + 1;
                  if (count < 1) throw new Error('结束帧不能早于起始帧');
                  if (count > 10000) throw new Error('最多 10000 帧');
                },
              }),
            ]}
          >
            <InputNumber min={1} max={1048574} />
          </Form.Item>
          <Form.Item label="尺寸比例" name="scale" rules={integer(1, 100)}>
            <InputNumber min={1} max={100} addonAfter="%" />
          </Form.Item>
          <Form.Item
            label="采样数"
            name="samples"
            tooltip="填 0 沿用工程设置"
            rules={integer(0, 4096)}
          >
            <InputNumber min={0} max={4096} />
          </Form.Item>
        </div>
        <Form.Item name="movie" valuePropName="checked">
          <Checkbox disabled={busy || !(end > start)}>
            多帧时合成无声 MP4
          </Checkbox>
        </Form.Item>
        {error && <Alert type="error" message={error} showIcon />}
        {progress !== undefined ? (
          <div role="status">
            <div className={styles.line}>
              {progress === 100 ? '正在创建任务…' : `正在上传 ${progress}%`}
              <Button
                size="small"
                disabled={progress === 100}
                onClick={() => submission.current?.abort()}
              >
                取消上传
              </Button>
            </div>
            <Progress percent={progress} showInfo={false} size="small" />
          </div>
        ) : (
          <Button
            type="primary"
            block
            size="large"
            icon={<PlusOutlined />}
            htmlType="submit"
            disabled={!file}
          >
            加入渲染队列
          </Button>
        )}
        <small>
          仅提交可信工程。请先打包外部贴图，模拟缓存需另行准备。采样数填 0
          沿用工程设置。
        </small>
      </Form>
    </section>
  );
}
