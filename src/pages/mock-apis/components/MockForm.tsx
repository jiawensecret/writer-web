import { Form, Input, InputNumber, Modal } from 'antd';
import { useState } from 'react';

type Props = {
  onCancel: () => void;
  onSubmit: (value: MockApi.MockInfo) => Promise<void>;
} & (
  | { createModalVisible: boolean }
  | { updateModalVisible: boolean; values: MockApi.MockInfo }
);

export default function MockForm(props: Props) {
  const [form] = Form.useForm<MockApi.MockInfo>();
  const [saving, setSaving] = useState(false);
  const editing = 'values' in props;
  return (
    <Modal
      title={editing ? '编辑 Mock 接口' : '新建 Mock 接口'}
      open={editing ? props.updateModalVisible : props.createModalVisible}
      onCancel={props.onCancel}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={editing ? props.values : { http_status: 200 }}
        onFinish={async (fields) => {
          if (saving) return;
          setSaving(true);
          try {
            await props.onSubmit(
              editing ? { ...fields, id: props.values.id } : fields,
            );
          } finally {
            setSaving(false);
          }
        }}
      >
        <Form.Item
          name="name"
          label="名称"
          rules={[{ required: true, whitespace: true, message: '请输入名称' }]}
        >
          <Input />
        </Form.Item>
        <Form.Item
          name="code"
          label="编码（路径）"
          rules={[{ required: true, whitespace: true, message: '请输入路径' }]}
        >
          <Input />
        </Form.Item>
        <Form.Item
          name="http_status"
          label="HTTP 状态码"
          rules={[
            {
              required: true,
              type: 'integer',
              min: 100,
              max: 599,
              message: '请输入 100 至 599 的整数',
            },
          ]}
        >
          <InputNumber min={100} max={599} />
        </Form.Item>
        <Form.Item name="response" label="响应内容">
          <Input.TextArea rows={6} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
