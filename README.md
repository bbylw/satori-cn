![Satori](https://github.com/vercel/satori/raw/main/.github/card.png)

**Satori**：将 HTML 与 CSS 转换为 SVG 的库。

> **注意**
>
> 若要在你的项目中使用 Satori 生成 PNG 图片（如 Open Graph 图片和社交分享卡片），请查看我们的[公告](https://vercel.com/blog/introducing-vercel-og-image-generation-fast-dynamic-social-card-images)以及[Vercel 的 Open Graph 图片生成文档 →](https://vercel.com/docs/og-image-generation)
>
> 若要在 Next.js 中使用，请查看 [Open Graph 图片生成示例 →](https://vercel.com/docs/og-image-generation/examples)

## 概述

Satori 支持 JSX 语法，使用起来非常直观。下面是基本用法的概览：

```jsx
// api.jsx
import satori from 'satori'

const svg = await satori(
  <div style={{ color: 'black' }}>hello, world</div>,
  {
    width: 600,
    height: 400,
    fonts: [
      {
        name: 'Roboto',
        // 使用 `fs`（仅限 Node.js）或 `fetch` 将字体读取为 Buffer/ArrayBuffer，并在此处提供 `data`。
        data: robotoArrayBuffer,
        weight: 400,
        style: 'normal',
      },
    ],
  },
)
```

Satori 会将元素渲染为 600×400 的 SVG，并返回 SVG 字符串：

```js
'<svg ...><path d="..." fill="black"></path></svg>'
```

要将它渲染为 PNG，可以使用 [Sharp](https://sharp.pixelplumbing.com)，它通过 librsvg 绘制 SVG：

```js
import sharp from 'sharp'

const png = await sharp(Buffer.from(svg)).png().toBuffer()
```

在底层，它会处理布局计算、字体、排版等工作，生成与浏览器中完全一致 HTML 和 CSS 渲染效果的 SVG。

<br/>

## 文档

### JSX

Satori 只接受纯函数且无状态的 JSX 元素。你可以使用 HTML 元素的子集（见下文），也可以使用自定义的 React 组件，但 `useState`、`useEffect` 等 React API 不受支持，且 `dangerouslySetInnerHTML` 仅在 `<style>` 和 `<script>` 上受支持。

#### 实验性：内置 JSX 支持

Satori 提供了一个实验性的 JSX 运行时，无需安装 React 即可使用。你可以通过 [`@jsxImportSource` 编译指示](https://www.typescriptlang.org/tsconfig/#jsxImportSource)按文件启用它。未来，它只会自动补全 Satori 支持的 HTML 元素和 CSS 属性的子集，以提供更好的类型安全。

```tsx
/** @jsxRuntime automatic */
/** @jsxImportSource satori/jsx */

import satori from 'satori';
import { FC, JSXNode } from 'satori/jsx';

const MyComponent: FC<{ children: JSXNode }> = ({ children }) => (
  <div style={{ color: 'black' }}>{children}</div>
)

const svg = await satori(
  <MyComponent>hello, world</MyComponent>,
  options,
)
```

#### 不使用 JSX

如果你没有启用 JSX 转译器，可以直接传入[类似 React 元素的对象](https://reactjs.org/docs/introducing-jsx.html)，它们带有 `type`、`props.children` 和 `props.style`（以及其他属性）：

```js
await satori(
  {
    type: 'div',
    props: {
      children: 'hello, world',
      style: { color: 'black' },
    },
  },
  options
)
```

### HTML 元素

由于特殊的用例，Satori 只支持 HTML 和 CSS 功能的一个有限子集。一般来说，只实现了那些静态且可见的元素和属性。

例如，`cursor` CSS 属性不在考虑范围内。文本输入框会显示其 value 或 placeholder（可通过 `::placeholder` 设置样式），按钮显示其 label，select 显示选中项，或在使用 `multiple` 或 `size` 时显示其选项，但其他表单控件没有内容。`<style>` 元素会应用其 CSS，见[样式表](#stylesheets)，但通过 `<link>` 或 `<script>` 引用的外部资源不会被加载。

此外，由于 Satori 基于 [SVG 1.1 规范](https://www.w3.org/TR/SVG11)实现了自己的布局引擎，它不保证生成的 SVG 与浏览器渲染的 HTML 输出 100% 一致。

你可以在[这里](https://github.com/vercel/satori/blob/main/src/handler/presets.ts)找到受支持的 HTML 元素列表及其预设样式。

#### 图片

你可以使用 `<img>` 来嵌入图片。不过，建议设置 `width` 和 `height` 属性：

```jsx
await satori(
  <img src="https://picsum.photos/200/300" width={200} height={300} />,
  options
)
```

使用 `background-image` 时，如果未指定尺寸，图片默认会被拉伸以填满元素。

如果你 想将生成的 SVG 渲染为其他图片格式（如 PNG），最好直接将 base64 编码的图片数据（或 buffer）作为 `props.src` 传入，这样 Satori 就无需额外的 I/O 操作：

```jsx
await satori(
  <img src="data:image/png;base64,..." width={200} height={300} />,
  // 或者 src={arrayBuffer}、src={buffer}
  options
)
```

#### Canvas（WebGL，实验性）

> **注意：** 这是实验性功能，可能在任意版本中更改或移除。它仅通过 `satori/experimental` 提供，因此不会增加 `satori` 导入的体积。

使用 `satori/experimental`，你可以通过 `webgl` 属性用 WebGL2 绘制 `<canvas>` 的内容。Satori 会以与 canvas 尺寸匹配的 WebGL2 上下文调用它，然后将你绘制的内容作为图片嵌入：

```jsx
import satori from 'satori/experimental'

await satori(
  <canvas
    width={1200}
    height={630}
    style={{ width: '100%', height: '100%' }}
    webgl={(gl, { width, height }) => {
      gl.clearColor(0, 0.5, 1, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      // 编译着色器、绘制等。
    }}
  />,
  options
)
```

每个 canvas 都会获得一个新的 WebGL2 上下文，随后会连同绘制到其中的所有内容一起被销毁：

- 在浏览器和 Web Worker 中，Satori 使用 `OffscreenCanvas`。
- 在 Node.js 20.16+ 中，Satori 会从你的项目中加载 `gl` 包，它必须是 [headless-gl](https://github.com/stackgl/headless-gl) 的 WebGL2 构建，例如 ANGLE + SwiftShader 版本（如 `github:encharm/headless-gl`）。它会在 CPU 上运行着色器。如果你打包了服务端代码，请将 `gl` 保持为 external，并在部署中包含其文件。

如果你希望自行提供上下文（例如在多次渲染间复用），请传入返回 WebGL2 上下文的 `createWebGLContext(width, height)` 选项。Satori 不会销毁它返回的上下文。

- `width` 和 `height` 属性设置绘图缓冲区大小（默认 300×150），与浏览器一致。canvas 以其 CSS 尺寸显示，保持该宽高比，除非同时设置了两个 CSS 尺寸。
- 在调用 `webgl` 之前，Satori 会绑定默认帧缓冲、将视口设为整个绘图缓冲区，并将其清除为透明，就像新建的 canvas 一样。之后，它会读取默认帧缓冲。`webgl` 回调可以是异步的。
- 除非上下文以 `premultipliedAlpha: false` 创建，否则绘图缓冲区按预乘 alpha 处理。
- `<canvas>` 的子元素是回退内容，不会被渲染。
- `satori` 导入会忽略 `webgl` 属性，像绘制其他元素一样绘制 `<canvas>`。

如果你使用 React 的 JSX 类型，请为它们添加 `webgl` 属性：

```ts
import type { WebGLCanvasRenderer } from 'satori/experimental'

declare module 'react' {
  interface CanvasHTMLAttributes<T> {
    webgl?: WebGLCanvasRenderer
  }
}
```

### CSS

Satori 使用 [Taffy](https://github.com/DioxusLabs/taffy) 来布局 Flexbox、Grid 和块级布局，并使用自己的内联布局处理文本和内联元素。它**不是**一个完整的 CSS 实现，但支持大多数常见 CSS 特性。标记为“受支持”的属性与浏览器行为一致；否则会列出差异：

<table>
<thead>
<tr>
  <th>属性</th>
  <th>展开属性</th>
  <th>支持</th>
  <th>示例</th>
</tr>
</thead>
<tbody>

<tr>
<td colspan="2"><b>CSS 变量</b></td>
<td>受支持</td>
<td><a href="https://og-playground.vercel.app/?share=rVLRTsIwFP2V5hIzTbY4wBjTIC9oos-a8MJLt95tha4lXQfOZf9uOxwRlTeeentO7zntuW0h1RyBwoyL3UoRUtlG4mPb-pqQIIpsgSVGqZbaBJQEnJlNImsMwsOJAkVeWEeM4_hqAPeC2-IXxkW1laxxaCbxY0B9_SQMplZo5TjnU5dqYJkUuXq1WFaeQmXRDNS6rqzImoV2oPL-p3TC0k1udK34wt_c8aMsy46urutNfCIl08kPaPn9lvs47tGuW6m5L3w4x2RIn4VT3DFzfZLPTeBa5i8opQ7JUhvJZ7eu8x-Jv7lqw1TuUr2E-lmJaBKSUTaNx_H4vNqwQgh668dSAW2hHynQBxcNHGYO9M5vOCZ1DjRjssIQsNRr8d5s_Zey-37ndHy4z2WCHKg1NXYhWJa4E4W333tz6L4A">示例</a></td>
</tr>

<tr>
<td colspan="2"><code>display</code></td>
<td>受支持，但有以下差异：<code>table</code>、<code>ruby</code> 及其内部取值，以及 <code>inline flow-root</code> 这类双值语法不受支持，会抛错。表单控件没有默认样式，<code>select</code> 除外（采用 Chrome 的默认样式）。</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>position</code></td>
<td>定位的内联元素（<code>display: inline</code>）不是其绝对定位后代的包含块，最近的有定位的块级元素才是。粘性定位（sticky）的内联元素不会移动。</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>float</code>, <code>clear</code></td>
<td>段落中间的浮动元素会被放在段落开头，而不是它所在的行。每一行会按其顶部旁的浮动元素缩短，因此比文本高的行可能与起始位置更低的浮动元素重叠。<code>lineClamp</code>、<code>textOverflow: ellipsis</code> 和 <code>textWrap</code> 不会作用于浮动元素之后的文本。</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>zIndex</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>visibility</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>color</code></td>
<td>SVG 渲染器可能不支持的颜色会被转换为 <code>rgb()</code> 和 <code>rgba()</code>，见<a href="#colors">颜色</a>。超出 sRGB 色域的颜色（如 <code>color(display-p3 1 0 0)</code>）会被裁剪到 sRGB。由于不支持 <code>color-scheme</code>，<code>light-dark()</code> 始终使用浅色。像 <code>Canvas</code> 这样的系统颜色不受支持。</td>
<td></td>
</tr>

<tr><td rowspan="5"><code>margin</code></td></tr>
<tr><td><code>marginTop</code></td><td>受支持</td><td></td></tr>
<tr><td><code>marginRight</code></td><td>受支持</td><td></td></tr>
<tr><td><code>marginBottom</code></td><td>受支持</td><td></td></tr>
<tr><td><code>marginLeft</code></td><td>受支持</td><td></td></tr>

<tr><td rowspan="6">定位（Position）</td></tr>
<tr><td><code>top</code></td><td>受支持</td><td></td></tr>
<tr><td><code>right</code></td><td>受支持</td><td></td></tr>
<tr><td><code>bottom</code></td><td>受支持</td><td></td></tr>
<tr><td><code>left</code></td><td>受支持</td><td></td></tr>
<tr><td><code>inset</code></td><td>受支持</td><td></td></tr>

<tr><td rowspan="4">尺寸（Size）</td></tr>
<tr><td><code>width</code></td><td>受支持。还支持 Chrome 尚不支持的 <code>fit-content()</code></td><td></td></tr>
<tr><td><code>height</code></td><td>受支持。还支持 Chrome 尚不支持的 <code>fit-content()</code></td><td></td></tr>
<tr><td><code>aspectRatio</code></td><td>受支持</td><td></td></tr>

<tr><td rowspan="5">最小与最大尺寸（Min & max size）</td></tr>
<tr><td><code>minWidth</code></td><td><code>fit-content</code> 和 <code>stretch</code> 会被忽略。支持带长度的 <code>fit-content()</code>（Chrome 尚不支持）</td><td></td></tr>
<tr><td><code>minHeight</code></td><td><code>min-content</code>、<code>max-content</code>、<code>fit-content</code> 和 <code>stretch</code> 会被忽略</td><td></td></tr>
<tr><td><code>maxWidth</code></td><td><code>fit-content</code> 和 <code>stretch</code> 会被忽略。支持带长度的 <code>fit-content()</code>（Chrome 尚不支持）</td><td></td></tr>
<tr><td><code>maxHeight</code></td><td><code>min-content</code>、<code>max-content</code>、<code>fit-content</code> 和 <code>stretch</code> 会被忽略</td><td></td></tr>

<tr><td rowspan="5"><code>border</code></td></tr>
<tr><td>宽度（<code>borderWidth</code>、<code>borderTopWidth</code> 等）</td><td>受支持</td><td></td></tr>
<tr><td>样式（<code>borderStyle</code>、<code>borderTopStyle</code> 等）</td><td>在圆角上，点沿每条边均匀分布；而在粗点线边框的直线部分，Chrome 会绘制方点</td><td></td></tr>
<tr><td>颜色（<code>borderColor</code>、<code>borderTopColor</code> 等）</td><td>受支持</td><td></td></tr>
<tr><td>简写（<code>border</code>、<code>borderTop</code> 等）</td><td>受支持</td><td></td></tr>

<tr>
<td colspan="2"><code>outline</code>, <code>outlineWidth</code>, <code>outlineStyle</code>, <code>outlineColor</code>, <code>outlineOffset</code></td>
<td>内联元素的轮廓不会绘制，<code>auto</code> 会像 <code>solid</code> 一样绘制，而不是焦点环。点与虚线的间距与边框相同。</td>
<td></td>
</tr>

<tr><td rowspan="6"><code>borderRadius</code></td></tr>
<tr><td><code>borderTopLeftRadius</code></td><td>受支持</td><td></td></tr>
<tr><td><code>borderTopRightRadius</code></td><td>受支持</td><td></td></tr>
<tr><td><code>borderBottomLeftRadius</code></td><td>受支持</td><td></td></tr>
<tr><td><code>borderBottomRightRadius</code></td><td>受支持</td><td></td></tr>
<tr><td>简写</td><td>受支持</td><td></td></tr>

<tr><td rowspan="4"><code>cornerShape</code></td></tr>
<tr><td>取值</td><td>受支持</td><td></td></tr>
<tr><td>角部细分属性（<code>cornerTopLeftShape</code>、<code>cornerTopRightShape</code> 等）</td><td>受支持</td><td></td></tr>
<tr><td>边简写（<code>cornerTopShape</code>、<code>cornerRightShape</code> 等）</td><td>受支持</td><td></td></tr>

<tr><td rowspan="12">Flex 弹性布局</td></tr>
<tr><td><code>flexDirection</code></td><td>受支持</td><td></td></tr>
<tr><td><code>flexWrap</code></td><td>受支持</td><td></td></tr>
<tr><td><code>flexGrow</code></td><td>受支持</td><td></td></tr>
<tr><td><code>flexShrink</code></td><td>受支持</td><td></td></tr>
<tr><td><code>flexBasis</code></td><td>受支持</td><td></td></tr>
<tr><td><code>alignItems</code></td><td>受支持</td><td></td></tr>
<tr><td><code>alignContent</code></td><td>受支持</td><td></td></tr>
<tr><td><code>alignSelf</code></td><td>受支持</td><td></td></tr>
<tr><td><code>justifyContent</code></td><td>受支持</td><td></td></tr>
<tr><td><code>gap</code>、<code>rowGap</code>、<code>columnGap</code></td><td>受支持</td><td></td></tr>
<tr><td><code>order</code></td><td>受支持</td><td></td></tr>

<tr><td rowspan="9">Grid 网格布局</td></tr>
<tr><td><code>gridTemplateColumns</code>、<code>gridTemplateRows</code></td><td>受支持，但 <code>subgrid</code> 会抛错，<code>masonry</code> 不支持</td><td></td></tr>
<tr><td><code>gridTemplateAreas</code></td><td>受支持</td><td></td></tr>
<tr><td><code>gridAutoColumns</code>、<code>gridAutoRows</code></td><td>受支持</td><td></td></tr>
<tr><td><code>gridAutoFlow</code></td><td>受支持</td><td></td></tr>
<tr><td><code>gridRow</code>、<code>gridColumn</code>、<code>gridArea</code> 及其细分属性</td><td>受支持</td><td></td></tr>
<tr><td><code>justifyItems</code>、<code>justifySelf</code></td><td>受支持</td><td></td></tr>
<tr><td><code>placeItems</code>、<code>placeContent</code>、<code>placeSelf</code></td><td>受支持</td><td></td></tr>
<tr><td>简写（<code>grid</code>、<code>gridTemplate</code>）</td><td>受支持</td><td></td></tr>

<tr><td rowspan="6">列表（List）</td></tr>
<tr><td><code>listStyleType</code></td><td>中文、日文、韩文和埃塞俄比亚计数样式、<code>symbols()</code> 以及 <code>@counter-style</code> 规则名称都会按 <code>decimal</code> 绘制。由于不支持 <code>::marker</code>，标记无法设置样式</td><td></td></tr>
<tr><td><code>listStylePosition</code></td><td>受支持</td><td></td></tr>
<tr><td><code>listStyleImage</code></td><td>仅支持 <code>url()</code>，不支持渐变</td><td></td></tr>
<tr><td>简写（<code>listStyle</code>）</td><td>受支持</td><td></td></tr>
<tr><td><code>counterReset</code>、<code>counterIncrement</code>、<code>counterSet</code></td><td>除 <code>list-item</code> 外的计数器不会显示，因为不支持 <code>content</code> 和 <code>counter()</code>。标记的放置位置以及 <code>reversed()</code> 计数器统计的项目数量，由 <code>style</code> 属性和元素的默认样式决定，而不是 <code>tw</code> 类</td><td></td></tr>

<tr><td rowspan="9">字体（Font）</td></tr>
<tr><td><code>fontFamily</code></td><td>仅使用 <code>fonts</code> 选项中传入的字体。在列出的字族之后，其余已加载的字体按传入顺序作为回退，因此像 <code>serif</code> 这样的通用字族不会选择字体</td><td></td></tr>
<tr><td><code>fontSize</code></td><td>受支持</td><td></td></tr>
<tr><td><code>fontWeight</code></td><td>受支持</td><td></td></tr>
<tr><td><code>fontStyle</code></td><td>受支持</td><td></td></tr>
<tr><td><code>fontSynthesis</code>、<code>fontSynthesisWeight</code>、<code>fontSynthesisStyle</code></td><td><code>small-caps</code> 和 <code>position</code> 没有效果</td><td></td></tr>
<tr><td><code>fontFeatureSettings</code></td><td>受支持</td><td></td></tr>
<tr><td><code>fontKerning</code></td><td>受支持</td><td></td></tr>
<tr><td><code>fontVariant</code>、<code>fontVariantCaps</code>、<code>fontVariantNumeric</code>、<code>fontVariantLigatures</code>、<code>fontVariantPosition</code>、<code>fontVariantEastAsian</code>、<code>fontVariantAlternates</code>、<code>fontVariantEmoji</code></td><td>通过字体的 OpenType 特性应用。字体没有小型大写时不会合成；由于不支持 <code>@font-feature-values</code>，<code>fontVariantAlternates</code> 仅支持 <code>historical-forms</code>；<code>fontVariantEmoji</code> 没有效果</td><td></td></tr>

<tr><td rowspan="17">文本（Text）</td></tr>
<tr><td><code>direction</code></td><td>也可通过 <code>dir</code> 属性设置（<code>auto</code> 除外）。在 <code>rtl</code> 下，flex 行、grid 列、块级盒和文本行从右侧开始。包含内联元素的行会对齐，但其内容尚未重排。<code>unicodeBidi</code> 不受支持</td><td></td></tr>
<tr><td><code>tabSize</code></td><td>受支持</td><td></td></tr>
<tr><td><code>textAlign</code></td><td><code>start</code> 和 <code>end</code> 跟随 <code>direction</code>。<code>match-parent</code> 不受支持</td><td></td></tr>
<tr><td><code>textIndent</code></td><td>受支持，但 <code>hanging</code> 和 <code>each-line</code> 关键字除外</td><td></td></tr>
<tr><td><code>verticalAlign</code></td><td><code>middle</code>、<code>top</code>、<code>bottom</code>、<code>text-top</code> 和 <code>text-bottom</code> 仅适用于图片和其他原子内联元素，不适用于内联元素</td><td></td></tr>
<tr><td><code>textTransform</code></td><td>受支持。还支持 <code>full-width</code> 和 <code>full-size-kana</code>（Chrome 尚不支持）</td><td></td></tr>
<tr><td><code>textOverflow</code></td><td><code>ellipsis</code> 仅适用于不含内联元素的文本</td><td></td></tr>
<tr><td><code>textDecoration</code></td><td>装饰按元素绘制：后代上的 <code>textDecoration: none</code> 会移除父级的线，而后代自身的装饰会替换它们而不是叠加。<code>textUnderlinePosition</code> 不受支持</td><td><a href="https://og-playground.vercel.app/?share=pVPLTsMwEPwVaytUkAKkPCRklV4oXwDHXhx7YxtcO3Ic2hLl37GTtEKIQynywTvjndGstG6BO4FAYS70x8oSUoedwce2TTUhCrVUgZLpLM_PptlAbrQI6gcndF0ZtotsaXC7Z1O91B550M7GN-5Ms7b714oJoa2kZJaPTMH4u_SuseLJGeejYlKW5cHN2fCiP5GS25uRkqxK8gS6bmUXqUiTHMYgAbdhidx5NmawzuI0di9SMb-OzceoYiT0Ro_SAzpan5ovg4qzSdVbfCf-noIIFwIK4lH0bgM8KQ0RrFbRqjDNMNyAT8rUFAbJhHP-_1CDl5cFO8-z_lzdX_ySb39DBq5KTjXQFvoVBfqQ5xkMOwz0LgGBRSOBlszUmAGu3Zt-3VXpA4RNj6JP2rPndYECaPANdhkEVsQOhca4jfNGQPcF">示例</a></td></tr>
<tr><td><code>textShadow</code></td><td>受支持</td><td></td></tr>
<tr><td><code>lineHeight</code></td><td>行高会被取整到整数像素</td><td></td></tr>
<tr><td><code>letterSpacing</code></td><td>受支持</td><td></td></tr>
<tr><td><code>wordSpacing</code></td><td>受支持</td><td></td></tr>
<tr><td><code>whiteSpace</code></td><td><code>break-spaces</code> 按 <code>pre-wrap</code> 布局</td><td></td></tr>
<tr><td><code>wordBreak</code></td><td><code>auto-phrase</code> 按 <code>normal</code> 布局</td><td></td></tr>
<tr><td><code>overflowWrap</code></td><td>受支持，也可写作 <code>wordWrap</code></td><td></td></tr>
<tr><td><code>textWrap</code></td><td><code>balance</code> 和 <code>pretty</code> 仅适用于不含内联元素的文本，且 <code>pretty</code> 是近似实现</td><td></td></tr>

<tr><td rowspan="10">背景（Background）</td></tr>
<tr><td><code>background</code></td><td>受支持</td><td></td></tr>
<tr><td><code>backgroundColor</code></td><td>受支持</td><td></td></tr>
<tr><td><code>backgroundImage</code></td><td>受支持，但 <code>image-set()</code> 和 <code>cross-fade()</code> 除外</td><td></td></tr>
<tr><td><code>backgroundPosition</code></td><td>受支持</td><td></td></tr>
<tr><td><code>backgroundSize</code></td><td>受支持</td><td><a href="https://og-playground.vercel.app/?share=ZZXXjqNIFIZfpeWb2RW9Itik3tmRwAQDJgeDNTfkHEwwYdTvvnhGWq003HDOqZ8fDlX11Y9D2Ebx4ePwNcqf35u3t2Fcq_ifHz9e8dtbFudpNn68wRD0_qsy59GY_b8Q-GGZ9u3UREbcxf4u_tK0f_U_4y-_acx8i3dF2Dajnze_jwu1n74EU1_9Efmj_5G_CmDXpH8H_hBjp_fcoVVjhiQ-ban9Ukw7Y-10j3j9ldtnyttvND6LubMHTABVrO4YJypeXGSdBtuwwCRWANMRpy7W49jmUFvuyU0fnmZeduAiZ6ZZaueUXM0V5VDBNs2OtfX6MimW0iTTBD0JeYbFeSOrpLGR5_iMkrHGYSAGEFJl77xRCsjNDC_MmIHV8KDOdsboszJAXchEZifrokEtSyrT5cUkbkifODIuyKC2oblXy8yAqyt-VLcJr8UhYJc2PGoWrW4dppebvMnexThypKZD-IRPx2dFjjnj3eAxqMU1XLTipNKFhrv-1Te3ZWE41aKHtHUogVtC98ZlniyqI9lkcOS5xQnRSlTV0-tKaHckalSGADnQlda0i12YNG7wcO3J-IrGTiWLXtviZ6tc1LDpTrmyhe5uybE1CSYwMHinsikaLkdSepmcxdufvxhlwGcYZFBUF9yqXt9fIT5MC0L3H99JUi4UOqz4PPHkFsq72zM8WjYnYGqRWukUlGh4gcFkBi7zyiOuA0c-D4-VW-zWoSnBLSFHV2qkeLMWcwGd7jWpWVCi5AgElPbN7TB1vJpQbagUW4USzTgmUwZs5ckWiKtbeoovGVYKVZYplg37_NjrsGiWVdUBSYO2HADFotULPEJ1kl-3_QMDRpkEjjNQJkq5rpYMXk6gMN14z9Nh9lIhURHsoqlSm5QUTb2sFTs1ag4JjyqDx8eRoJY24GdbW3E7mrfC2jYpulOIfsX9q8znWkYJIU1Lpl3RHbd1jvHq2hVJ27w8Hu0DQtHereC9qSlsH2pBzdY8HbMclOVBaxkCNQPbCS280YnTjDj1vRVdXk2GTcHUtcLIC2kuZmc-F0CjT5O0bxLguUZX0-46gocAOemyO9ud16EQRYoEzoUHKbUT2c6Z6iVo8ikGz_c28GlfMMZFXId-3ndkk55Y6pEpLu00ERw5DiE5ibPw6Jg0pxiXMCDPY5Xv0ooyy07SOY2ItUJA0GcAc95NKKS17ERr91XBFBjo7kTiSi-nM-MjY9_WyXH_6BRO6OxOPK9k9bA925tNd9HmcmRzKI6YXmAFWWNmoOixTTtukLU1GRFeZIuaqTM24QNH063N0Ubq86kAJkdSfl7B89Dt0_KkVXVtMRYgb4Wsogggys-O-89XYZGtuDtasBrKY6ZmsIg42314VQNix3wBqQC70a0ODgxY3BbqKvgnxsscyioJTTAUoJHSrXUiwWwtLqtAakcVCILGBrn4C1p0-WKUzlCXhIAKTFUJTXzV9zXLWaU56fX5_OfvsDy3VdvvsJyzfIy_vEY_P783376CO8u_fW8O74e2G_O2GQ4fPw4_wX34IHZwH35h_fBxeiVRHEzp4SPxqyF-P8R1W-TW2r3OhHH-me0-yc5rtg7i6PAx9lP8-X4Y_WBXZHFVtXPbV9Hh818">示例</a></td></tr>
<tr><td><code>backgroundClip</code></td><td>受支持，也可写作 <code>WebkitBackgroundClip</code></td><td></td></tr>
<tr><td><code>backgroundRepeat</code></td><td>受支持</td><td></td></tr>
<tr><td><code>backgroundOrigin</code></td><td>受支持</td><td></td></tr>
<tr><td><code>backgroundBlendMode</code></td><td>受支持</td><td></td></tr>

<tr><td rowspan="9"><code>transform</code></td></tr>
<tr><td>平移（<code>translate</code>、<code>translateX</code>、<code>translateY</code>、<code>translateZ</code>、<code>translate3d</code>）</td><td>受支持</td><td></td></tr>
<tr><td>旋转（<code>rotate</code>、<code>rotateX</code>、<code>rotateY</code>、<code>rotateZ</code>、<code>rotate3d</code>）</td><td>受支持</td><td></td></tr>
<tr><td>缩放（<code>scale</code>、<code>scaleX</code>、<code>scaleY</code>、<code>scaleZ</code>、<code>scale3d</code>）</td><td>受支持</td><td></td></tr>
<tr><td>斜切（<code>skew</code>、<code>skewX</code>、<code>skewY</code>）</td><td>受支持</td><td></td></tr>
<tr><td>矩阵（<code>matrix</code>、<code>matrix3d</code>）</td><td>受支持</td><td></td></tr>
<tr><td>透视（<code>perspective</code>）</td><td>近似实现，见下方说明</td><td></td></tr>
<tr><td>内联 <code>&lt;svg&gt;</code> 的 <code>transform</code> 属性</td><td>受支持</td><td></td></tr>
<tr><td>独立属性（<code>translate</code>、<code>rotate</code>、<code>scale</code>）</td><td>受支持</td><td></td></tr>

<tr>
<td colspan="2"><code>transformOrigin</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>transformStyle</code></td>
<td>受支持，见下方说明</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>backfaceVisibility</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>perspective</code></td>
<td>近似实现，见下方说明</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>perspectiveOrigin</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>objectFit</code></td>
<td>受支持</td>
<td><a href="https://og-playground.vercel.app/?share=7VVNj5swEP0ro6mqJFJaslJVVVbYQ6X2F_TIBewBvHVsZMwmEeK_75BAAvsl7WUPq-WC5j0P896zNLQonSIUuFxBfAttYgHyxsqgnYXf7rBsQZbaKE8WutWZB_AUGm9hq_Q91OFoKG4HBmCvVSgF3Gw26xEqSRdlmGNK15VJjwIWuaHD4oJnqfxfeNdYxdSXPM8nlPOKPMM31QFqZ7RiIWpxprvudjzXjoq7M7KNWOeJZaB_DfKXA83s2PrYzMs6L0Z_TEzNrI5gN8i46NtyrpeCS70rrhVr8DJOsAyhqkUU8XBJpTPqu3TRz83mwPOiyhYJTntOWuKW-WHYVE3ccs8Mf2pzYmjB2r9OjU59PUu67I5k-Kt7PtfGDFcyt98_0TWDaBrCh05Eunvyn5HMI7Eh1fZdQ-FMXonkhUTeK5Bapoa-Kbd_aybX3bZKbAeQWFyjq_r1XaNo8aQOxS9eUnhWg6LfWKgoawoUeWpqWiPt3J3-d6z6P0HYnyr-Ts7X9GeXkUIRfEPdGkOa8YmSjHF7543C7gE">示例</a></td>
</tr>

<tr>
<td colspan="2"><code>objectPosition</code></td>
<td>受支持</td>
<td><a href="https://og-playground.vercel.app/?share=7VTBitswEP2VQaUkgbTOQilFxHsotOceevTFlsa2torGyHKTYPzvHSV24rS7Xfayp_XFzHsj6b0nMb1QpFFIsVxBeg995gDKzqlgyMFXOix7ULWx2qODYXXmATyGzjvYavMb2nC0mPYjA7A3OtQS7jab9QTVaKo63GLatI3NjxIWpcXD4oIXufpVeeqcZupdWZYzirxGz_Bdc4CWrNEsRC_O9DDcT339pHg4I9uEdZ5YBuJvlL8caWanpX-beVrnxeinmakbqxM4jDIu-rac66Xg0uyqa8UavEozUYfQtDJJ-HCFNVn9UVHyebM58HlJ46pMzNectKQ98-NhczVpz2tu8H9tzgwtWPv7udG5r0dJKh5Qhe8m8opcyI17vOUHtSa-rNiHLqAfL-82qPgl17SSeVxv2XFfQSHQ7lWz4-j-k9wTwb1Wbq3KLX7QtH8-ukAN-LjtC9O7zpBV5gaAzIm1oCbu2grZi5MPIb_wMBBn3ULGySA0Fl0lZJnbFtcCd_Rgfh6bOHHD_lTxPiXf-7ddgVrI4Dsc1iLkBXfUaC3tyVsthj8">示例</a></td>
</tr>

<tr>
<td colspan="2"><code>opacity</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>mixBlendMode</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>isolation</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>boxSizing</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>boxShadow</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>overflow</code>, <code>overflowX</code>, <code>overflowY</code></td>
<td>不绘制滚动条且不占空间（类似覆盖式滚动条），因此 <code>scroll</code> 和 <code>auto</code> 看起来与 <code>hidden</code> 相同。</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>overflowClipMargin</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>filter</code></td>
<td>受支持，<code>url()</code> 仅用于文档中的 SVG 滤镜</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>backdropFilter</code></td>
<td>受支持，但 <code>url()</code> 除外</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>clipPath</code></td>
<td>受支持，但 <code>url()</code> 和 <code>content-box</code> 之类的几何盒除外</td>
<td><a href="https://og-playground.vercel.app/?share=XVJNb9wgEP0rI6poW8lJnX6pstpe0h7aQ1UlrXLJBZvBZosZBDgbZ7X_PQMbZze5wPCGmXmPx1Z0pFA04osytzcOIKbZ4tftNscAA5p-SA2szuv6ZFXtwY1RaXiBKRO9lTOj2uLdgub4uwnYJUOOcx3ZaXRLVlrTu58Jx5hT6BKGJbWeYjJ6viAGXZ7_PN3K7n8faHLqgiwFzr_SWj9N5aorc48NvH93BF0_avlU1wXd7W7ctxws0l-KP8j_8FhypP4Y8lIp4_oGzg_YgSKzY6FDau2EC0WAzhr_R5Z39GTnntzrj_UJ1BU34Z3jKi_lVEGd4zerfXEmDlCoA_yLqKCdIdKIQBrSgLChYNUqgpWhx5igo9FLZzBW8Bvv0tk6AjrZWoww0wSJoAsoE4KerD2NianDNbYgvbemk9m8mGdwLbqstEyxXMHNL1F2CTTXTyFPkE6BYbP6wIV81dMGAzeGS_b0tJWZ7y95K6-6YHzi4WTzNU2hdNUylrbtZKyKZ8Wft2wQy112UQnyhZRotqL4IZrP7IfY-yWabI5Q2E69aLS0ESuBI63N39nnv5425cR98r_4MbaoRJPChLtKJNnyjQGtpfKMYvcA">示例</a></td>
</tr>

<tr>
<td colspan="2"><code>lineClamp</code></td>
<td>仅适用于不含内联元素的文本。<code>WebkitLineClamp</code> 也是如此，它需配合 <code>display: -webkit-box</code> 和 <code>WebkitBoxOrient: vertical</code> 使用</td>
<td><a href="https://og-playground.vercel.app/?share=5VPBbtQwEP2VkRFakNKSshxQBBwoXDhwaEFc9uLYk6xbx2PZk-6G1Up8DR_GlzDOkgr13FtPGb_xvPf8ojkoQxZVo95Zd7cJAJknj-8Ph1IDbNH1W25gdVHXz1fVCdw5y9sHmHU5ej0J2nncL2ipP7mEhh0F6Rny4xCWbtTWutA3cFH_Q1ptbvtEY7CX5CnJxLOu6-7ZKPC1-4kNrF_P0PG4CR9KsZh_aP9_X60nc7tQAXgX8NLrIQrbPTjo1LvwkZhpkJF1HferU69IAcxiAN8zWmgnyDQgUAe8RdhR8naVwQsFZgZDQ9TBYa7gK-75_CYDBt16zDDRCExgEmpG6EbvzzLLy-EHtqBj9M7oElguGjKLocQ0q3iZEPIr1Iahk_kxFQUdLLjA2CcZlKuRdpiEGK7GzGetLn6_6Dt9bZKLLOIkz-8l0DSzdjrPtO3ovM3nc6KvJNJHyHa1ho368-s3vDBihQb5fVayEa-BX27UE093-apKUZxNqeag5v1Szdu6rtRpAVXzphwstmOvmk77jJXCgW7ctymW7eXdfBKesiSfhxatajiNeKwU61ZubNF7mmNUx78">示例</a></td>
</tr>

<tr><td rowspan="9">遮罩（Mask）</td></tr>
<tr><td><code>maskImage</code></td><td>受支持，也可写作 <code>WebkitMaskImage</code></td><td><a href="https://og-playground.vercel.app/?share=pZJfb9MwFMW_imVp2ZDS5s_I1kULSMAkhgRoYlJf-uLYN8ltHTvYDm2o-t2xuxXBXvcQXed3rONj37unXAugJb0V-GulCLFuklDt92FNSAfYdq4k51manp3HT3CLwnUvmEA7SDZ52kjYnWhYf0ID3KFWXuNajr06qUxiq-4d9DZIoByYk7QercNm-qg9VOH8_-XG8x_4G0pymf-Dls9pr9L0mdaMb1qjRyW8x2jkRefcYMskwZ61YOejCrFtN-e6T4ZOOz3LinyRL65v3ubZdTZrari8KkQmbhh_jzuJdWXqWTbP51n0s1oUUdNX66GNuNFD5TP6MkXbKsvTNOK2sqatI9yhqGD60vHPHxq2fMDv67v022NbNA9vTjfqmd3ch0w-p2ECmZy1oXrLC46GSyDMkSI9C19MajlCTJxhPj8zftNfoyXUG3RfX21HkuTYBf-whhhowGMOBBXpXC_DWYfDSr1bqdvET46vNKZ6CH22tNzT44zQMrxDTJ-miJahL1RAPba0bJi0EFPo9RofpyGMoNse_7xRaOZdX4OgpTMjHGLqWO13dCCl3mojBT38AQ">示例</a></td></tr>
<tr><td><code>maskPosition</code></td><td>受支持</td><td><a href="https://og-playground.vercel.app/?share=pVJda9swFP0rQlC3Ayf-6NKmpt5gW2Ed7KOskJe8yNK1fRNZ8iR5iRfy3yelCayFPfXBvtK5h3uP7j07yrUAWtBbgb-XihDrRgnlbhfOhLSATesKcp6l6dl5_ARuULj2BSbQ9pKNHq0lbE9oOH9CA9yhVj7HtRw6dcoyiY26d9DZkALlwJxSq8E6rMeP2oMq9H-erj3-E_9AQS7zf6DFUe1Vmh7RivF1Y_SghK8xGHnROtfbIkmwYw3Y6aCCbNtOue6SvtVOT7JZPs_n1zdv8-w6m9QVXF7NRCZuGH-PW4lVaapJNs2nWfSrnM-iuitXfRNxo_vSa_RhjDZllqdpxG1pTVNFuEVRwvil5Z8_1GzxgN9Xd-m3x2ZWP7w5vahjdn0fNHmdhglkctKE6EtecDRcAmGOzNKz8MWkkgPExBnm9TPjSc8K_dAWjxP3O-q35PA_MRZQrdF9fX1DkiSHRfnZG2KgBo9zIKhI6zr5stl_RAXafr9U75bqNvEe9JHGVPeBammxowe30SJMNKZPfqRF2DAVUA0NLWomLcQUOr3Cx7EPZnabw80XCra46yoQtHBmgH1MHas8owUp9UYbKej-Lw">示例</a></td></tr>
<tr><td><code>maskSize</code></td><td>受支持</td><td><a href="https://og-playground.vercel.app/?share=pVLfb9MwEP5XLEvLhpQ2P0a3LlpAAiYxJEATk_rSF8e-JNc6drAd2lD1f8duV8H6yoN19ved7j7ffTvKtQBa0HuBv5aKEOtGCeVuF-6EtIBN6wpymaXpxWV8BDcoXHuGCbS9ZKNHawnbExrun9AAd6iV57iWQ6dOLJPYqEcHnQ0UKAfmRK0G67AeP2oPqtD_NV17_Af-hoJc5_9Aixe1N2n6glaMrxujByV8jcHIq9a53hZJgh1rwE4HFWTbdsp1l_StdnqSzfJ5Pr-9e5tnt9mkruD6ZiYyccf4e9xKrEpTTbJpPs2in-V8FtVdueqbiBvdl16jD2O0KbM8TSNuS2uaKsItihLGLy3__KFmiyf8vnpIvz03s_rpzelHHbPrx6DJ6zRMIJOTJkRf8oqj4RIIc2SWXoQTk0oOEBNnmNfPjE96Veg4Gr-ffkvyvztaQLVG9_X_O5EkOWzID90QAzV4nANBRVrXyfNm52oCv98v1buluk-863ykMdV98IilxY4e_EWLMMOYHh1Ii7BTKqAaGlrUTFqIKXR6hc9jH-zrNoeXLxSM8NBVIGjhzAD7mDpW-YwWpNQbbaSg-z8">示例</a></td></tr>
<tr><td><code>maskRepeat</code></td><td>受支持</td><td><a href="https://og-playground.vercel.app/?share=nVbpjqNIEn6VkqXVzMg1AhtjQ-3MStwGA-Ywl9U_hssJ5jSHAbf63TdxdfXUzh4_FhllHF8cGZkm4usirKJ48bb4LUrvX8qXl7ab8vj3r19n-uUliVOQdG8vP61Q9G8_vb4LhzTqkr_IorStc3-C0ksejx_SmWbTJg67tCqhLqzyvig_tH6eglLs4qKdVXHZxc2H6tq3XXqZmAoKyzn-v6ovUG6mj_jtBVt_Ejnfs92i6Hdp4IcZaKq-jKCPvsl_jvzOf0sLH8RIXYK_B34bbzevqU0fjQE9CKCi4KOaVsJZAFK0PvMaQ3lwYbPiSNqzgHJV00BFqmk34XaGiEbucHlxslDqMNtRAJpyJkUpM0NTFAcXzqco6ztPUSbggs-8BTgY_AMvwl9UU9Qz_lPvPP0-WaiEz6zinkKoPwLIs9_lkGcATGEO-o6jTUANn3iKeJJ2F-6CJ58PJp8_ICFzA7QeFZqSbqHwBOW1zSeow62UY6HeAxNPzgKZnk18E7jfU2LHzbFMulBY5ZHAgVhYtUGpbGMWTT3HuHuFtZ35wLFRzyRScQ-2EDNEQkuKeaJaDM0GmJSLrNcrzGYQr5uDyFBA20vZ-VqbBuf98BkWRqGZUhXtjeGYEvcIizC5DB9yQU7niRiPpwyXH9QkP8RJdqF9unrEDo56Luig_fXD9yf_3NlVr2GRw3zye5DS01nwtp4j3SNXJ8VU_IH_eD9ygfjifEVTf2-gIVvd5TUO8-CzYC3l8rNWJOo750J-cHBfRKqB6rMf4t2-1mDsPCiN5Bn_uhk15t3umJGT79h9JPCQJ_tP9oSM_YfcP-rGwFrAPViZIUAbiH2v97P-p81BsHcJDc-ZWvGSwfHWkRZUm-8UDuWsMsJM7ITXvl8YYxpVaWIcDFuQMp-lDYZXUyUzNVLX4KYTMBgGNxwFaEUoF84QWe6mXMYz13GVeU91ISF0sPF8oDNpbYtxHVWOmSxRzOXLyHCzEenHcHk5as7liJUdRl2SjhWUE3PZ2gdM43nDPrEUGwnJxHISvL6WuHksd8qjuK66bTDEQyKKHu5qIGNFxvAo5byyizvKZ1y7x28hf-CjZXAw2EGzWn_bP04b2lbtMx3Y0jpXaDNktVtXbPH7o8A3k8q5jhVNxsBWhe0F8jqqYqJnr17XAO9o1UZrAcDRo3tY7Zc5wGhikM4Wilz3YTH1akMOy1XMMGOVEZokexWWlo7HMrJ4mBzVqM7u8aSyN7SWb870cAKdUCqJ6c2z3xr6gV61QqrD22-O_pRosq3iHQHGzFRQ5Yisjo61Tseq0VByWxKmdVrHa9fRk122bBpiUHnDCTG_OR28OudwcW0E4qGozUaOdnHZRLesiUbXkbg1bku7lGdSrNTYBlHqgxtVdr9RjvZyd8xXd4BUYBvou7VvXLoxGkldoSrXdvmzRHnurQiLi9WfDPsgi_dJE5cB4pIZG6gaVm1qkrxQVSUqZU3d0bDMtxfdU3kSiVwJKVrPXy8HaWAJzNBDjq4entTprFOeWL32HNwX1u2dXVfSQJQeeyMecFNHn6ezUUmaO9md4uaKL3twybpTNuQ1QYGym8gitAjRu7DoFaQkWHI7miNzZ2UUsuEE2LlmjNrpp5XTh3mM-eXt_mi2O1kor9tBsfwbxgILhzkJ68PRPh25nlhRkxTTuWQq6dWVpp3BVPWq6ree34P7ivDPAljuwsQbB8fxjnTSn-lsx7sPMdwQe48zB3lI0rI02Vgz2kBmsColkI3M3QuwOSUEzZuCd99fNIykkP0YINFwL6LNUiQmKiAPoo5PqkVFGc1fEaQtxrW6psdO4C5IhRxC1916J3mrxeDerWKcRC_0etLjCiR7IexI2eG0w57VB4S0zd53hq0xZI7sNuqZ2ka4KhmHvBQke2sbO_gn013TtlADlAmPyZEcSqsdVrqFl8IbmAgqnY9pFukjifCFN1mcGPOEFPsIAi-V0rgqfdMZSlIkpEGa4ua3J44SQ4thMqQRr8ujjuxUKgCIq3Iaheg6fbOvF2qN895725IMC-eaTAIA_P77Lx_NvfDbTJw79NvLH3laxn7zK2j8KIUTwM9d9dLMPf71Jcj7-PWla_yyrf0G6n7545P9-3AwTyj1-LJaz8tn90Zcx_48VjRP4tcfSicOsrRTPmXwl6GhvYPlWOQfg4O2V9fnicZ8x0B92OyOLDWIKV2dnbz097B5XMGgMCKICnsK1_MHGk0VczNCzBp-2DG9IDeaKQ4iSwHlJEIsNSrXp49N4Ix9-PjUXGCjiyYcUyb8HhbhfcYpDPmIijDVruPguUYlCjBmho4KMzxUk6Yhpn2-zDDILNeqJ0g_LKDDWDI7v0_dKLMZpJWVyHM45NeqOazgikMfhgJt1KvVzuts66QiOBd5G8D9RuukjgQrFRliCZvOnMvyx0H8ezH_n-P808v_ONQ_Qf_laL99-1L-40v5GwLHXLguXhdVPQ-l7eLt6-I50C7eZpevi_eRd_E2D5GLKA56sHi7-Hkbvy7iorqmp6me5-VueHLQ0Tx5ckUQR4u3runjb6-Lzg8gIonzvBqqJo8W3_4J">示例</a></td></tr>
<tr><td><code>maskOrigin</code></td><td>受支持</td><td></td></tr>
<tr><td><code>maskClip</code></td><td>受支持</td><td></td></tr>
<tr><td><code>maskComposite</code></td><td>受支持</td><td></td></tr>
<tr><td><code>mask</code></td><td>受支持。<code>maskMode</code> 不受支持</td><td></td></tr>

<tr>
<td rowspan="2"><code>WebkitTextStroke</code></td>
<td><code>WebkitTextStrokeWidth</code></td>
<td>受支持</td>
<td></td>
</tr>
<tr>
<td><code>WebkitTextStrokeColor</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>WebkitTextFillColor</code></td>
<td>受支持</td>
<td></td>
</tr>

<tr>
<td colspan="2"><code>paintOrder</code></td>
<td>受支持</td>
<td></td>
</tr>

</tbody>
</table>

注意：

1. 在 3D 变换中，`preserve-3d` 上下文里的元素按中心深度从后到前绘制，相交的元素不会在交叉处被裁剪。透视是近似的：每个元素围绕其中心按最接近的仿射变换绘制，这对于面向观察者的元素（如 `translateZ()`）是精确的。`satori/experimental` 会[精确绘制透视](#perspective-experimental)。
2. 数学函数中的百分比（如 `calc()`、`min()`、`max()`、`clamp()`、`round()`、`mod()`、`rem()`、`abs()` 和 `sign()`）仅在尺寸、外边距、内边距、inset、gap、`flexBasis` 和位移中有效。在其他地方，包含它们的值会被忽略。
3. 未列出的属性会被忽略，例如 `columns`、`writingMode` 和 `fontStretch`。
4. 内联样式中的无效值会抛错，导致整个渲染失败，除非通过 [`onStyleError`](#invalid-styles) 忽略。样式表会丢弃它们，见[样式表](#stylesheets)。
5. 在非继承属性上使用 `inherit`（如 `border: inherit`）会设置为其初始值，而不是父级的值。
6. `anchor()` 和 `anchor-size()` 会使用其回退值，就像浏览器中没有锚点时一样，因为不支持锚点定位。

<a id="stylesheets"></a>
#### 样式表

`<style>` 元素的 CSS 会应用于整棵树，包括组件的元素。匹配规则的声明会与内联样式按层叠顺序合并，因此上表同样适用于它们。支持选择器、优先级、`!important`、嵌套、`@layer`、`@media`、`@supports`、`@container`、`@property` 以及 `media` 属性，但有以下差异：

- `@media` 匹配图片的 `width` 和 `height`，处于浅色模式的静态屏幕，例如 `prefers-color-scheme: light` 和 `hover: none`。
- `@container` 支持尺寸查询，但 `style()` 和 `scroll-state()` 查询不会匹配。支持 `cqw` 等容器单位，但在自定义属性的值中，它们是视口单位。
- `@property` 设置自定义属性的初始值以及是否继承，但不会按其 `syntax` 检查或计算值。
- 无效和不支持的声明会像浏览器一样被丢弃，并传给 `onStyleError`。带 `var()` 的值只在实际计算时检查，无效值会像内联样式那样抛错。
- `@supports` 以同样的方式检查声明，但 Satori 忽略的属性会被视为受支持。支持 `selector()`，但不支持 `font-tech()` 和 `font-format()`。
- 支持 `::before` 和 `::after`，其 `content` 可由字符串、`attr()`、`counter()`、`counters()`、引号和 `url()` 组成。引号始终是 “ 和 ”，因为不支持 `quotes`。其他伪元素（如 `::marker` 和 `::first-line`）不受支持，因此包含它们的规则不会生效。
- `:hover` 等交互伪类永远不会匹配；除 `:is()`、`:where()`、`:not()`、`:has()`、`:nth-*()` 和 `:lang()` 之外的功能性伪类会使其规则无效。
- 其他 at-rule 会被忽略，例如 `@font-face`、`@keyframes`、`@scope` 和 `@import`。

<a id="perspective-experimental"></a>
#### 透视（实验性）

> **注意：** 这是实验性功能，可能在任意版本中更改或移除。它仅通过 `satori/experimental` 提供，因此不会增加 `satori` 导入的体积。

使用 `satori/experimental`，来自 `perspective` 属性或 `perspective()` 函数的透视会被精确绘制：

```jsx
import satori from 'satori/experimental'

await satori(
  <div style={{ display: 'flex', perspective: 600 }}>
    <div style={{ display: 'flex', transform: 'rotateY(35deg)' }}>Hello</div>
  </div>,
  options
)
```

SVG 没有透视变换，因此每个应用透视的元素会被拆分为三角形，每个三角形用一个仿射变换绘制，误差在 0.5px 以内。这会使 SVG 更大、渲染更慢：根据角度不同，一个元素最多会被绘制数百次。

### 语言与排版

**OpenType 特性**：Satori 通过 HarfBuzz 文本整形支持高级排版特性。使用 `font-feature-settings` CSS 属性可启用以下 OpenType 特性：
- 连字（`liga`、`dlig`、`hlig`）
- 小型大写字母（`smcp`、`c2sc`）
- 风格集（`ss01`-`ss20`）
- 上下文替代字形（`calt`）
- 花饰体（`swsh`、`cswh`）
- 以及更多 OpenType 特性

示例：
```jsx
<div style={{ fontFeatureSettings: '"smcp" 1, "liga" 0' }}>
  This Text Uses Small Caps
</div>
```

HarfBuzz 还能改善阿拉伯语等复杂文字的字形整形。文字使用简化的 Unicode 双向算法排序，因此从左到右（LTR）元素中的从右到左（RTL）文本，以及 RTL 元素中的 LTR 文本和数字，会遵循浏览器的顺序；`direction: rtl` 的行会从右侧开始布局。尚不支持通过 `unicodeBidi` 显式嵌入、括号配对，以及重排包含内联元素的文本。

#### 字体

Satori 支持四种字体格式：TTF、OTF、WOFF 和 WOFF2。可变字体按其默认实例（例如常规字重）渲染。只要有任何文本被渲染，就必须指定字体，并将字体数据作为 ArrayBuffer（Web）或 Buffer（Node.js）传入：

```js
await satori(
  <div style={{ fontFamily: 'Inter' }}>Hello</div>,
  {
    width: 600,
    height: 400,
    fonts: [
      {
        name: 'Inter',
        data: inter,
        weight: 400,
        style: 'normal',
      },
      {
        name: 'Inter',
        data: interBold,
        weight: 700,
        style: 'normal',
      },
    ],
  }
)
```

可以向 Satori 传入多个字体，并在 `fontFamily` 中使用它们。

> [!TIP]
> 如果字体不发生变化，建议定义全局字体，而不是每次新建对象传入 satori，以获得更好的性能。[点击此处了解详情](https://github.com/vercel/satori/issues/590)

#### Emoji

要为特定的字素（grapheme）渲染自定义图片，可以使用 `graphemeImages` 选项将字素映射到图片源：

```jsx
await satori(
  <div>Next.js is 🤯!</div>,
  {
    ...,
    graphemeImages: {
      '🤯': 'https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/1f92f.svg',
    },
  }
)
```

图片会被调整为当前字号（宽和高相等）的正方形。

#### 语言区域

Satori 支持以不同的语言区域渲染文本。你可以通过 `lang` 属性指定受支持的语言区域：

```jsx
await satori(
  <div lang="ja-JP">骨</div>
)
```

相同的字符在不同的语言区域中可能渲染出不同的效果，必要时你可以指定语言区域，强制其使用特定的字体和区域进行渲染。查看[此示例](https://og-playground.vercel.app/?share=nVLdSsMwFH6VcEC86VgdXoyweTMVpyiCA296kzWnbWaalCZ160rfwAcRH8Bn0rcwWVdQEYTdnJzz_ZyEnNNArDkChQkXz5EixNha4rRpfE4IF6aQrKbkOJG4OQ461OfnosTYCq0cF2tZ5apnMxRpZh18EoZHPbgW3Ga_sIJxLlS6Q4sNGbnQU0yKVM0t5sa3R2Wx7KlVZaxI6pl2oPLX_KQTh1-yXEj_6LlnAhLBLXOJYJLMY61MBN_VD2KLlIzGe2jJ4qe01JXiMy116bqsM2Gxc7Stj2edcmIKpohkKp1GsGKD6_sI9hQhn2-vHy_ve-HQK_9ybbPB7O4Q1-LxENfVzX-uydDtgTshAF348RqgDeymB3QchgF04wV66guOyyoFmjBpMADM9Uos6sLvk13vKtfH__FFvkQO1JYVtu0X)了解更多。

受支持的语言区域以 `Locale` 枚举类型导出。

#### 动态加载 Emoji 与字体

Satori 支持动态加载 emoji 图片（字素图片）和字体。当某个文本片段被渲染但缺少图片或字体时，会调用 `loadAdditionalAsset` 函数：

```jsx
await satori(
  <div>👋 你好</div>,
  {
    // `code` 为检测到的语言代码，若为 Emoji 则为 `emoji`，无法判断时为 `unknown`。
    // `segment` 为要渲染的内容。
    loadAdditionalAsset: async (code: string, segment: string) => {
      if (code === 'emoji') {
        // 如果 segment 是 emoji
        return `data:image/svg+xml;base64,...`
      }

      // 如果 segment 是普通文本
      return loadFontFromSystem(code)
    }
  }
)
```

### 运行时支持

Satori 可直接在浏览器、Node.js（>= 16）和 Web Worker 中使用。它会将底层的 WASM 依赖以 base64 编码字符串的形式打包，并在运行时加载。

如果存在动态加载 WASM 的限制（例如 Cloudflare Workers），可以使用下文提到的独立构建（Standalone Build）。

#### Satori 的独立构建

Satori 的独立构建默认不包含其布局引擎的 WASM 二进制文件，你需要在使用 Satori 之前手动加载它。

首先，你需要从 [Satori 构建](https://unpkg.com/satori/)下载 `layout.wasm` 二进制文件并自行提供。下面以使用 `fetch` 直接从 CDN 加载为例：

```jsx
import satori, { init } from 'satori/standalone'

const res = await fetch('https://unpkg.com/satori/layout.wasm')
const layoutWasm = await res.arrayBuffer()

await init(layoutWasm)

// 现在你可以像往常一样使用 satori
const svg = await satori(...)
```

当然，你也可以通过 Node.js 中的 `fs.readFile` 或其他方式从本地磁盘加载 `layout.wasm` 文件。

### 字体嵌入

默认情况下，Satori 将文本渲染为 SVG 中的 `<path>`，而不是 `<text>`。这意味着它会将字体的路径数据作为内联信息嵌入，因此后续流程（例如在其他平台上渲染 SVG）不再需要处理字体文件。

你可以通过将 `embedFont` 设置为 `false` 来关闭此行为，此时 Satori 会使用 `<text>`：

```jsx
const svg = await satori(
  <div style={{ color: 'black' }}>hello, world</div>,
  {
    ...,
    embedFont: false,
  },
)
```

### 像素网格取整

与浏览器一样，Satori 以 1/64 px 布局元素，并在设备像素上绘制盒子的边缘和文本基线以保持锐利，同时文本保持其水平位置。将 `pointScaleFactor` 设置为图片的设备像素比：设备像素是 `1 / pointScaleFactor` px 的倍数。默认值为 `1`；对于在高 DPI 显示器上以两倍尺寸显示的图片，使用 `2`；使用 `0` 则既不取整布局也不对齐绘制内容。

```jsx
const svg = await satori(
  <div style={{ color: 'black' }}>hello, world</div>,
  {
    ...,
    pointScaleFactor: 2,
  },
)
```

<a id="invalid-styles"></a>
### 无效样式

默认情况下，内联样式中的无效或不支持的声明会抛错，导致整个渲染失败。使用 `onStyleError` 时，该声明会被忽略，其错误会传给回调。[样式表](#stylesheets)的声明始终像浏览器一样被丢弃，并同样传给回调：

```jsx
const svg = await satori(
  <div style={{ display: 'table', color: 'black' }}>hello, world</div>,
  {
    ...,
    onStyleError: (error) => console.warn(error.message),
  },
)
```

<a id="colors"></a>
### 颜色

Satori 会将 SVG 渲染器可能不支持的颜色转换为 `rgb()` 和 `rgba()`。例如 Sharp 会把其中大多数绘制为黑色。这些颜色包括：

- `lab()`、`lch()`、`oklab()`、`oklch()` 和 `color()`；
- `color-mix()`、`light-dark()` 以及相对颜色，如 `rgb(from red r g b / 50%)`；
- `hwb()`、`rebeccapurple`，以及不带逗号的 `rgb()` 和 `hsl()`，例如 `rgb(255 0 0 / 50%)`。

如需保持原样（供支持这些颜色的 SVG 渲染器使用），请将 `convertColors` 设为 `false`：

```jsx
const svg = await satori(
  <div style={{ color: 'oklch(0.7 0.2 30)' }}>hello, world</div>,
  {
    ...,
    convertColors: false,
  },
)
```

渐变中的颜色无论哪种情况都会被转换。SVG 在 sRGB 中插值渐变，因此 Satori 会为在其他颜色空间中插值的渐变添加色标：包括 `linear-gradient(in oklch, red, blue)` 这类带颜色空间的渐变，以及默认使用 Oklab 的渐变（因为其颜色来自 `lab()`、`lch()`、`oklab()`、`oklch()`、`color()`、`color-mix()` 或相对颜色）。

### 调试

要绘制用于调试的包围盒，可以将 `debug: true` 作为选项传入：

```jsx
const svg = await satori(
  <div style={{ color: 'black' }}>hello, world</div>,
  {
    ...,
    debug: true,
  },
)
```

<br/>

## 贡献

你可以使用 [Vercel OG Image Playground](https://og-playground.vercel.app/) 来测试和报告 Satori 的 Bug。在提交 Pull Request 之前，请遵循我们的[贡献指南](https://github.com/vercel/satori/blob/main/CONTRIBUTING.md)。

<br/>

## 作者

- Shu Ding（[@shuding](https://twitter.com/shuding)）

---

<a aria-label="Vercel logo" href="https://vercel.com">
  <img src="https://badgen.net/badge/icon/Made%20by%20Vercel?icon=zeit&label&color=black&labelColor=black">
</a>
