# My Message Outline

A community plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) · [中文](README.md)

Find your own prompts and screenshots without scrolling through assistant responses and tool calls. Open the timeline icon in the upper-right corner of a conversation to show the native right sidebar.

![Demo: open the outline, view a picture from its thumbnail, jump back to that prompt, scroll the chat while the outline marks the prompt being read, then expand all prompts and switch the order](assets/demo-en.gif)

- Select a prompt to jump to that specific message. The outline follows your reading position.
- Use a chevron to expand one message. The header shows the **current** state: collapsed or partially expanded switches to expanded, and expanded switches to collapsed.
- Select a thumbnail to view the image. Use `Esc` to close it. Expand a group to see more than three images. Files are listed by name.
- Switch between newest and oldest first. A `+` next to the count indicates partial history. Load earlier messages to complete the numbering.

**Select a thumbnail to view the image**

![A phone screenshot opened from the thumbnail of the second prompt, with the outline still visible](assets/image-viewer.png)

**Use a chevron to read the full message**

![The sixth prompt expanded to its full text in the outline](assets/expanded-message.png)

The demo and screenshots show a made-up conversation in the Chinese interface. The plugin follows DSH's display language and supports Chinese and English.

## Install

In **Plugins → Add plugin**, enter `dsh-my-message-outline`, then install and enable it. With the DSH CLI, run this command and adjust the profile if needed:

```sh
dsh plugin --profile web add dsh-my-message-outline
```

When a new version is available, open the plugin on the plugin page and update it there. If the outline icon disappears after a DSH upgrade, open `dsh-my-message-outline` on the plugin page and update it the same way.

To install from GitHub instead, enter `github:stadrape/dsh-my-message-outline`. To update that copy, uninstall it on the plugin page, then install and enable it again from the same address.

To install from a ZIP instead, download it from [Releases](https://github.com/stadrape/dsh-my-message-outline/releases) or use **Code → Download ZIP**. Extract it to a permanent location. In **Plugins → Add plugin**, choose the local folder containing `package.json` and `cordis.patch.yml`, then enable the plugin. Follow any reload prompt. The installation links to that folder, so keep it in place. No build step or separate dependencies are required.

Supports DSH 0.3 (from `0.3.0-rc.4`) and 0.4 (from `0.4.0-rc.1`). Tested in the web client with `0.3.0-rc.4`, `0.3.0-rc.5` and `0.4.0-rc.1`. Navigation relies on the Chat view's row markers. Other versions have not been individually verified. Loading a long history may use additional client memory.

Keys and passwords in your prompts are masked as they are in the chat. The plugin uses DSH's session and image APIs. It stores only the sort preference, makes no model calls and does not send conversation data to third parties.

Run `node test/outline.test.mjs` with Node.js 22+ to test the logic. Run `python scripts/package.py` to create release archives and checksums under `dist/`.

Released under the [MIT license](LICENSE).
