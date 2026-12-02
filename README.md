# ZEEKR 7X Home Assistant 3D 卡片

一个用于 Home Assistant 的极氪 7X 交互式 3D 车控卡片。当前整理版本为 **v2.95.0**，附带官网 Laya 运行资源，卡片运行时不依赖极氪 CDN。

![ZEEKR 7X 3D view](docs/images/zeekr-7x-3d-view.png)

## 功能

- 默认正顶视图，车头朝上；拖动后切换为可旋转的 3D 视角。
- 鼠标滚轮、卡片缩放按钮和触屏手势均可缩放车辆。
- 使用冰川银车漆、紫白内饰和 20 英寸多辐轮毂配置。
- 灯幕默认关闭；可在卡片设置中开启动态灯光效果。
- 车门、车窗、前备箱、后备箱、充电口盖和车灯状态与 Home Assistant 实体联动。
- 后备箱按钮发送后备箱解锁动作；车辆未自动抬起时需手动抬起尾门。
- 桌面、平板和手机自适应布局。

## 安装

1. 将整个 `zeekr-7x-card/` 目录放到 Home Assistant 的 `/config/www/` 下。请保留根目录的 `zeekr-7x-card.js`、`zeekr-7x-glacier-v213.glb`、`zeekr-7x-studio.ktx`，以及 `official7x-v237/` 目录中的全部运行文件。
2. 在 **设置 → 仪表盘 → 资源** 添加：

   - URL：`/local/zeekr-7x-card/zeekr-7x-card.js?v=2.95.0`
   - 类型：JavaScript 模块

3. 在仪表盘编辑器中添加 **ZEEKR 7X 3D 卡片**，选择车辆对应的实体并保存。
4. 更新后强制刷新浏览器或清除 Home Assistant App 前端缓存。

## 资源说明

`official7x-v237/` 是从极氪官网车型页面整理的 7XA2 模型、渲染器及贴图资源；Laya 引擎与车型资源的权利分别归其原权利人所有。本仓库不对这些资源另行授权。使用和再分发前请遵守原站及各依赖的许可条款。

