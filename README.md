# 对话目录 · My Message Outline

**在 DeepSeek Harness 的长对话里，只看自己发过的消息。** 点击一条提问跳回原文，点击缩略图查看图片，不用反复翻过 AI 回复和工具输出。

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）社区插件 · [English](README.en.md) · [更新记录](CHANGELOG.md)

![演示：打开对话目录，点缩略图看大图，点这条消息跳回原文，滚动对话时目录标出正在看的那条，最后全部展开、切换排序](assets/demo.gif)

## 使用

打开一个会话，点击聊天窗口右上角的**反向时间轴**图标（横线在左，三个圆点在右）。目录使用 DSH 原生右侧标签页，再次点击图标可隐藏目录。

| 想做什么 | 操作 |
| --- | --- |
| 找到某次提问 | 点击目录中的文字或编号。即使内容完全相同，每条消息也有独立的定位位置。 |
| 浏览长消息 | 点单条箭头，或点顶部的状态按钮。显示“已收起”或“部分展开”时，点击全部展开；显示“已展开”时，点击全部收起。 |
| 定位截图和文件 | 默认显示最多 3 张缩略图，点 `+N` 展开其余图片。点击图片可放大、查看原始大小，按 `Esc` 关闭。文件显示文件名。 |
| 从头回顾 | 点“最新优先”切换时间顺序，编号仍按发送顺序排列。滚动聊天时，目录高亮当前消息。 |
| 查更早的消息 | 数量旁的 `+` 表示历史尚未加载完整。大会话可点“加载更早的消息”；此时编号暂用圆点代替。 |

**点缩略图，看大图**

![从目录第 2 条的缩略图打开手机截图，右侧目录仍然可见](assets/image-viewer.png)

**点箭头，在目录里看全文**

![目录第 6 条展开后，显示完整的三条要求](assets/expanded-message.png)

动图和截图里的对话、图片和时间都是编的示例，不是真实会话。

## 安装

在 DSH 中打开 **插件 → 添加插件**，填入下面的地址，安装并启用。无法访问 GitHub 时，可按 DSH 的提示改用国内镜像。

```text
github:stadrape/dsh-my-message-outline
```

也可以用 DSH CLI 安装（按实际 profile 调整）：

```sh
dsh plugin --profile web add github:stadrape/dsh-my-message-outline
```

更新时，先在插件页卸载，再用同一个地址重新安装并启用。用 CLI 的话，再执行一次上面的命令即可。

### 从压缩包安装

1. 在 [GitHub Releases](https://github.com/stadrape/dsh-my-message-outline/releases) 下载 `dsh-my-message-outline-1.1.3.zip`，或从仓库选择 **Code → Download ZIP**。
2. 解压到准备长期保留的目录。找到直接包含 `package.json` 和 `cordis.patch.yml` 的文件夹。
3. 在 DSH 中打开 **插件 → 添加插件**，选择本地目录或填写该文件夹的完整路径，安装并启用。若界面未更新，请按 DSH 提示重新加载。

不需要构建、安装 npm 依赖或手动修改 DSH 配置。本地目录安装使用链接，请勿移动或删除该文件夹。卸载时先在插件管理中移除插件。

已使用 DSH CLI 的用户也可在解压目录的上一级执行以下命令（按实际文件夹名和 profile 调整）：

```sh
dsh plugin --profile web add ./dsh-my-message-outline
```

## 兼容性与隐私

- 基于 DSH 的 Desktop / Web 客户端接口开发，已在 `0.3.0-rc.4` 和 `0.3.0-rc.5` 的网页版中实测，声明的版本范围为 `^0.3.0-rc.4`。定位依赖聊天视图中的消息锚点，其他版本未逐一验证。
- 仅列出当前会话已记录的用户输入和对话进行中发送的补充消息，不列出 AI 回复、工具结果或系统提示。折叠的继承历史不会被主动展开。
- 消息里的密钥和密码，在目录里和对话中一样打码显示。
- 通过 DSH 会话接口读取图片与历史。插件不将消息发往第三方、不调用模型、不另存聊天内容，仅在本地记住排序偏好。加载大型会话的全部历史可能增加客户端内存占用。

## 开发与反馈

在仓库根目录使用 Node.js 22 或更新版本运行 `node test/outline.test.mjs`。测试使用构造的消息数据，不读取实际会话。无需前端编译。使用 `python scripts/package.py` 可在 `dist/` 生成发行包和校验文件。

在 [Issues](https://github.com/stadrape/dsh-my-message-outline/issues) 反馈问题时，请提供 DSH 版本、平台和复现步骤。如需附图，请先遮盖对话内容、账号和本地路径。

## 许可证

[MIT](LICENSE)
