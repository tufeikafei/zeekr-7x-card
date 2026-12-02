"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __decorateClass = (decorators, target, key, kind) => {
    var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target;
    for (var i = decorators.length - 1, decorator; i >= 0; i--)
      if (decorator = decorators[i])
        result = (kind ? decorator(target, key, result) : decorator(result)) || result;
    if (kind && result)
      __defProp(target, key, result);
    return result;
  };
  var __async = (__this, __arguments, generator) => {
    return new Promise((resolve, reject) => {
      var fulfilled = (value) => {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      };
      var rejected = (value) => {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      };
      var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
      step((generator = generator.apply(__this, __arguments)).next());
    });
  };

  // src/pool/PoolControl.ts
  var PoolControl = class _PoolControl {
    constructor() {
      this._pools = {};
    }
    getItem(cls) {
      let poolType = cls.name;
      let pools = this._pools[poolType];
      if (pools && pools.length > 0) {
        let pool = pools.shift();
        return pool;
      }
      return new cls();
    }
    recycle(pool) {
      let poolType = pool.constructor.name;
      if (!this._pools[poolType]) {
        this._pools[poolType] = [];
      }
      this._pools[poolType].push(pool);
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _PoolControl();
      }
      return this._instance;
    }
  };

  // src/log/LogEnum.ts
  var URL = /* @__PURE__ */ ((URL2) => {
    URL2["test"] = "https://api-gw-toc-test.lkhaowu.com/zeekrlife-mp-alarm/open/v1/toc/app/bizlog/unity3d/addV2";
    URL2["uat"] = "https://api-gw-toc-test.lkhaowu.com/zeekrlife-mp-alarm/open/v1/toc/app/bizlog/unity3d/addV2";
    URL2["prod"] = "https://api-gw-toc.zeekrlife.com/zeekrlife-mp-alarm/open/v1/toc/app/bizlog/unity3d/addV2";
    return URL2;
  })(URL || {});
  var LogType = class {
  };

  // src/log/LogControl.ts
  var LogControl = class _LogControl {
    constructor() {
      this._env = "test";
      this._buildEnv = "release";
      this._open = false;
      this.list = [];
      this.xhr = new Laya.HttpRequest();
      this.Sending = false;
    }
    set env(env) {
      this._env = env;
    }
    set buildEnv(buildEnv) {
      this._buildEnv = buildEnv;
    }
    get buildEnv() {
      return this._buildEnv;
    }
    open(value) {
      this._open = value;
    }
    log2(type, ...args) {
      console.log(...args);
      if (this._env == "test") {
        return;
      }
      this.sendLog(type, ...args);
    }
    log(type, ...args) {
      console.log(...args);
      if (!this._open) {
        return;
      }
      if (this._env == "test") {
        return;
      }
      this.sendLog(type, ...args);
    }
    sendLog(type, ...args) {
      let message = PoolControl.instance.getItem(LogType);
      message.deviceId = this.deviceId;
      message.deviceInfo = this.deviceInfo;
      message.platform = this.platform;
      const now = /* @__PURE__ */ new Date();
      const year = now.getFullYear();
      const month = ("0" + (now.getMonth() + 1)).slice(-2);
      const day = ("0" + now.getDate()).slice(-2);
      const hour = ("0" + now.getHours()).slice(-2);
      const minute = ("0" + now.getMinutes()).slice(-2);
      const second = ("0" + now.getSeconds()).slice(-2);
      const millisecond = ("00" + now.getMilliseconds()).slice(-3);
      message.triggerTime = `${year}-${month}-${day}-${hour}:${minute}:${second}.${millisecond}`;
      message.text = args.join("");
      this.list.push(message);
      this.combineText(type);
    }
    combineText(type) {
      if (!this.Sending) {
        this.Sending = true;
        let _message = this.list[0];
        this.list.forEach((ele, index) => {
          _message.text += ele.triggerTime + " " + ele.text;
          if (index < this.list.length - 1) {
            _message.text += ",";
          }
        });
        _message.text = `平台=${Common.getPlatform()} 日志类型=${type} ${_message.text}`;
        this.list = [];
        this.send(type, _message);
      }
    }
    finishSend(type, message) {
      this.Sending = false;
      PoolControl.instance.recycle(message);
      if (this.list.length !== 0) {
        this.combineText(type);
      }
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _LogControl();
      }
      return this._instance;
    }
    send(type, message) {
      message.text = message.text.replace("\n", "").replace("\r", "");
      if (message.text.length > 5e3) {
        message.text = message.text.substring(0, 5e3);
      }
      const windowObject = Laya.Browser.window;
      if (windowObject && windowObject.D3JSBridge) {
        const requestUrl = "https://api-gw-toc-test.lkhaowu.com/zeekrlife-mp-alarm/open/v1/toc/app/bizlog/unity3d/addV2";
        const fetchFunction = windowObject.fetch || (typeof fetch === "function" ? fetch : null);
        if (!requestUrl || typeof fetchFunction !== "function") {
          console.log("鸿蒙日志上传不可用: url=" + requestUrl + " fetch=" + typeof fetchFunction);
          this.finishSend(type, message);
          return;
        }
        fetchFunction.call(windowObject, requestUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(message)
        }).then((response) => {
          if (!response || typeof response.ok !== "boolean") {
            console.log("鸿蒙日志上传响应异常: " + String(response));
          } else if (!response.ok) {
            console.log("日志上传失败，HTTP 状态码: " + response.status);
          }
          this.finishSend(type, message);
        }, (error) => {
          console.log("鸿蒙日志上传失败", error);
          this.finishSend(type, message);
        });
        return;
      }
      try {
        this.xhr.http.timeout = 3e3;
        this.xhr.once(Laya.Event.COMPLETE, null, () => {
          this.finishSend(type, message);
        });
        this.xhr.once(Laya.Event.ERROR, null, () => {
          console.log("3D日志上传失败，继续发送剩余队列");
          this.finishSend(type, message);
        });
        this.xhr.send(URL[this._env], message, "post", "text");
      } catch (e) {
        console.log("3D日志上传异常", e);
        this.finishSend(type, message);
      }
    }
  };

  // src/Common.ts
  var _Common = class _Common {
    static sendMessageToNative(message, ...params) {
      if (Laya.Browser.window.webkit && Laya.Browser.window.webkit.messageHandlers && Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod) {
        let payload = { "code": 200, "messageName": message };
        if (params.length > 0) {
          for (let i = 0; i < params.length; i += 2) {
            if (i + 1 < params.length) {
              payload[params[i]] = params[i + 1];
            }
          }
        }
        LogControl.instance.log("通信" /* COMMUNICATION */, "发送:" + message);
        Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod.postMessage(payload);
      } else if (Laya.Browser.window.Android && Laya.Browser.window.Android.laya3dCallNativeMethod) {
        let payload = { "code": 200, "messageName": message };
        if (params.length > 0) {
          for (let i = 0; i < params.length; i += 2) {
            if (i + 1 < params.length) {
              payload[params[i]] = params[i + 1];
            }
          }
        }
        LogControl.instance.log("通信" /* COMMUNICATION */, "发送:" + message);
        Laya.Browser.window.Android.laya3dCallNativeMethod(JSON.stringify(payload));
      } else if (Laya.Browser.window.D3JSBridge && Laya.Browser.window.D3JSBridge.laya3dCallNativeMethod) {
        LogControl.instance.log("通信" /* COMMUNICATION */, "发送:" + message);
        Laya.Browser.window.D3JSBridge.laya3dCallNativeMethod(message);
      } else if (Laya.Browser.window.laya3dCallNativeMethod) {
        LogControl.instance.log("通信" /* COMMUNICATION */, "发送:" + message);
        Laya.Browser.window.laya3dCallNativeMethod(message);
      } else if (window.parent && window.parent !== window) {
        console.log("发送1:" + message);
        window.parent.postMessage({ type: message }, "*");
      }
    }
    static isIos() {
      if (Laya.Browser.window.webkit && Laya.Browser.window.webkit.messageHandlers && Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod) {
        return true;
      }
      return false;
    }
    static isAndroid() {
      if (Laya.Browser.window.Android && Laya.Browser.window.Android.laya3dCallNativeMethod) {
        return true;
      }
      return false;
    }
    static setCurrReadyCar(car) {
      this._currReadyCar = car;
    }
    static getCurrReadyCar() {
      return this._currReadyCar;
    }
    static setZipMap(zipMap) {
      this._zipMap = zipMap;
    }
    static getZipMapKeyToValue(key) {
      return this._zipMap[key];
    }
    //获取平台
    static getPlatform() {
      if (Laya.Browser.window.webkit && Laya.Browser.window.webkit.messageHandlers && Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod) {
        return "IOS";
      }
      if (Laya.Browser.window.Android && Laya.Browser.window.Android.laya3dCallNativeMethod) {
        return "Android";
      }
      if (Laya.Browser.window.D3JSBridge && Laya.Browser.window.D3JSBridge.laya3dCallNativeMethod) {
        return "Harmony";
      }
      return "H5";
    }
    static getMain2D() {
      return this._main2D;
    }
    static setMain2D(main2d) {
      this._main2D = main2d;
    }
    static setScene2D(scene) {
      this._scene2D = scene;
    }
    static getScene2D() {
      return this._scene2D;
    }
    static getSphere() {
      return this._sphere;
    }
    static setSphere(s) {
      this._sphere = s;
    }
    static getFloor2Mat() {
      return this._floor2;
    }
    static setFloor2Mat(mat) {
      this._floor2 = mat;
    }
    static setSkyDome(sky) {
      this._skyDome = sky;
    }
    static getSkyDome() {
      return this._skyDome;
    }
    static setSkyMat(mat) {
      this._skyMat = mat;
    }
    static getSkyMat() {
      return this._skyMat;
    }
    static setScreenWidthHeight(width, height) {
      this._screenWidth = width;
      this._screenHeight = height;
    }
    static get screenWidth() {
      return this._screenWidth;
    }
    static get screenHeight() {
      return this._screenHeight;
    }
    static setDownBGImg(img) {
      this._downBGImg = img;
    }
    static getDownBGImg() {
      return this._downBGImg;
    }
    static showDownBg(b) {
      if (this._downBGImg) {
        console.log("现实背景:" + b);
        this._downBGImg.visible = b;
      }
    }
    static setBGSprite(sp) {
      this._bgSprite3D = sp;
    }
    static getBGSprite3D() {
      return this._bgSprite3D;
    }
    static showBGSprite(b) {
      if (this._bgSprite3D) {
        this._bgSprite3D.active = b;
      }
    }
    //是否是低性能处理器
    static isKirinProcessor() {
      const ua = navigator.userAgent;
      return /Harmony/i.test(ua) || /harmony/i.test(ua);
    }
    /**
     * 检测是否是纯血鸿蒙系统（HarmonyOS NEXT，不含Android）
     * @returns true表示是纯血鸿蒙
     */
    static isPureHarmonyOS() {
      const ua = (navigator.userAgent || "").toLowerCase();
      const uaDataPlatform = ((navigator.userAgentData || {}).platform || "").toLowerCase();
      const win = Laya.Browser.window;
      if (/android|iphone|ipad|ipod/.test(ua)) {
        return false;
      }
      if (/harmonyos|openharmony|arkweb|arkts/.test(ua)) {
        return true;
      }
      if (win && win.D3JSBridge && win.D3JSBridge.laya3dCallNativeMethod) {
        return true;
      }
      if (/harmony|openharmony/.test(uaDataPlatform)) {
        return true;
      }
      return false;
    }
    static setMainLight(light) {
      this._mainLight = light;
    }
    static getMainLight() {
      return this._mainLight;
    }
    /**
     * 检测是否是华为设备（排除纯血鸿蒙，排除荣耀）
     * @returns true表示是华为手机（不含纯血鸿蒙，不含荣耀）
     */
    static isHuaweiDevice() {
      if (this.isPureHarmonyOS()) {
        return false;
      }
      const ua = navigator.userAgent.toLowerCase();
      if (ua.indexOf("honor") !== -1) {
        return false;
      }
      if (ua.indexOf("huawei") !== -1) {
        return true;
      }
      if ((ua.indexOf("harmonyos") !== -1 || ua.indexOf("harmony") !== -1) && ua.indexOf("android") !== -1) {
        return true;
      }
      if (ua.indexOf("huaweibrowser") !== -1) {
        return true;
      }
      const huaweiModels = [
        "mate",
        "p20",
        "p30",
        "p40",
        "p50",
        "p60",
        "nova",
        "maimang"
      ];
      for (let model of huaweiModels) {
        if (ua.indexOf(model) !== -1) {
          return true;
        }
      }
      return false;
    }
    /**
     * 获取华为设备的详细信息
     * 注意：纯血鸿蒙不会被识别为华为设备，会返回 null
     */
    static getHuaweiDeviceInfo() {
      if (!this.isHuaweiDevice()) {
        return null;
      }
      const ua = navigator.userAgent;
      let info = {
        isHuawei: true,
        brand: "",
        model: "",
        isHarmonyOS: false,
        isHonor: false,
        isPureHarmony: false
      };
      if (/huawei/i.test(ua)) {
        info.brand = "Huawei";
      } else if (/honor/i.test(ua)) {
        info.brand = "Honor";
        info.isHonor = true;
      }
      if (/harmonyos|harmony/i.test(ua) && /android/i.test(ua)) {
        info.isHarmonyOS = true;
      }
      const modelMatch = ua.match(/HUAWEI\s+([\w\-]+)|HarmonyOS;\s+([\w\-]+)|Honor\s+([\w\-]+)/i);
      if (modelMatch) {
        info.model = modelMatch[1] || modelMatch[2] || modelMatch[3] || "";
      }
      return info;
    }
    /**
     * 获取纯血鸿蒙设备的详细信息
     */
    static getPureHarmonyDeviceInfo() {
      if (!this.isPureHarmonyOS()) {
        return null;
      }
      const ua = navigator.userAgent;
      let info = {
        isHuawei: true,
        brand: "Huawei",
        model: "",
        isHarmonyOS: true,
        isPureHarmony: true,
        harmonyVersion: ""
      };
      const versionMatch = ua.match(/HarmonyOS\s+([\d.]+)/i);
      if (versionMatch) {
        info.harmonyVersion = versionMatch[1];
      }
      const modelMatch = ua.match(/;\s*([\w\-]+)\s+Build/i);
      if (modelMatch) {
        info.model = modelMatch[1];
      }
      return info;
    }
    static getiOSVersion() {
      const ua = navigator.userAgent;
      const match = ua.match(/OS (\d+)_(\d+)_?(\d+)?/);
      if (match) {
        const major = parseInt(match[1], 10);
        const minor = parseInt(match[2], 10);
        const patch = parseInt(match[3] || "0", 10);
        return { major, minor, patch };
      }
      return null;
    }
    static hexToRgb(hex) {
      hex = hex.replace(/^#/, "");
      let bigint = parseInt(hex, 16);
      let r = bigint >> 16 & 255;
      let g = bigint >> 8 & 255;
      let b = bigint & 255;
      return {
        r: r / 255,
        g: g / 255,
        b: b / 255
      };
    }
    static stringToColor(str, color) {
      let arr = str.split(",");
      color.setValue(Number(arr[0]) / 255, Number(arr[1]) / 255, Number(arr[2]) / 255, Number(arr[3]) / 255);
    }
    static get gl() {
      let canvas = this.getLayaCanvas();
      if (!canvas) {
        return null;
      }
      this._gl = canvas.getContext("webgl1") || canvas.getContext("webgl2") || canvas.getContext("webgl");
      return this._gl;
    }
    static getLayaCanvas() {
      if (!this._layacanvas) {
        this._layacanvas = Laya.Browser.mainCanvas._source;
      }
      if (!this._layacanvas) {
        this._layacanvas = Laya.Browser.getElementById("layaCanvas");
      }
      return this._layacanvas;
    }
    static addEventWebgl() {
      LogControl.instance.log("渲染" /* RENDER */, "添加webgl暂停渲染事件");
      Laya.stage.on("GraphicContextLost", function(event) {
        LogControl.instance.log("渲染" /* RENDER */, "监听到GraphicContextLost");
        _Common.reloadLaya();
        _Common.reloadIosLaya();
        return;
      });
      let originalWarn = console.warn;
      console.warn = function(...args) {
        LogControl.instance.log("渲染" /* RENDER */, "捕获到console.warn: " + args.join(" "));
        originalWarn.apply(console, args);
        let argsStr = args.join(" ");
        if (argsStr == "Camera:can't enable HDR in this device.") {
          LogControl.instance.log("渲染" /* RENDER */, "错误导致reload");
          _Common.reloadLaya();
        } else if (argsStr.indexOf("Failed to load") != -1) {
          if (argsStr.indexOf("网格.lm") != -1 || argsStr.indexOf("网格.009.lm") != -1 || argsStr.indexOf("网格.013.lm") != -1 || argsStr.indexOf("网格.004.lm") != -1 || argsStr.indexOf("网格.021.lm") != -1 || argsStr.indexOf("网格.029.lm") != -1 || argsStr.indexOf("网格.162.lm") != -1) {
            LogControl.instance.log("渲染" /* RENDER */, "Failed to load reload");
            _Common.reloadLaya();
          }
        } else if (argsStr.indexOf("Retry to load") != -1) {
          if (Laya.Browser.window.webkit && Laya.Browser.window.webkit.messageHandlers && Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod) {
            LogControl.instance.log("渲染" /* RENDER */, "Retry to load错误导致reload");
            Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod.postMessage({ "code": 200, "messageName": "LayaReload", "data": CarControl.instance.carName + "_fab" });
          }
        }
      };
      let originalError = console.error;
      console.error = function(...args) {
        let argeStr = args.join(" ");
        LogControl.instance.log("渲染" /* RENDER */, "捕获到console.error: " + argeStr);
        originalError.apply(console, args);
        if (argeStr.indexOf("Could not compile WebGL program") != -1) {
          LogControl.instance.log("渲染" /* RENDER */, "编译失败导致reload");
          _Common.reloadIosLaya();
        }
      };
    }
    static reloadIosLaya() {
      if (Laya.Browser.window.webkit && Laya.Browser.window.webkit.messageHandlers && Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod) {
        LogControl.instance.log("渲染" /* RENDER */, "reloadIosLayawebgl暂停渲染请求重复reload");
        Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod.postMessage({ "code": 200, "messageName": "LayaReload" });
        return;
      }
      if (!Laya.Browser.window.webkit) {
        LogControl.instance.log("渲染" /* RENDER */, "reloadIosLaya没有webkit对象，无法reload");
        return;
      }
      if (!Laya.Browser.window.webkit.messageHandlers) {
        LogControl.instance.log("渲染" /* RENDER */, "reloadIosLaya没有messageHandlers对象，无法reload");
        return;
      }
    }
    static isMiniDevice() {
      const w = Laya.Browser.window.screen.width;
      const h = Laya.Browser.window.screen.height;
      const r = Laya.Browser.window.devicePixelRatio;
      return (w === 375 && h === 812 || w === 812 && h === 375) && r >= 2;
    }
    static reloadLaya() {
      if (Laya.Browser.window.Android && Laya.Browser.window.Android.laya3dCallNativeMethod) {
        LogControl.instance.log("渲染" /* RENDER */, "webgl暂停渲染请求重复reload");
        Laya.Browser.window.Android.laya3dCallNativeMethod('{"code":200, "messageName":"LayaReload"}');
        return;
      } else if (Laya.Browser.window.webkit && Laya.Browser.window.webkit.messageHandlers && Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod) {
        return;
      }
      if (!Laya.Browser.window.webkit) {
        LogControl.instance.log("渲染" /* RENDER */, "没有webkit对象，无法reload");
        return;
      }
      if (!Laya.Browser.window.webkit.messageHandlers) {
        LogControl.instance.log("渲染" /* RENDER */, "没有messageHandlers对象，无法reload");
        return;
      }
      if (!Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod) {
        LogControl.instance.log("渲染" /* RENDER */, "没有laya3dCallNativeMethod对象，无法reload");
        return;
      }
      if (!Laya.Browser.window.Android) {
        LogControl.instance.log("渲染" /* RENDER */, "没有Android对象，无法reload");
        return;
      }
      if (!Laya.Browser.window.Android.laya3dCallNativeMethod) {
        LogControl.instance.log("渲染" /* RENDER */, "没有laya3dCallNativeMethod对象，无法reload");
        return;
      }
    }
    static setWebgl1GlassMat(mat) {
      this._webgl1GlassMat = mat;
    }
    static getWebgl1GlassMat() {
      return this._webgl1GlassMat;
    }
    static get head() {
      return this.localFab;
    }
  };
  _Common.TTTTTT = false;
  _Common.isLocal = false;
  _Common.BlurTime = 0;
  _Common.FocusTime = 0;
  _Common.isBlur = false;
  _Common.isWebgl2 = true;
  _Common.isLoadJsonED = false;
  _Common.reloadCount = 0;
  _Common.reloadTime = 0;
  _Common.RES_URL = "resources/";
  _Common.CAR_URL = _Common.RES_URL + "car/";
  _Common.ASSETS_URL = "Assets/";
  _Common._webgl1GlassMat = null;
  _Common._scene2D = null;
  _Common._insImg = null;
  _Common._currReadyCar = "";
  _Common._floor2 = null;
  _Common._main2D = null;
  _Common._screenWidth = 0;
  _Common._screenHeight = 0;
  _Common.daxiao = 39.2;
  _Common.shangxia = -0.15;
  _Common._downBGImg = null;
  _Common._bgSprite3D = null;
  _Common._mainLight = null;
  _Common.localFab = "resources/car/";
  _Common.internetFab = "https://zeekrlife-oss.zeekrlife.com/frontend/unity/laya/car/";
  var Common = _Common;

  // src/config/ActionList.ts
  var Action = class {
    set data(data) {
      this.actions = data.actions;
      this.target1 = data.target1;
      this.target1Actions = data.target1Actions;
      this.target1Params = data.target1Params != "" ? JSON.parse(data.target1Params.replace(/'/g, '"')) : null;
      this.target2 = data.target2;
      this.target2Actions = data.target2Actions;
      this.target2Params = data.target2Params != "" ? JSON.parse(data.target2Params.replace(/'/g, '"')) : null;
      this.target3 = data.target3;
      this.target3Actions = data.target3Actions;
      this.target3Params = data.target3Params != "" ? JSON.parse(data.target3Params.replace(/'/g, '"')) : null;
      this.target4 = data.target4;
      this.target4Actions = data.target4Actions;
      this.target4Params = data.target4Params != "" ? JSON.parse(data.target4Params.replace(/'/g, '"')) : null;
      this.target5 = data.target5;
      this.target5Actions = data.target5Actions;
      this.target5Params = data.target5Params != "" ? JSON.parse(data.target5Params.replace(/'/g, '"')) : null;
      this.target6 = data.target6;
      this.target6Actions = data.target6Actions;
      this.target6Params = data.target6Params != "" ? JSON.parse(data.target6Params.replace(/'/g, '"')) : null;
      this.target7 = data.target7;
      this.target7Actions = data.target7Actions;
      this.target7Params = data.target7Params != "" ? JSON.parse(data.target7Params.replace(/'/g, '"')) : null;
    }
    getContent(key) {
      return this;
    }
  };
  var ActionList = class {
    constructor() {
      this._actionDic = /* @__PURE__ */ new Map();
    }
    set data(data) {
      let strs = Object.keys(data);
      let count = Object.keys(data).length;
      let action;
      let key;
      for (let i = 0; i < count; i++) {
        key = strs[i];
        action = new Action();
        action.action = key;
        action.data = data[key];
        this._actionDic.set(key, action);
      }
    }
    getContent(key) {
      return this._actionDic.get(key);
    }
    getAllContent() {
      return this._actionDic;
    }
  };

  // src/config/DataList.ts
  var DataDriObj = class {
    set data(data) {
      this.doorObjs = data.doorObjs;
      this.glassObjs = data.glassObjs;
      this.codeList = data.codeList;
      this.beCodeList = data.beCodeList;
      this.defaultCodes = data.defaultCodes;
      this.vehicle = data.vehicle != "" ? JSON.parse(data.vehicle.replace(/'/g, '"')) : null;
      this.backgroundColor = data.backgroundColor != "" ? JSON.parse(data.backgroundColor.replace(/'/g, '"')) : null;
      this.status = data.status != "" ? JSON.parse(data.status.replace(/'/g, '"')) : null;
      this.command = data.command != "" ? JSON.parse(data.command.replace(/'/g, '"')) : null;
      this.vehicleCommand = data.vehicleCommand != "" ? JSON.parse(data.vehicleCommand.replace(/'/g, '"')) : null;
      this.andoridVehicleCommand = data.andoridVehicleCommand != "" ? JSON.parse(data.andoridVehicleCommand.replace(/'/g, '"')) : null;
      this.waiguanList = data.waiguanList != "" ? JSON.parse(data.waiguanList.replace(/'/g, '"')) : null;
      this.versionList = data.versionList != "" ? JSON.parse(data.versionList.replace(/'/g, '"')) : null;
      this.insList = data.insList != "" ? JSON.parse(data.insList.replace(/'/g, '"')) : null;
      this.hubList = data.hubList != "" ? JSON.parse(data.hubList.replace(/'/g, '"')) : null;
      this.manualList = data.manualList != "" ? JSON.parse(data.manualList.replace(/'/g, '"')) : null;
      this.electricList = data.electricList != "" ? JSON.parse(data.electricList.replace(/'/g, '"')) : null;
      this.motorList = data.motorList != "" ? JSON.parse(data.motorList.replace(/'/g, '"')) : null;
      this.other1List = data.other1List != "" ? JSON.parse(data.other1List.replace(/'/g, '"')) : null;
    }
    getContent(key) {
      return this;
    }
  };
  var DataList = class {
    constructor() {
      this._dataDriObjDic = /* @__PURE__ */ new Map();
    }
    set data(data) {
      let strs = Object.keys(data);
      let count = Object.keys(data).length;
      let dataDriObj;
      let key;
      for (let i = 0; i < count; i++) {
        key = strs[i];
        dataDriObj = new DataDriObj();
        dataDriObj.dataDriObj = key;
        dataDriObj.data = data[key];
        this._dataDriObjDic.set(key, dataDriObj);
      }
    }
    getContent(key) {
      return this._dataDriObjDic.get(key);
    }
    getAllContent() {
      return this._dataDriObjDic;
    }
  };

  // src/config/DataLight.ts
  var DataLightObj = class {
    set data(data) {
      this.desc = data.desc;
      this.content = data.content != "" ? JSON.parse(data.content.replace(/'/g, '"')) : null;
    }
    getContent(key) {
      return this;
    }
  };
  var DataLight = class {
    constructor() {
      this._dataLightObjDic = /* @__PURE__ */ new Map();
    }
    set data(data) {
      let strs = Object.keys(data);
      let count = Object.keys(data).length;
      let dataLightObj;
      let key;
      for (let i = 0; i < count; i++) {
        key = strs[i];
        dataLightObj = new DataLightObj();
        dataLightObj.dataLightObj = key;
        dataLightObj.data = data[key];
        this._dataLightObjDic.set(key, dataLightObj);
      }
    }
    getContent(key) {
      return this._dataLightObjDic.get(key);
    }
    getAllContent() {
      return this._dataLightObjDic;
    }
  };

  // src/config/MotionList.ts
  var CarMotion = class {
    set data(data) {
      this.distance = data.distance;
      this.yMinLimit = data.yMinLimit;
      this.yMaxLimit = data.yMaxLimit;
      this.targetPos = data.targetPos;
      this.rotationXAxis = data.rotationXAxis;
      this.rotationYAxis = data.rotationYAxis;
      this.cameraDis = data.cameraDis;
    }
    getContent(key) {
      return this;
    }
  };
  var MotionList = class {
    constructor() {
      this._carMotionDic = /* @__PURE__ */ new Map();
    }
    set data(data) {
      let strs = Object.keys(data);
      let count = Object.keys(data).length;
      let carMotion;
      let key;
      for (let i = 0; i < count; i++) {
        key = strs[i];
        carMotion = new CarMotion();
        carMotion.carMotion = key;
        carMotion.data = data[key];
        this._carMotionDic.set(key, carMotion);
      }
    }
    getContent(key) {
      return this._carMotionDic.get(key);
    }
    getAllContent() {
      return this._carMotionDic;
    }
  };

  // src/config/ProjectList.ts
  var ProjectIndex = class {
    set data(data) {
      this.projectName = data.projectName;
      this.initPrefab = data.initPrefab;
      this.nextPrefab = data.nextPrefab;
      this.selectPrefab = data.selectPrefab;
      this.ambientIntensity = data.ambientIntensity;
      this.reflectionIntensity = data.reflectionIntensity;
      this.otherLoad = data.otherLoad != "" ? JSON.parse(data.otherLoad.replace(/'/g, '"')) : null;
      this.changeWebgl1 = data.changeWebgl1;
      this.checkErrorMat = data.checkErrorMat;
    }
    getContent(key) {
      return this;
    }
  };
  var ProjectList = class {
    constructor() {
      this._projectIndexDic = /* @__PURE__ */ new Map();
    }
    set data(data) {
      let strs = Object.keys(data);
      let count = Object.keys(data).length;
      let projectIndex;
      let key;
      for (let i = 0; i < count; i++) {
        key = strs[i];
        projectIndex = new ProjectIndex();
        projectIndex.projectIndex = key;
        projectIndex.data = data[key];
        this._projectIndexDic.set(key, projectIndex);
      }
    }
    getContent(key) {
      return this._projectIndexDic.get(key);
    }
    getAllContent() {
      return this._projectIndexDic;
    }
  };

  // src/config/MotionVehicleList.ts
  var CarMotionVehicle = class {
    set data(data) {
      this.distance = data.distance;
      this.distanceX = data.distanceX;
      this.yMinLimit = data.yMinLimit;
      this.yMaxLimit = data.yMaxLimit;
      this.targetPos = data.targetPos;
      this.rotationXAxis = data.rotationXAxis;
      this.rotationYAxis = data.rotationYAxis;
      this.cameraDis = data.cameraDis;
      this.upWindowName = data.upWindowName;
      this.windowMatIdx = data.windowMatIdx;
      this.windowType = data.windowType;
      this.windowStartAlpha = data.windowStartAlpha;
      this.windowEndAlpha = data.windowEndAlpha;
      this.offX = data.offX;
      this.offY = data.offY;
      this.offScale = data.offScale;
    }
    getContent(key) {
      return this;
    }
  };
  var MotionVehicleList = class {
    constructor() {
      this._carMotionVehicleDic = /* @__PURE__ */ new Map();
    }
    set data(data) {
      let strs = Object.keys(data);
      let count = Object.keys(data).length;
      let carMotionVehicle;
      let key;
      for (let i = 0; i < count; i++) {
        key = strs[i];
        carMotionVehicle = new CarMotionVehicle();
        carMotionVehicle.carMotionVehicle = key;
        carMotionVehicle.data = data[key];
        this._carMotionVehicleDic.set(key, carMotionVehicle);
      }
    }
    getContent(key) {
      return this._carMotionVehicleDic.get(key);
    }
    getAllContent() {
      return this._carMotionVehicleDic;
    }
  };

  // src/config/ConfigEnum.ts
  var ConfigEnum = /* @__PURE__ */ ((ConfigEnum2) => {
    ConfigEnum2["ActionList"] = "ActionList";
    ConfigEnum2["DataList"] = "DataList";
    ConfigEnum2["DataLight"] = "DataLight";
    ConfigEnum2["MotionList"] = "MotionList";
    ConfigEnum2["ProjectList"] = "ProjectList";
    ConfigEnum2["MotionVehicleList"] = "MotionVehicleList";
    return ConfigEnum2;
  })(ConfigEnum || {});
  var ConfigEnumUtil = class {
  };
  ConfigEnumUtil.configMap = {
    ["ActionList" /* ActionList */]: ActionList,
    ["DataList" /* DataList */]: DataList,
    ["DataLight" /* DataLight */]: DataLight,
    ["MotionList" /* MotionList */]: MotionList,
    ["ProjectList" /* ProjectList */]: ProjectList,
    ["MotionVehicleList" /* MotionVehicleList */]: MotionVehicleList
  };

  // src/config/ConfigControl.ts
  var ConfigControl = class _ConfigControl {
    constructor() {
      this._configMap = /* @__PURE__ */ new Map();
    }
    initData(data) {
      let strs = Object.keys(data);
      let count = Object.keys(data).length;
      let key;
      let value;
      let configIns;
      for (let i = 0; i <= count; i++) {
        key = strs[i];
        if (data.hasOwnProperty(key)) {
          value = data[key];
          let configEnum = ConfigEnum[key];
          if (configEnum) {
            configIns = new ConfigEnumUtil.configMap[configEnum]();
            if (!configIns || !value) {
              LogControl.instance.log("配置" /* CONFIG */, "配置表数据错误" + configEnum);
              Common.reloadLaya();
              return;
            }
            configIns.data = value;
            this._configMap.set(configEnum, configIns);
          }
        }
      }
    }
    getConfigTable(configEnum) {
      return this._configMap.get(configEnum);
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _ConfigControl();
      }
      return this._instance;
    }
  };

  // src/condition/ConditionControl.ts
  var ConditionControl = class _ConditionControl {
    constructor() {
      this._conditionMap = /* @__PURE__ */ new Map();
    }
    //注册条件
    register(condition) {
      this._conditionMap.set(condition.type, condition);
    }
    getCondition(type) {
      return this._conditionMap.get(type);
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _ConditionControl();
      }
      return this._instance;
    }
  };

  // src/condition/Condition.ts
  var Condition = class {
    constructor() {
      ConditionControl.instance.register(this);
    }
    get type() {
      return "None" /* None */;
    }
    check(value, value2 = "") {
      return 1 /* FALSE */;
    }
    register() {
    }
  };

  // src/FrameControl.ts
  var FrameControl = class _FrameControl {
    constructor() {
      this._isTask = false;
      this._isMotion = false;
      this._isLoad = false;
    }
    //任务开始
    taskStart() {
      this._isTask = true;
      this.checkFrame();
    }
    //任务结束
    taskStop() {
      this._isTask = false;
      this.checkFrame();
    }
    loadStart() {
      this._isLoad = true;
      this.checkFrame();
    }
    loadStop() {
      this._isLoad = false;
      this.checkFrame();
    }
    motionStart() {
      this._isMotion = true;
      this.checkFrame();
    }
    motionStop() {
      this._isMotion = false;
      this.checkFrame();
    }
    checkFrame() {
      if (this._isTask || this._isMotion || this._isLoad) {
        this.normalFrame();
      } else {
        this.lowFrame();
      }
    }
    lowFrame() {
      if (Laya.stage.frameRate == Laya.Stage.FRAME_SLEEP) {
        return;
      }
      LogControl.instance.log("渲染" /* RENDER */, "切换到低帧率" + Laya.Browser.now());
      Laya.stage.frameRate = Laya.Stage.FRAME_SLEEP;
    }
    normalFrame() {
      if (Laya.stage.frameRate == Laya.Stage.FRAME_FAST) {
        return;
      }
      LogControl.instance.log("渲染" /* RENDER */, "切换到正常帧率" + Laya.Browser.now());
      Laya.stage.frameRate = Laya.Stage.FRAME_FAST;
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _FrameControl();
      }
      return this._instance;
    }
  };

  // src/task/TaskType.ts
  var TaskType = /* @__PURE__ */ ((TaskType2) => {
    TaskType2["None"] = "None";
    TaskType2["DownLoad"] = "DownLoad";
    TaskType2["Load"] = "Load";
    TaskType2["Move"] = "Move";
    TaskType2["Move2"] = "Move2";
    TaskType2["Move3"] = "Move3";
    TaskType2["Rotation"] = "Rotation";
    TaskType2["Rotation2"] = "Rotation2";
    TaskType2["Rotation3"] = "Rotation3";
    TaskType2["Motion"] = "Motion";
    TaskType2["MatChange"] = "MatChange";
    TaskType2["MatImageChange"] = "MatImageChange";
    TaskType2["MatEmissionChange"] = "MatEmissionChange";
    TaskType2["LoadSelect"] = "LoadSelect";
    TaskType2["ColorChange"] = "ColorChange";
    TaskType2["HideAndShow"] = "HideAndShow";
    TaskType2["ImgChange"] = "ImgChange";
    TaskType2["InfoChange"] = "InfoChange";
    TaskType2["ScaleChange"] = "ScaleChange";
    TaskType2["ScaleFrameChange"] = "ScaleFrameChange";
    TaskType2["MatDefineChange"] = "MatDefineChange";
    TaskType2["InfoFrameChange"] = "InfoFrameChange";
    TaskType2["MatInfoChange"] = "MatInfoChange";
    TaskType2["AssociatedMove"] = "AssociatedMove";
    TaskType2["ExcuteCodes"] = "ExcuteCodes";
    TaskType2["Flicker"] = "Flicker";
    TaskType2["Lighting"] = "Lighting";
    TaskType2["LightingAlpha"] = "LightingAlpha";
    TaskType2["LightFlowing"] = "LightFlowing";
    TaskType2["LightFlowing2"] = "LightFlowing2";
    TaskType2["LightFlowingBack"] = "LightFlowingBack";
    TaskType2["LightFlowingTwo"] = "LightFlowingTwo";
    TaskType2["LightFlowingTwoIng"] = "LightFlowingTwoIng";
    TaskType2["LightFlowingRang"] = "LightFlowingRang";
    TaskType2["LightFlowinging"] = "LightFlowinging";
    return TaskType2;
  })(TaskType || {});

  // src/motion/CameraMotion.ts
  var CameraMotion = class {
    constructor() {
      this.taskType = "Motion" /* Motion */;
      this._target = new Laya.Vector3();
      this._velocityX = 0;
      this._velocityY = 0;
      this._isDowning = false;
      this._isMoving = false;
      this._wantChangeView = false;
      this._negDistance = new Laya.Vector3();
      this._lastMouseX = 0;
      this._lastMouseY = 0;
      this._downMouseX = 0;
      this._downMouseY = 0;
      this._viewX = 0;
      this._viewY = 0;
      this._viewZ = 14;
      this._viewSpeed = 7;
      this._isInitEvent = false;
      this._velocity = 0.955;
      this._nextDic = new Laya.Vector3();
      this._isBack = false;
      this._clickTime = 0;
      this._isCutTo = false;
      this._isCutToHub = false;
      this._isCutBack = false;
      this._isCutToHubSend = false;
      this._isCutToSend = false;
      this._cutOff = 0;
      this._toCutOff = 0;
      this._initRotationX = 0;
      this._initRotationY = 0;
      this._cutRotationX = 0;
      this._cutRotationY = 0;
      this._toRotationX = 0;
      this._toRotationY = 0;
      this._initDis2 = 0;
      this._initWindowAlpha = 0;
      this._toWindowAlpha = 0;
      this._distanceX = 0;
      this._isHormonyOS = Common.isPureHarmonyOS();
      this._isPixel1 = false;
      this._prevCutWait = false;
      this._cutTime = 0;
      this._toCutWait = false;
      this._speed = 0.096;
      this._lastFrameTime = 0;
      this._logCount = 0;
      this.toRotation = new Laya.Quaternion();
      this.toPosition = new Laya.Vector3();
      this._isCutTo2 = false;
      this._curAlphaT = 0;
      this._alphaT = 0;
      this._isAlphaHide = false;
    }
    run() {
      if (!this._isInitEvent) {
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this.onMouseDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this.onMouseUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this.onMouseUp);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this.onMouseMove);
        Laya.stage.on(Laya.Event.BLUR, this, this.onBlur);
        Laya.stage.on(Laya.Event.FOCUS, this, this.onFocus);
        this._isInitEvent = true;
      }
      if (MessageControl.instance.getVehicle()) {
        this.changeVehicle();
      } else {
        this.changeNormal();
      }
    }
    //是否启动只有1像素
    checkVehiclePicel1() {
      if (MessageControl.instance.getVehicle()) {
        this.changeVehicle();
      }
    }
    changeVehicle() {
      let motionList = ConfigControl.instance.getConfigTable("MotionVehicleList" /* MotionVehicleList */);
      this._motionVehicleConfig = motionList.getContent(CarControl.instance.carName);
      this._cutOff = 3;
      let ratio = Laya.Browser.clientWidth / Laya.Browser.clientHeight;
      if (ratio > 0.7) {
        this._cutOff = 0;
      }
      this._toCutOff = 0;
      this._distance = 40;
      LogControl.instance.log("相机" /* CAMERA */, "changeVehicle2 distance:" + this._distance.toFixed(2) + " clientW:" + Laya.Browser.clientWidth + " clientH:" + Laya.Browser.clientHeight + " ratio:" + (Laya.Browser.clientWidth / Laya.Browser.clientHeight).toFixed(3) + " DPR:" + Laya.Browser.pixelRatio + " screenW:" + Common.screenWidth + " screenH:" + Common.screenHeight);
      this._distanceX = -0;
      this._initDis2 = this._distance;
      let rotationXY = this.getRotationXYAxis(CarControl.instance.carType);
      this._rotationXAxis = rotationXY.rotationX;
      this._rotationYAxis = rotationXY.rotationY;
      this._initRotationX = this._rotationXAxis;
      this._initRotationY = this._rotationYAxis;
      let targetPos = "0.0,0,0";
      if (Common.isPureHarmonyOS()) {
        targetPos = "0.0,0.0,0";
      }
      LogControl.instance.log("相机" /* CAMERA */, "车控大小:" + this._distance);
      LogControl.instance.log("相机" /* CAMERA */, "车控旋转:" + this._rotationXAxis, this._rotationYAxis);
      let targets = targetPos.split(",");
      this._target.setValue(parseFloat(targets[0]), parseFloat(targets[1]), parseFloat(targets[2]));
      this.mainCamera.fieldOfView = 40;
      this._negDistance.setValue(this._distanceX, 0, this._distance);
      this._nextDic.setValue(0, 0, 0);
      this._yMinLimit = -85;
      this._yMaxLimit = 5;
      if (CarControl.instance.carType != "009" && CarControl.instance.carType != "00925" && CarControl.instance.carType != "0094S" && CarControl.instance.carType != "00926") {
        let glass = CarControl.instance.getObj(this._motionVehicleConfig.upWindowName);
        if (this._motionVehicleConfig.windowMatIdx != 0) {
          this._windowMat = glass.getComponent(Laya.MeshRenderer).sharedMaterials[this._motionVehicleConfig.windowMatIdx];
        } else {
          this._windowMat = glass.getComponent(Laya.MeshRenderer).sharedMaterial;
        }
        if (this._motionVehicleConfig.windowType == "pbr") {
          this._windowColor = this._windowMat.getColor("u_AlbedoColor");
        }
      }
      this.doMove();
    }
    // private getSceneRotation(carType:string): number
    // {
    // }
    getRotationXYAxis(carType) {
      return { rotationX: -11.5, rotationY: 138.2429 };
    }
    changeNormal() {
      let motionList = ConfigControl.instance.getConfigTable("MotionList" /* MotionList */);
      let motionConfig = motionList.getContent(CarControl.instance.carName);
      this._distance = motionConfig.distance;
      this._yMinLimit = motionConfig.yMinLimit;
      this._yMaxLimit = motionConfig.yMaxLimit;
      this._rotationXAxis = motionConfig.rotationXAxis;
      this._rotationYAxis = motionConfig.rotationYAxis;
      LogControl.instance.log("相机" /* CAMERA */, "选配大小:" + this._distance);
      LogControl.instance.log("相机" /* CAMERA */, "选配旋转:" + this._rotationXAxis, this._rotationYAxis);
      this._distanceX = 0;
      let targets = motionConfig.targetPos.split(",");
      this._target.setValue(parseFloat(targets[0]), parseFloat(targets[1]), parseFloat(targets[2]));
      this._negDistance.setValue(this._distanceX, 0, this._distance);
      this.mainCamera.fieldOfView = motionConfig.cameraDis - 2;
      this._target.y += 0.4;
      this._nextDic.setValue(0, 0, 0);
      this._isMoving = false;
      this._cutOff = 0;
      this._toCutOff = 0;
      this.doMove(false);
    }
    prevCut() {
      this.doPrevCut();
    }
    doPrevCut() {
      this._prevCutWait = false;
      this.hideCar(false);
      FrameControl.instance.motionStart();
      this._toCutOff = 3;
      let ratio = Laya.Browser.clientWidth / Laya.Browser.clientHeight;
      if (ratio > 0.7) {
        this._toCutOff = 0;
      }
      this._cutRotationX = this._initRotationX;
      this._cutRotationY = this._initRotationY;
      this._nextDic.setValue(this._distanceX, 0, this._initDis2);
      this._initWindowAlpha = this._motionVehicleConfig.windowEndAlpha;
      this._toWindowAlpha = this._motionVehicleConfig.windowStartAlpha;
      this._isCutBack = true;
      this._isCutTo = false;
      this._isCutToHub = false;
      this._isCutTo2 = false;
      this._isCutToHubSend = false;
      this._isCutToSend = false;
      this._isAlphaHide = false;
      this._speed = 0.15;
      Common.showDownBg(true);
      if (CarControl.instance.carType != "009" && CarControl.instance.carType != "00925" && CarControl.instance.carType != "0094S" && CarControl.instance.carType != "00926") {
        if (this._motionVehicleConfig.windowType == "urp") {
          this._windowMat.setFloat("Opacity", this._initWindowAlpha);
        } else {
          this._windowColor.a = this._initWindowAlpha;
          this._windowMat.setColor("u_AlbedoColor", this._windowColor);
        }
      }
    }
    toCut() {
      let currT = Laya.Browser.now();
      if (currT - this._clickTime < 200) {
        return;
      }
      this._clickTime = currT;
      if (Common.getPlatform() == "Android") {
        if (this._toCutWait) {
          return;
        }
        this._toCutWait = true;
        Laya.timer.once(200, this, this.doToCut);
        return;
      }
      this.doToCut();
    }
    doToCut() {
      this._toCutWait = false;
      let currT = Laya.Browser.now();
      LogControl.instance.log("相机" /* CAMERA */, "执行toCut");
      FrameControl.instance.motionStart();
      this._toCutOff = 0;
      this._initWindowAlpha = this._motionVehicleConfig.windowStartAlpha;
      this._toWindowAlpha = this._motionVehicleConfig.windowEndAlpha;
      this._toRotationX = -92.6;
      this._toRotationY = 359.7429;
      this._toRotationY = this.scaleViewY(this._toRotationY);
      this._cutRotationX = this._toRotationX;
      this._cutRotationY = this._toRotationY;
      this._nextDic.z = 7;
      this._nextDic.y = 0.5;
      let aspect = Laya.Browser.clientWidth / Laya.Browser.clientHeight;
      let referenceAspect = 0.5625;
      let baseOffsetX = -0.45;
      let offsetX = -1;
      this._nextDic.x = offsetX;
      this._isCutTo2 = false;
      this._speed = 0.15;
      this._isCutTo = true;
      this._isCutToHub = false;
      this._isCutToHubSend = false;
      this._isCutToSend = false;
      this._isCutBack = false;
      this._isAlphaHide = false;
      this._cutTime = currT;
      if (CarControl.instance.carType != "009" && CarControl.instance.carType != "00925" && CarControl.instance.carType != "0094S" && CarControl.instance.carType != "00926") {
        if (this._motionVehicleConfig.windowType == "urp") {
          this._windowMat.setFloat("Opacity", this._toWindowAlpha);
        } else {
          this._windowColor.a = this._toWindowAlpha;
          this._windowMat.setColor("u_AlbedoColor", this._windowColor);
        }
      }
      Common.showDownBg(false);
    }
    toCutHub(diss) {
      let currT = Laya.Browser.now();
      if (currT - this._clickTime < 200) {
        return;
      }
      LogControl.instance.log("相机" /* CAMERA */, "执行toCutHub");
      this._clickTime = currT;
      FrameControl.instance.motionStart();
      this._initWindowAlpha = this._motionVehicleConfig.windowStartAlpha;
      this._toWindowAlpha = this._motionVehicleConfig.windowEndAlpha;
      this._negDistance.setValue(this._distanceX, 0, this._initDis2);
      this._cutOff = 1;
      this._toCutOff = 0;
      this._toRotationX = -90.6;
      this._toRotationY = 359.7429;
      this._toRotationY = this.scaleViewY(this._toRotationY);
      this._cutRotationX = this._toRotationX;
      this._cutRotationY = this._toRotationY;
      this._nextDic.z = Number(diss[2]);
      this._nextDic.y = Number(diss[1]);
      this._nextDic.x = Number(diss[0]);
      if (Common.getPlatform() == "Android") {
        let baseWidth = 1080;
        let baseHeight = 2340;
        let baseDpr = 3;
        let screenWidth = Common.screenWidth;
        let screenHeight = Common.screenHeight;
        let pixelRatio = Laya.Browser.pixelRatio;
        let safeDpr = Math.max(1, pixelRatio || 1);
        let baseWidthDp = baseWidth / baseDpr;
        let baseHeightDp = baseHeight / baseDpr;
        let screenWidthDp = screenWidth / safeDpr;
        let screenHeightDp = screenHeight / safeDpr;
        let widthRatio = screenWidthDp / baseWidthDp;
        let heightRatio = screenHeightDp / baseHeightDp;
        this._nextDic.z += 2.2;
        if (screenWidth >= 1400) {
          this._nextDic.z += (widthRatio - 1) * 2;
          this._nextDic.y += (heightRatio - 1) * -2;
        } else if (screenWidth >= 1200 && screenWidth < 1300) {
          this._nextDic.z += (widthRatio - 1) * 8;
          this._nextDic.y += (heightRatio - 1) * -2;
          this._nextDic.y += 0.3;
        } else {
          this._nextDic.z += (widthRatio - 1) * 17;
          this._nextDic.y += (heightRatio - 1) * -2;
        }
        if (safeDpr < baseDpr) {
          let dprCom = baseDpr - safeDpr;
          this._nextDic.y -= dprCom * 0.8;
        }
        console.log(
          "屏幕12222适配 - 宽(px):",
          screenWidth,
          "高(px):",
          screenHeight,
          "密度:",
          safeDpr.toFixed(2),
          "宽(dp):",
          screenWidthDp.toFixed(1),
          "高(dp):",
          screenHeightDp.toFixed(1),
          "宽度比例(dp):",
          widthRatio.toFixed(3),
          "Z:",
          this._nextDic.z.toFixed(2),
          "Y:",
          this._nextDic.y.toFixed(2)
        );
      } else {
        this._nextDic.y += (Laya.stage.height / 761 - 1) * -0.3;
      }
      console.log("rotat111inX:" + this._toRotationX + " rotationY:" + this._toRotationY);
      console.log("di1111s1111:" + this._nextDic.x, this._nextDic.y, this._nextDic.z);
      this._isCutTo2 = false;
      this._speed = 0.15;
      this._lastFrameTime = 0;
      this._isCutTo = false;
      this._isCutToHub = true;
      this._isCutToHubSend = false;
      this._isCutToSend = false;
      this._isCutBack = false;
      Common.showDownBg(false);
    }
    onBlur() {
      this._isDowning = false;
      this._isMoving = false;
    }
    onFocus() {
    }
    toComplete() {
    }
    changeView(param) {
      if (this._isCutTo2 || this._isCutTo || this._isCutToHub || this._isCutBack) {
        return;
      }
      this._isBack = false;
      this._velocityX = 0;
      this._velocityY = 0;
      this._viewX = Number(param[0]);
      this._viewY = Number(param[1]);
      this._viewZ = Number(param[2]);
      LogControl.instance.log("相机" /* CAMERA */, this._viewX + " " + this._viewY + " " + this._viewZ);
      if (this._rotationYAxis < 0) {
        this._viewY = this._viewY - 360;
      }
      FrameControl.instance.motionStart();
      this._wantChangeView = true;
    }
    changeDistance(param) {
      if (this._isCutTo2 || this._isCutTo || this._isCutToHub || this._isCutBack) {
        return;
      }
      FrameControl.instance.motionStart();
      let distance = Number(param[2]);
      this._nextDic.setValue(Number(param[0]), Number(param[1]), distance);
      LogControl.instance.log("相机" /* CAMERA */, this._nextDic.x + " " + this._nextDic.y + " " + this._nextDic.z);
      this._wantChangeView = true;
    }
    addBack(param) {
      this._isBack = true;
      this._backDic = param.Distance.split(",");
      this._backRotation = param.Rotation.split(",");
    }
    cutToChangeView() {
      let dt = 16.67 / (1e3 / 60);
      let timeBasedSpeed = this._speed * dt;
      this._rotationXAxis = Laya.MathUtil.lerp(this._rotationXAxis, this._cutRotationX, timeBasedSpeed);
      this._rotationYAxis = Laya.MathUtil.lerp(this._rotationYAxis, this._cutRotationY, timeBasedSpeed);
      Laya.Vector3.lerp(this._negDistance, this._nextDic, timeBasedSpeed, this._negDistance);
      this._cutOff = Laya.MathUtil.lerp(this._cutOff, this._toCutOff, timeBasedSpeed);
    }
    update() {
      if (this._isCutTo2) {
        this.cutTo2();
        if (this._isCutTo) {
          this.cutToChangeView();
          this.doMove();
        }
        return;
      }
      if (this._isCutTo || this._isCutToHub || this._isCutBack) {
        this.cutToChangeView();
        this.doMove();
        return;
      }
      if (this._wantChangeView) {
        this.doChangeView();
        this.doMove();
        return;
      }
      if (this._isMoving) {
        this._rotationYAxis -= this._velocityX;
        this._rotationXAxis -= this._velocityY;
        this._rotationXAxis = this.clampAngle(this._rotationXAxis, this._yMinLimit, this._yMaxLimit);
        this._rotationYAxis = this.clampAngle(this._rotationYAxis, -360, 360);
        if (Math.abs(this._velocityX) < 1e-4)
          this._velocityX = 0;
        if (Math.abs(this._velocityY) < 1e-4)
          this._velocityY = 0;
        this._velocityX *= this._velocity;
        this._velocityY *= this._velocity;
        this.doMove();
      }
    }
    doChangeView() {
      this._viewY = this.scaleViewY(this._viewY);
      this._rotationXAxis = Laya.MathUtil.lerp(this._rotationXAxis, this._viewX, 0.112);
      this._rotationYAxis = Laya.MathUtil.lerp(this._rotationYAxis, this._viewY, 0.112);
    }
    scaleViewY(y) {
      if (y - this._rotationYAxis > 180) {
        y = y - 360;
      } else if (y - this._rotationYAxis < -180) {
        y = y + 360;
      }
      return y;
    }
    onMouseDown() {
      if (this._isCutTo2 || this._isCutTo || this._isCutToHub || this._isCutBack) {
        return;
      }
      if (this._isBack) {
        this._isBack = false;
        this.changeView(this._backRotation);
        this.changeDistance(this._backDic);
        this._backRotation = null;
        this._backDic = null;
        this._isMoving = true;
        return;
      }
      this._lastMouseX = Laya.InputManager.mouseX;
      this._lastMouseY = Laya.InputManager.mouseY;
      this._cameraGestureMoved = false;
      this._downMouseX = this._lastMouseX;
      this._downMouseY = this._lastMouseY;
      FrameControl.instance.motionStart();
      this._isDowning = true;
    }
    onMouseUp() {
      if (this._isCutTo2 || this._isCutTo || this._isCutToHub || this._isCutBack) {
        return;
      }
      this._isDowning = false;
      let mouseX = Laya.InputManager.mouseX;
      let mouseY = Laya.InputManager.mouseY;
      if (this._downMouseX == mouseX && this._downMouseY == mouseY && this._isMoving == false) {
        console.log("onMouseUp设置低帧率");
        FrameControl.instance.motionStop();
      }
    }
    onMouseMove() {
      if (this._isCutTo2 || this._isCutTo || this._isCutToHub || this._isCutBack) {
        return;
      }
      if (this._isDowning) {
        if (this._isMoving == false) {
          FrameControl.instance.motionStart();
        }
        this._isMoving = true;
        if (!this._cameraGestureMoved && (Math.abs(Laya.InputManager.mouseX - this._downMouseX) > 3 || Math.abs(Laya.InputManager.mouseY - this._downMouseY) > 3)) {
          this._cameraGestureMoved = true;
          window.parent.postMessage({ type: "cameraInteraction", mode: "3d" }, "*");
        }
        this._velocityX += (Laya.InputManager.mouseX - this._lastMouseX) * 67e-4;
        this._velocityY += (Laya.InputManager.mouseY - this._lastMouseY) * 67e-4;
        this._lastMouseX = Laya.InputManager.mouseX;
        this._lastMouseY = Laya.InputManager.mouseY;
      }
    }
    clampAngle(angle, min, max) {
      while (angle < -360)
        angle += 360;
      while (angle > 360)
        angle -= 360;
      return Math.max(min, Math.min(max, angle));
    }
    doMove(isStopFrame = true) {
      Laya.Quaternion.createFromYawPitchRoll(
        this.degreesToRadians(this._rotationYAxis),
        this.degreesToRadians(this._rotationXAxis),
        0,
        this.toRotation
      );
      if (!this._isCutTo && !this._isCutToHub && !this._isCutBack) {
        if (this._nextDic.x != 0 || this._nextDic.y != 0 || this._nextDic.z != 0) {
          Laya.Vector3.lerp(this._negDistance, this._nextDic, 0.112, this._negDistance);
        } else {
          this._negDistance.setValue(this._distanceX, 0, this._distance);
        }
      }
      Laya.Vector3.transformQuat(this._negDistance, this.toRotation, this.toPosition);
      Laya.Vector3.add(this.toPosition, this._target, this.toPosition);
      this.toPosition.y -= this._cutOff;
      let distance = Laya.Vector3.distance(this.toPosition, this.mainCamera.transform.position);
      let hubComDistance = 0.08;
      if (distance < hubComDistance && this._isCutToHub && !this._isCutToHubSend) {
        Common.sendMessageToNative("carStatusCom");
        this._isCutToHubSend = true;
      }
      let curT = Laya.Browser.now();
      if (distance < 0.07 && this._isCutTo && !this._isCutToSend) {
        console.log("通知空调视角完成2");
        Common.sendMessageToNative("acCom");
        this._isCutToSend = true;
      } else if (this._isCutTo && !this._isCutToSend && curT - this._cutTime > 8e3) {
        console.log("通知空调视角完成2-超时");
        Common.sendMessageToNative("acCom");
        this._isCutToSend = true;
      }
      if (distance < 1e-3 || this._isCutTo && distance < 1e-3 || this._isHormonyOS && this._isCutBack && distance < 0.01) {
        if (this._isMoving) {
          this._isMoving = false;
        }
        if (this._wantChangeView) {
          if (this._nextDic.x != 0 || this._nextDic.y != 0 || this._nextDic.z != 0) {
            this._nextDic.setValue(0, 0, 0);
          }
          this._wantChangeView = false;
        }
        if (!this._isAlphaHide) {
          console.log("_isAlphaHide设置低帧率");
          FrameControl.instance.motionStop();
        }
        if (this._isCutToHub) {
          if (CarControl.instance.car) {
            CarControl.instance.car.active = false;
          }
          this._isCutToHub = false;
        } else if (this._isCutBack) {
          this._isCutBack = false;
          this._negDistance.setValue(this._distanceX, 0, this._initDis2);
          Common.sendMessageToNative("recoverCom");
        } else if (this._isCutTo) {
          this._isCutTo = false;
          this._isCutTo2 = false;
          console.log("_isCutTo设置低帧率");
          FrameControl.instance.motionStop();
        }
        return;
      }
      this.mainCamera.transform.position = this.toPosition;
      this.mainCamera.transform.rotation = this.toRotation;
    }
    cutTo2() {
    }
    hideCar(b) {
      if (CarControl.instance.car) {
        CarControl.instance.car.active = !b;
      }
    }
    lerp(a, b, t) {
      return a + (b - a) * t;
    }
    degreesToRadians(degrees) {
      return degrees * Math.PI / 180;
    }
    get isComplete() {
      return false;
    }
    recycle() {
      Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this.onMouseDown);
      Laya.stage.off(Laya.Event.MOUSE_UP, this, this.onMouseUp);
      Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this.onMouseMove);
      Laya.stage.off(Laya.Event.BLUR, this, this.onBlur);
      Laya.stage.off(Laya.Event.FOCUS, this, this.onFocus);
    }
  };

  // src/task/DelayTask.ts
  var DelayTask = class {
    constructor() {
      this.initTime = 0;
      this.delayTime = 0;
    }
    recycle() {
      this.initTime = 0;
      this.delayTime = 0;
      this.task = null;
      this.param = null;
    }
  };

  // src/task/TaskControl.ts
  var { regClass, property } = Laya;
  var TaskControl = class extends Laya.Script {
    constructor() {
      super(...arguments);
      this._currTaskList = [];
      this._currFrameTaskList = [];
      this._delayTasks = /* @__PURE__ */ new Map();
    }
    //private _webgl3dgl:WebGLRenderingContext | WebGL2RenderingContext = null;
    onStart() {
    }
    targetGetTask(targetName, taskType) {
      let task = null;
      this._currFrameTaskList.forEach((t) => {
        if (t.targetName == targetName && t.taskType == taskType) {
          task = t;
        }
      });
      return task;
    }
    clearTargetAllTasks(targetName) {
      let objName = targetName.replace(CarControl.instance.carName, "");
      if (this._delayTasks.has(objName)) {
        this._delayTasks.delete(objName);
      }
      this._currFrameTaskList.forEach((t) => {
        if (t.targetName == targetName) {
          this.removeTask(t);
        }
      });
    }
    getCameraMotionTask() {
      return this._cameraMotionTask;
    }
    creTask(taskType) {
      let task = PoolControl.instance.getItem(taskType);
      return task;
    }
    removeTask(task) {
      this.stopTask(task);
      PoolControl.instance.recycle(task);
    }
    playTask(task, param = null) {
      let delayInfo = this.getDelayInfo(param);
      if (delayInfo) {
        let delayTask;
        let delayTasks;
        if (this._delayTasks.has(delayInfo.obj)) {
          delayTasks = this._delayTasks.get(delayInfo.obj);
        } else {
          delayTasks = [];
          this._delayTasks.set(delayInfo.obj, delayTasks);
        }
        delayTask = PoolControl.instance.getItem(DelayTask);
        delayTask.task = task;
        delayTask.delayTime = delayInfo.delayTime;
        delayTask.param = param;
        delayTask.initTime = Laya.Browser.now();
        delayTasks.push(delayTask);
        return;
      }
      this.playTask2(task, param);
    }
    playTask2(task, param = null) {
      this._currTaskList.push(task);
      if (task instanceof CameraMotion) {
        this._cameraMotionTask = task;
        return;
      }
      task.run(param);
      if (this.isFrameTask(task)) {
        FrameControl.instance.taskStart();
        this._currFrameTaskList.push(task);
      }
    }
    stopTask(task) {
      let index = this._currTaskList.indexOf(task);
      if (index != -1) {
        let task2 = this._currTaskList[index];
        task2.recycle();
        if (this.isFrameTask(task2)) {
          let frameIndex = this._currFrameTaskList.indexOf(task2);
          this._currFrameTaskList.splice(frameIndex, 1);
          if (this._currFrameTaskList.length == 0) {
            FrameControl.instance.taskStop();
          }
        }
        this._currTaskList.splice(index, 1);
      }
    }
    isFrameTask(task) {
      return task.update !== void 0;
    }
    getDelayInfo(param) {
      if (param && param.target && param.target.hasOwnProperty("delayTime") && param.target.delayTime > 0) {
        return { delayTime: param.target.delayTime, obj: param.target.obj };
      } else if (param && param.hasOwnProperty("delayTime") && param.delayTime > 0) {
        return { delayTime: param.delayTime, obj: param.obj };
      }
      return null;
    }
    // private _prevTime:number = 0;
    onUpdate() {
      if (this._cameraMotionTask) {
        this._cameraMotionTask.update();
      }
      if (this._delayTasks.size > 0) {
        let nowTime = Laya.Browser.now();
        this._delayTasks.forEach((tasks, key) => {
          tasks.forEach((t) => {
            if (nowTime - t.initTime >= t.delayTime) {
              let index = tasks.indexOf(t);
              if (index != -1) {
                tasks.splice(index, 1);
              }
              this.playTask2(t.task, t.param);
              t.recycle();
              PoolControl.instance.recycle(t);
            }
          });
          if (tasks.length == 0) {
            this._delayTasks.delete(key);
            console.log("延迟长度:" + this._delayTasks.size);
          }
        });
      }
      if (this._currFrameTaskList.length == 0) {
        return;
      }
      this._currFrameTaskList.forEach((task) => {
        task.update();
        if (task.isComplete) {
          task.toComplete();
          this.removeTask(task);
        }
      });
    }
    //按照类型清理
    clearTypeAllTasks(taskType) {
      for (let i = this._currFrameTaskList.length - 1; i >= 0; i--) {
        let task = this._currFrameTaskList[i];
        if (task.taskType == taskType) {
          task.toComplete();
          this.removeTask(task);
        }
      }
    }
    //清理掉所有延时任务
    clearAllDelayTasks() {
      this._delayTasks.forEach((tasks, key) => {
        tasks.forEach((task) => {
          let index = tasks.indexOf(task);
          if (index != -1) {
            tasks.splice(index, 1);
          }
          task.recycle();
          PoolControl.instance.recycle(task);
        });
        this._delayTasks.delete(key);
      });
    }
    //清理掉所以正在执行的任务
    clearAllFrameTasks() {
      for (let i = this._currFrameTaskList.length - 1; i >= 0; i--) {
        this.removeTask(this._currFrameTaskList[i]);
      }
    }
    static get instance() {
      if (!this._instance) {
        let sc = CarControl.instance.scene;
        this._instance = sc.addComponent(TaskControl);
      }
      return this._instance;
    }
  };
  TaskControl = __decorateClass([
    regClass("LoLuuXQeSE-PP3jOq5d0RA")
  ], TaskControl);

  // src/data/ObjData.ts
  var ObjData = class {
  };
  var ObjStatus = class {
    constructor() {
      //是否清理
      this.isClear = 0;
    }
    get currState() {
      return this.target[this.status.toString()];
    }
  };
  var ObjCommonCondition = class {
  };
  var ObjCommon = class {
    constructor() {
      this._timeout = 0;
    }
    set minConditionValue(v) {
      if (v == "") {
        return;
      }
      this._conditionList = [];
      let condition;
      v.split("|").forEach((item, index) => {
        condition = new ObjCommonCondition();
        let s = item.split("&");
        condition.status = s[0];
        condition.condition = s[1];
        this._conditionList.push(condition);
      });
    }
    set value(v) {
      this._value = v;
    }
    startPrev() {
    }
    isCondition() {
      let condition = ConditionControl.instance.getCondition(this.conditionType);
      if (condition.check(this.conditionValue) == 1 /* FALSE */ && this.conditionValue != "None" /* None */) {
        return false;
      }
      if (this.minConditionType == "") {
        return true;
      }
      let isCondition = false;
      let jsonData;
      let status;
      this._conditionList.forEach((item, index) => {
        jsonData = DataControl.instance.getData(item.status);
        status = jsonData.status;
        if (status && status.isTrigger && status.status == Number(item.condition)) {
          isCondition = true;
        }
      });
      return isCondition;
    }
    clear() {
      Laya.timer.clear(this, this.exeDelay);
      this._timeout = 0;
    }
    exeDelay() {
      this.startAction();
      this._timeout = 0;
    }
    startAction() {
      if (this.key == "1001" || this.key == "1002" || this.key == "1003") {
        if (this.key == "1001") {
          TaskControl.instance.getCameraMotionTask().toCut();
        } else if (this.key == "1002") {
          let diss = this._value.Distance.split(",");
          TaskControl.instance.getCameraMotionTask().toCutHub(diss);
        } else if (this.key == "1003") {
          TaskControl.instance.getCameraMotionTask().prevCut();
        }
        return;
      }
      if (this._value.hasOwnProperty("DelayTime") && this._timeout == 0) {
        this.clear();
        this._timeout = setTimeout(() => {
          this.exeDelay();
        }, this._value.DelayTime);
        return;
      } else if (!this._value.hasOwnProperty("DelayTime") && this._timeout != 0) {
        this.clear();
      }
      if (this._value.hasOwnProperty("Rotation")) {
        let views = this._value.Rotation.split(",");
        TaskControl.instance.getCameraMotionTask().changeView(views);
      }
      if (this._value.hasOwnProperty("Distance")) {
        let diss = this._value.Distance.split(",");
        TaskControl.instance.getCameraMotionTask().changeDistance(diss);
      }
      if (this._value.hasOwnProperty("ExcelLink")) {
        TaskControl.instance.clearTypeAllTasks("Flicker" /* Flicker */);
        TaskControl.instance.clearTypeAllTasks("Lighting" /* Lighting */);
        let lightMatch = this._value.ExcelLink;
        lightMatch.forEach((item, index) => {
          ActionControl.instance.playOtherAction(item.action, item);
        });
      }
      if (this._value.hasOwnProperty("ExcelLinkSwitch")) {
        TaskControl.instance.clearTypeAllTasks("Flicker" /* Flicker */);
        TaskControl.instance.clearTypeAllTasks("Lighting" /* Lighting */);
        let lightMatch;
        let switchStr = this._value.ExcelLinkSwitch;
        let switchs = switchStr.split(",");
        let switchExp = switchs[1];
        let switchExps = switchExp.split("=");
        let switchConfig = switchExp;
        if (switchExps.length == 2) {
          let switchList = switchExps[1].split("|");
          let objJsonData = DataControl.instance.getData(switchExps[0]);
          let status = objJsonData.status;
          switchConfig = switchList[status.status];
        }
        let lightConfig = ConfigControl.instance.getConfigTable(switchs[0]);
        let lightObj = lightConfig.getContent(switchConfig);
        console.log("执行开关动作", lightObj.desc);
        lightMatch = lightObj.content;
        lightMatch.forEach((item, index) => {
          ActionControl.instance.playOtherAction(item.action, item);
        });
      }
      if (this._value.hasOwnProperty("Add")) {
        let add = this._value.Add;
        if (add.type == "back" /* BACK */) {
          TaskControl.instance.getCameraMotionTask().addBack(add.param);
        }
      }
    }
  };
  var ObjJsonData = class _ObjJsonData {
    constructor() {
      this.keys = "";
      this.value2 = "";
      this.add = null;
      this.isVehicle = false;
    }
    startAction() {
      if (this.status instanceof ObjStatus) {
        ActionControl.instance.playAction(this, this.status.currState);
      } else {
        ActionControl.instance.playAction(this);
      }
      if (this.add && this.add instanceof _ObjJsonData) {
        let b = true;
        if (this.add.conditionType && this.add.conditionValue != "") {
          let condition = ConditionControl.instance.getCondition(this.add.conditionType);
          let values = this.add.conditionValue.split("|");
          b = false;
          values.forEach((value, index) => {
            if (condition.check(value) == 0 /* TRUE */) {
              b = true;
            }
          });
        }
        if (b) {
          this.add.startAction();
        }
      }
    }
    startPrev() {
      if (this.status instanceof ObjStatus) {
        ActionControl.instance.playAction(this, this.status.currState, 3 /* NEXT */);
      } else {
        ActionControl.instance.playAction(this, "change" /* CHANGE */, 3 /* NEXT */);
      }
    }
  };

  // src/data/DataControl.ts
  var DataControl = class _DataControl {
    constructor() {
      this._dataMap = /* @__PURE__ */ new Map();
      this._doorMap = /* @__PURE__ */ new Map();
      this._glassMap = /* @__PURE__ */ new Map();
      this._codeMap = /* @__PURE__ */ new Map();
      this._beCodeMap = /* @__PURE__ */ new Map();
      this._defaultCodes = /* @__PURE__ */ new Map();
    }
    initDatas(index) {
      let projectList = ConfigControl.instance.getConfigTable("ProjectList" /* ProjectList */);
      let projectIdx = projectList.getContent(index);
      CarControl.instance.carType = index;
      CarControl.instance.carName = projectIdx.projectName;
      if (this._dataMap.has(projectIdx.projectName)) {
        return;
      }
      let dataMap = /* @__PURE__ */ new Map();
      this._dataMap.set(projectIdx.projectName, dataMap);
      let doors = [];
      let glasss = [];
      this._doorMap.set(projectIdx.projectName, doors);
      this._glassMap.set(projectIdx.projectName, glasss);
      let carDataList = ConfigControl.instance.getConfigTable("DataList" /* DataList */);
      let carData = carDataList.getContent(projectIdx.projectName);
      this._codeMap.set(projectIdx.projectName, carData.codeList.split(","));
      this._beCodeMap.set(projectIdx.projectName, carData.beCodeList.split(","));
      let defaultCodes = carData.defaultCodes.split(",");
      this._defaultCodes.set(projectIdx.projectName, defaultCodes);
      this.initDataStr(carData.doorObjs, projectIdx.projectName, doors, dataMap, "close" /* CLOSE */);
      this.initDataStr(carData.glassObjs, projectIdx.projectName, glasss, dataMap, "init" /* INIT */);
      this.initDataStatus(carData.status, projectIdx.projectName, dataMap);
      this.initDataStatus(carData.vehicle, projectIdx.projectName, dataMap, true);
      this.initDataStatus(carData.backgroundColor, projectIdx.projectName, dataMap, true);
      this.initDataCommon(carData.command, "command", dataMap);
      if (Common.getPlatform() == "Android") {
        this.initDataCommon(carData.andoridVehicleCommand, "vehicleCommand", dataMap);
      } else {
        this.initDataCommon(carData.vehicleCommand, "vehicleCommand", dataMap);
      }
      this.initDataCodes(carData, "waiguanList", projectIdx.projectName, dataMap);
      this.initDataCodes(carData, "versionList", projectIdx.projectName, dataMap);
      this.initDataCodes(carData, "insList", projectIdx.projectName, dataMap);
      this.initDataCodes(carData, "hubList", projectIdx.projectName, dataMap);
      this.initDataCodes(carData, "manualList", projectIdx.projectName, dataMap);
      this.initDataCodes(carData, "electricList", projectIdx.projectName, dataMap);
      this.initDataCodes(carData, "motorList", projectIdx.projectName, dataMap);
      if (carData.other1List != null) {
        if (Array.isArray(carData.other1List)) {
          let idx = 1;
          carData.other1List.forEach((item) => {
            this.initDataCodes(carData, "other" + idx + "List", projectIdx.projectName, dataMap, item);
            idx++;
          });
        } else {
          this.initDataCodes(carData, "other1List", projectIdx.projectName, dataMap, carData.other1List);
        }
      }
      this._currWaiguanCode = this.checkWaiguanCode(defaultCodes);
    }
    initDataCommon(objJson, command, dataMap) {
      let condition = objJson["PrevCondition"];
      let conditionType = condition.type;
      let conditionValue = condition.value;
      let objCommon;
      let status;
      for (let key in objJson) {
        if (key != "PrevCondition" && objJson.hasOwnProperty(key)) {
          status = new ObjStatus();
          status.isTrigger = false;
          status.status = 0;
          status.defaultStatus = 0;
          objCommon = new ObjCommon();
          objCommon.key = key;
          objCommon.status = status;
          objCommon.conditionType = conditionType;
          objCommon.conditionValue = conditionValue;
          objCommon.minConditionType = objJson[key]["condition"]["type"];
          objCommon.minConditionValue = objJson[key]["condition"]["value"];
          objCommon.action = objJson[key]["action"];
          objCommon.value = objJson[key]["target"];
          dataMap.set(command + key + "common", objCommon);
        }
      }
    }
    initDataStatus(objJson, carName, dataMap, isTrigger = false) {
      let condition = objJson["PrevCondition"];
      let conditionType = condition.type;
      let conditionValue = condition.value;
      let minJson;
      let objStatus;
      let status;
      for (let key in objJson) {
        if (key != "PrevCondition" && objJson.hasOwnProperty(key)) {
          minJson = objJson[key];
          status = new ObjStatus();
          status.isTrigger = isTrigger;
          status.status = minJson.default;
          status.defaultStatus = minJson.default;
          if (minJson.hasOwnProperty("isClear")) {
            status.isClear = minJson.isClear;
          }
          if (minJson.hasOwnProperty("target")) {
            status.target = minJson.target;
          }
          objStatus = new ObjJsonData();
          objStatus.conditionType = conditionType;
          objStatus.conditionValue = conditionValue;
          objStatus.carName = carName;
          objStatus.key = key;
          objStatus.status = status;
          if (minJson.hasOwnProperty("action")) {
            objStatus.action = minJson.action.split("+");
          }
          objStatus.value = "";
          dataMap.set(key, objStatus);
        }
      }
    }
    //清理掉所有code状态 
    clearDataCodes(projectName) {
      if (!this._dataMap || this._dataMap.has(projectName) == false) {
        return;
      }
      let dataMap = this._dataMap.get(projectName);
      for (let [key, value] of dataMap) {
        if (value instanceof ObjJsonData) {
          if (value.status instanceof ObjData) {
            value.status.currState = "";
            value.status.currNextState = "";
          }
        }
      }
    }
    clearDataStatus(projectName) {
      if (!this._dataMap || this._dataMap.has(projectName) == false) {
        return;
      }
      let dataMap = this._dataMap.get(projectName);
      for (let [key, value] of dataMap) {
        if (key == "vehicle") {
          continue;
        }
        if (value instanceof ObjJsonData) {
          if (value.status instanceof ObjData) {
            value.status.currState = "";
            value.status.currNextState = "";
          } else if (value.status instanceof ObjStatus) {
            value.status.status = value.status.defaultStatus;
          }
        } else if (value instanceof ObjCommon) {
          value.clear();
          if (value.status instanceof ObjStatus) {
            value.status.status = value.status.defaultStatus;
          }
        }
      }
    }
    initDataCodes(objs, objKey, carName, dataMap, oneObj = null) {
      let objJson = oneObj;
      if (objJson == null) {
        objJson = objKey != "" ? objs[objKey] : objs;
        if (!objJson) {
          return null;
        }
      }
      let condition;
      let conditionType;
      let conditionValue;
      if (objJson.hasOwnProperty("PrevCondition")) {
        condition = objJson["PrevCondition"];
        conditionType = condition.type;
        conditionValue = condition.value;
      }
      let action = objJson["Action"];
      let statusObj = new ObjData();
      statusObj.carName = carName;
      statusObj.currState = "";
      statusObj.currNextState = "";
      let codes = [];
      let codesData = { codes };
      if (dataMap) {
        dataMap.set(objKey, codesData);
      }
      let objData;
      let datas = objJson["Datas"];
      let itemKeys;
      datas.forEach((item) => {
        itemKeys = !item.key || item.key == "" ? [""] : item.key.split("|");
        itemKeys.forEach((itemKey) => {
          objData = new ObjJsonData();
          objData.carName = carName;
          objData.key = itemKey;
          if (itemKey != "") {
            codes.push(itemKey);
          }
          objData.value = item.value;
          if (item.hasOwnProperty("action")) {
            objData.action = item.action.split("+");
          } else {
            objData.action = action.split("+");
          }
          if (item.hasOwnProperty("keys")) {
            objData.keys = item.keys;
          }
          if (item.hasOwnProperty("value2")) {
            objData.value2 = item.value2;
          }
          if (item.hasOwnProperty("add")) {
            objData.add = this.initDataCodes(item.add, "", carName, null);
          }
          objData.conditionType = conditionType;
          objData.conditionValue = conditionValue;
          objData.status = statusObj;
          if (dataMap) {
            dataMap.set(itemKey, objData);
            dataMap.set("SeriesKey" + itemKey, { value: objKey });
          }
        });
      });
      return objData;
    }
    initDataStr(objStr, carName, datas, dataMap, dataEnum) {
      let data;
      objStr.split(",").forEach((objStr2, index) => {
        data = new ObjData();
        data.carName = carName;
        data.objName = objStr2;
        data.clickName = objStr2.replace(carName, "");
        data.currState = dataEnum;
        datas.push(data);
        dataMap.set(objStr2, data);
      });
    }
    //补充code 没有外观 内饰 轮毂自动补充
    pushCodes(codes) {
      let carControl = CarControl.instance;
      let dataMap = this._dataMap.get(carControl.carName);
      let defCodes = this.getDefaultCodes(carControl.carName);
      this.pushCodes2(codes, dataMap, defCodes, "waiguanList");
      this.pushCodes2(codes, dataMap, defCodes, "insList");
      this.pushCodes2(codes, dataMap, defCodes, "hubList");
      this.pushCodes2(codes, dataMap, defCodes, "electricList");
    }
    pushCodes2(codes, dataMap, defCodes, type) {
      let typeCode = dataMap.get(type);
      if (!typeCode) {
        LogControl.instance.log("车型" /* CAR */, "补充code时没找到对应类型:" + type, "当前车型:" + CarControl.instance.carName);
        return;
      }
      let typeCodes = typeCode.codes;
      let isHasCode = false;
      codes.forEach((ele) => {
        if (typeCodes.indexOf(ele) != -1) {
          isHasCode = true;
        }
      });
      if (!isHasCode) {
        defCodes.forEach((ele2) => {
          if (typeCodes.indexOf(ele2) != -1) {
            codes.push(ele2);
          }
        });
      }
    }
    getCodeSeriesKey(code) {
      let carControl = CarControl.instance;
      let dataMap = this._dataMap.get(carControl.carName);
      let seriesKey = dataMap.get("SeriesKey" + code);
      return seriesKey ? seriesKey.value : "";
    }
    getSeriesKeyToCodes(seriesKey) {
      let carControl = CarControl.instance;
      let dataMap = this._dataMap.get(carControl.carName);
      let codes = dataMap.get(seriesKey);
      return codes ? codes.codes : [];
    }
    //检查外观code
    checkWaiguanCode(code) {
      let carControl = CarControl.instance;
      let dataMap = this._dataMap.get(carControl.carName);
      let codes = dataMap.get("waiguanList");
      if (!codes) {
        LogControl.instance.log("车型" /* CAR */, "检查外观code时没找到对应类型:waiguanList", "当前车型:" + carControl.carName);
        return "";
      }
      if (Array.isArray(code)) {
        let eleCode = "";
        code.forEach((ele) => {
          if (codes.codes.indexOf(ele) != -1) {
            eleCode = ele;
          }
        });
        return eleCode;
      } else {
        if (codes.codes.indexOf(code) != -1) {
          return code;
        }
      }
      return "";
    }
    updateCurrWaiguanCode(code) {
      let waiguanCode = this.checkWaiguanCode(code);
      if (waiguanCode != "") {
        this._currWaiguanCode = waiguanCode;
      }
    }
    //获取当前外观code
    getCurrWaiguanCode() {
      return this._currWaiguanCode;
    }
    //是否是当前车型的code
    isCode(code) {
      if (!this._codeMap.has(CarControl.instance.carName)) {
        return false;
      }
      let codeList = this._codeMap.get(CarControl.instance.carName);
      return codeList.indexOf(code) != -1;
    }
    getCodes() {
      return this._codeMap.get(CarControl.instance.carName);
    }
    getData(type) {
      let carControl = CarControl.instance;
      let dataMap = this._dataMap.get(carControl.carName);
      if (!dataMap) {
        LogControl.instance.log("车型" /* CAR */, "没有找到data:" + type, "当前车型:" + carControl.carName);
        return null;
      }
      return dataMap.get(type);
    }
    getBeCode(carName) {
      return this._beCodeMap.get(carName);
    }
    getDefaultCodes(carName) {
      return this._defaultCodes.get(carName);
    }
    getDoors() {
      let carControl = CarControl.instance;
      return this._doorMap.get(carControl.carName);
    }
    getGlasss() {
      let carControl = CarControl.instance;
      return this._glassMap.get(carControl.carName);
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _DataControl();
      }
      return this._instance;
    }
  };

  // src/motion/WebGLBlackDetector.ts
  var WebGLBlackDetector = class _WebGLBlackDetector {
    //private _text:Laya.Text;
    constructor() {
      this._x = -1;
      this._y = -1;
      this._w = -1;
      this._h = -1;
      this._rx = -1;
      this._ry = -1;
      this._rw = -1;
      this._rh = -1;
      this._prevCheckT = 0;
      this.initDisplay();
    }
    initDisplay() {
      if (!CarControl.instance.scene) {
        return;
      }
      this._mainCamera = CarControl.instance.scene.getChildByName("CameraCheck");
      this._mainCamera.renderingOrder = -1;
      this._cube = CarControl.instance.scene.getChildByName("CubeCheck");
      this._boundBox = new Laya.BoundBox(new Laya.Vector3(), new Laya.Vector3());
      this._displayTexture = new Laya.Texture();
    }
    initXYWH(renderTexture) {
      let filter = this._cube.getComponent(Laya.MeshFilter);
      let mesh = filter.sharedMesh;
      let bounds = mesh.bounds;
      bounds.getBoundBox(this._boundBox);
      let corners = [];
      this._boundBox.getCorners(corners);
      let vec3 = new Laya.Vector3();
      let screenPos = new Laya.Vector4();
      let screenCorners = [];
      for (let i = 0; i < corners.length; i++) {
        let worldPos = corners[i];
        this._cube.transform.localToGlobal(worldPos, vec3);
        this._mainCamera.worldToViewportPoint(vec3, screenPos);
        screenCorners.push({ x: screenPos.x, y: screenPos.y });
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const pt of screenCorners) {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      }
      this._w = maxX - minX;
      this._h = maxY - minY;
      this._x = minX;
      this._y = minY;
      let scaleX = renderTexture.width / Laya.stage.width;
      let scaleY = renderTexture.height / Laya.stage.height;
      this._rx = Math.floor(this._x * scaleX);
      this._ry = Math.floor(this._y * scaleY);
      this._rw = Math.floor(this._w * scaleX);
      this._rh = Math.floor(this._h * scaleY);
      this._ry = renderTexture.height - this._ry - this._rh;
    }
    checkRenderOnce() {
      return __async(this, null, function* () {
        if (!Laya.stage.isVisibility || Common.isBlur == true) {
          LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "页面不可见，跳过检测");
          return;
        }
        let renderTexture = this._mainCamera._getRenderTexture();
        if (!renderTexture) {
          LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "获取渲染纹理失败");
          return;
        }
        if (!CarControl.instance.scene || !CarControl.instance.scene.iblTex) {
          LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "场景或IBL纹理未准备好，跳过检测");
          return;
        }
        this._displayTexture.width = this._displayTexture.sourceWidth = renderTexture.width;
        this._displayTexture.height = this._displayTexture.sourceHeight = renderTexture.height;
        this._displayTexture.bitmap = renderTexture;
        if (this._x == -1) {
          this.initXYWH(renderTexture);
        }
        if (Common.getPlatform() == "Android") {
          if (this._rx + this._rw > renderTexture.width || this._ry + this._rh > renderTexture.height || this._rx < 0 || this._ry < 0 || this._rw <= 0 || this._rh <= 0) {
            LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "计算区域异常，重新计算");
            this.initXYWH(renderTexture);
          }
        }
        let pixels = this._displayTexture.getTexturePixels(this._rx, this._ry, this._rw, this._rh);
        let result = this.analyzePixels(pixels);
        let blackRatio = result.blackCount / result.totalPixels;
        if (result.blackCount > 1e4 && result.totalPixels == 0) {
          blackRatio = 1;
        }
        let ratioStr = (blackRatio * 100).toFixed(2) + "%";
        LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "像素总数:", result.totalPixels, "黑色像素数:", result.blackCount, "黑色像素比例:", ratioStr, "比例值:", blackRatio, "部分像素值:", result.totolList);
        if (blackRatio >= 0.99) {
          LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "黑色比例超过99%触发异常");
          Common.reloadIosLaya();
          return;
        } else {
          LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "黑色比例正常");
        }
        this._mainCamera.active = false;
        this._cube.active = false;
      });
    }
    checkBlack() {
      if (!Laya.stage.isVisibility || Common.isBlur == true) {
        LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "页面不可见，跳过检测");
        return;
      }
      let currT = Laya.Browser.now();
      if (currT - this._prevCheckT < 1e3) {
        LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "检测频率过高，跳过本次检测");
        return;
      }
      if (!this._mainCamera || !this._cube) {
        LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "主摄像机或立方体未准备好，跳过检测");
        return;
      }
      if (Common.getPlatform() == "Android") {
        LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "Android平台场景，跳过检测");
        return;
      }
      this._prevCheckT = currT;
      this._mainCamera.active = true;
      this._cube.active = true;
      Laya.timer.once(200, this, this.checkRenderOnce);
    }
    clearCheckRenderOnce() {
      Laya.timer.clear(this, this.checkRenderOnce);
    }
    analyzePixels(pixels) {
      let blackCount = 0;
      let totalPixels = 0;
      let totolList = "";
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const a = pixels[i + 3];
        if (a != 0) {
          totalPixels++;
        }
        if (r < 30 && g < 30 && b < 30) {
          blackCount++;
        }
        if (i < 40) {
          totolList += `(${r},${g},${b}) `;
        }
      }
      return { blackCount, totalPixels, totolList };
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _WebGLBlackDetector();
      }
      return this._instance;
    }
  };

  // src/downLoad/OrderedLoader.ts
  var _OrderedLoader = class _OrderedLoader {
    static loadOther(downType, url, type, onProgress) {
      if (downType !== "selectPrefab" /* Select */) {
        return Laya.loader.load(url, type, onProgress);
      }
      const currentLoad = _OrderedLoader.loadOtherChain.then(
        () => Laya.loader.load(url, type, onProgress)
      );
      _OrderedLoader.loadOtherChain = currentLoad.catch(() => {
      });
      return currentLoad;
    }
    static load(url, type, onProgress) {
      const currentLoad = _OrderedLoader.loadChain.then(
        () => Laya.loader.load(url, type, onProgress)
      );
      _OrderedLoader.loadChain = currentLoad.catch(() => {
      });
      return currentLoad;
    }
  };
  _OrderedLoader.loadChain = Promise.resolve();
  _OrderedLoader.loadOtherChain = Promise.resolve();
  var OrderedLoader = _OrderedLoader;

  // src/downLoad/DownLoadTask.ts
  var _DownLoadTask = class _DownLoadTask {
    constructor() {
      this.taskType = "DownLoad" /* DownLoad */;
    }
    run(param, type = "") {
      let self = this;
      let projectName = param.projectName;
      let ress = param.resArr;
      this._carType = param.carType || CarControl.instance.carType;
      const capturedCarType = this._carType;
      if (param.downType == "otherLoad" /* Other */) {
        let processor = ress.length == 4 ? (progress) => {
          this.onProcessorWithCarType(progress, capturedCarType);
        } : null;
        OrderedLoader.loadOther(param.downType, param.resArr, type, processor).then((res) => {
          if (!res) {
            LogControl.instance.log("加载" /* LOAD */, "总体加载失败，没有数据返回");
            Common.reloadLaya();
            return;
          }
          if (projectName == CarControl.instance.carType) {
            self._data = res;
            if (param.onComplete) {
              param.onComplete(self, param.objs, param.downType, capturedCarType);
            } else {
              LogControl.instance.log("加载" /* LOAD */, "加载完毕但是没有回调");
            }
          } else {
            LogControl.instance.log("加载" /* LOAD */, "车型不对应抛弃");
          }
        });
        return;
      }
      if (!Common.isLocal) {
        let zipName = Common.getZipMapKeyToValue(capturedCarType);
        const zipUrl = Common.head + capturedCarType + "/" + zipName;
        _DownLoadTask.registerZipAssetDb(zipUrl).then(() => Laya.loader.load([{ url: zipUrl, type: LayaZip.ZIP }])).then((res) => {
          _DownLoadTask.releaseZipBuffer(zipUrl);
          _DownLoadTask.restoreZipPreLoadedMap(zipUrl);
          if (projectName == CarControl.instance.carType) {
            let resArr = [];
            let missingResUrls = [];
            for (let i = 0; i < ress.length; i++) {
              let resUrl = ress[i].url;
              let extension = Laya.Utils.getFileExtension(resUrl);
              let resData = extension == "ktx" ? Laya.loader.getRes(resUrl, Laya.Loader.TEXTURE2D) || Laya.loader.getRes(resUrl, Laya.Loader.TEXTURECUBE) : Laya.loader.getRes(resUrl);
              if (!resData) {
                LogControl.instance.log("加载" /* LOAD */, "ZIP 中未加载到资源：" + resUrl);
                missingResUrls.push(resUrl);
                continue;
              }
              resArr.push(resData);
            }
            if (missingResUrls.length > 0) {
              LogControl.instance.log("加载" /* LOAD */, "ZIP 资源加载不完整，放弃回调：" + missingResUrls.join(","));
              return;
            }
            self._data = resArr;
            if (param.onComplete) {
              param.onComplete(self, param.objs, param.downType, capturedCarType);
            } else {
              LogControl.instance.log("加载" /* LOAD */, "加载完毕但是没有回调");
            }
          } else {
            LogControl.instance.log("加载" /* LOAD */, "车型不对应抛弃");
          }
        }, (error) => {
          _DownLoadTask.releaseZipBuffer(zipUrl);
          LogControl.instance.log("加载" /* LOAD */, "ZIP 加载链或完成回调异常：" + capturedCarType + ", " + error);
        });
      } else {
        let processor = ress.length == 4 ? (progress) => {
          this.onProcessorWithCarType(progress, capturedCarType);
        } : null;
        OrderedLoader.loadOther(param.downType, param.resArr, type, processor).then((res) => {
          if (!res) {
            LogControl.instance.log("加载" /* LOAD */, "总体加载失败，没有数据返回");
            Common.reloadLaya();
            return;
          }
          if (projectName == CarControl.instance.carType) {
            self._data = res;
            if (param.onComplete) {
              param.onComplete(self, param.objs, param.downType, capturedCarType);
            } else {
              LogControl.instance.log("加载" /* LOAD */, "加载完毕但是没有回调");
            }
          } else {
            LogControl.instance.log("加载" /* LOAD */, "车型不对应抛弃");
          }
        });
      }
    }
    get data() {
      return this._data;
    }
    static registerZipAssetDb(zipUrl) {
      const formattedZipUrl = Laya.URL.formatURL(zipUrl);
      const existingLoad = this._zipAssetDbLoads.get(formattedZipUrl);
      if (existingLoad) {
        return existingLoad;
      }
      const load = fetch(formattedZipUrl).then((response) => {
        if (!response.ok) {
          throw new Error("请求 ZIP 资产映射失败：" + response.status + " " + formattedZipUrl);
        }
        return response.arrayBuffer();
      }).then((buffer) => {
        this._zipBuffers.set(formattedZipUrl, buffer);
        Laya.Loader.preLoadedMap[formattedZipUrl] = buffer;
        return JSZip.loadAsync(buffer);
      }).then((zip) => {
        const baseUrl = formattedZipUrl.substring(0, formattedZipUrl.lastIndexOf("/") + 1);
        const uuidMap = Laya.AssetDb.inst.uuidMap;
        const preLoadedMap = {};
        const entryLoads = [];
        zip.forEach((path, file) => {
          if (file.dir) {
            return;
          }
          const resourceUrl = Laya.URL.formatURL(baseUrl + path);
          const extension = Laya.Utils.getFileExtension(path);
          if (path.endsWith(".meta")) {
            entryLoads.push(file.async("string").then((text) => {
              const meta = JSON.parse(text);
              preLoadedMap[resourceUrl] = meta;
              const uuid = meta.uuid;
              if (uuid) {
                uuidMap[uuid] = baseUrl + path.substring(0, path.length - ".meta".length);
              }
            }));
          } else if (extension == "lh" || extension == "ls" || extension == "lmat" || extension == "json") {
            entryLoads.push(file.async("string").then((text) => {
              preLoadedMap[resourceUrl] = JSON.parse(text);
            }));
          } else {
            entryLoads.push(file.async("arraybuffer").then((data) => {
              preLoadedMap[resourceUrl] = data;
            }));
          }
        });
        return Promise.all(entryLoads).then(() => {
          this._zipPreLoadedMaps.set(formattedZipUrl, preLoadedMap);
          LogControl.instance.log("加载" /* LOAD */, "已缓存 ZIP 资源及 UUID 映射：" + formattedZipUrl + "，数量：" + entryLoads.length);
        });
      });
      this._zipAssetDbLoads.set(formattedZipUrl, load);
      return load;
    }
    static releaseZipBuffer(zipUrl) {
      const formattedZipUrl = Laya.URL.formatURL(zipUrl);
      this._zipBuffers.delete(formattedZipUrl);
      delete Laya.Loader.preLoadedMap[formattedZipUrl];
    }
    static restoreZipPreLoadedMap(zipUrl) {
      const preLoadedMap = this._zipPreLoadedMaps.get(Laya.URL.formatURL(zipUrl));
      if (preLoadedMap) {
        Object.assign(LayaZip.PreLoadedMap, preLoadedMap);
      }
    }
    cancelLoad(res) {
      Laya.loader.cancelLoadByUrls(res);
    }
    onProcessor(progress) {
    }
    onProcessorWithCarType(progress, carType) {
      this.onProcessor(progress);
    }
    recycle() {
    }
  };
  _DownLoadTask._zipAssetDbLoads = /* @__PURE__ */ new Map();
  _DownLoadTask._zipPreLoadedMaps = /* @__PURE__ */ new Map();
  _DownLoadTask._zipBuffers = /* @__PURE__ */ new Map();
  var DownLoadTask = _DownLoadTask;

  // src/downLoad/DownLoadCar.ts
  var DownLoadCar = class extends DownLoadTask {
    constructor() {
      super(...arguments);
      this.assetAB = "Assets/AB/";
      this.fabCom = ".lh";
      this.internetCom = ".zip";
      this.hdrCom = ".ktx";
      this._loadObjs = [];
      this._preLoadProjectIndex = "";
      this._startTime = 0;
    }
    startLoad(carConfig) {
      this._project = carConfig;
      this._resArr = [];
      this._loadObjs = [];
      this.toLoad("hdr" /* Hdr */);
      this.toLoad("initPrefab" /* Init */);
      this.toLoad("nextPrefab" /* Next */);
    }
    toLoad(downType) {
      if (downType == "neno" /* Neno */) {
        return;
      }
      if (downType == "hdr" /* Hdr */) {
        this.startLoad2("Hdr", "hdr" /* Hdr */);
        return;
      }
      let prefabStr = this._project[downType];
      this.startLoad2(prefabStr, downType);
    }
    startSelect(prefabStr, selectCallBack = null) {
      DownLoadControl.instance.resetDealyShowCaring();
      this.startLoad2(prefabStr, "selectPrefab" /* Select */, selectCallBack);
    }
    startOther() {
      if (this._project.otherLoad == "") {
        return;
      }
      this.startLoad2(this._project.otherLoad, "otherLoad" /* Other */);
    }
    startLoad2(prefabStr, downType, selectCallBack = null) {
      if (downType == "hdr" /* Hdr */) {
        LogControl.instance.log("加载" /* LOAD */, "请求加载：" + this.imgHead + prefabStr + this.hdrCom);
        this._resArr.push({ url: this.imgHead + prefabStr + this.hdrCom });
        this._loadObjs.push(prefabStr);
      } else if (downType == "initPrefab" /* Init */ || downType == "nextPrefab" /* Next */) {
        this._resArr.push({ url: this.fabHead + prefabStr + this.fabCom });
        this._loadObjs.push(prefabStr);
      } else if (downType == "selectPrefab" /* Select */) {
        this._resArr.push({ url: this.fabHead + prefabStr + this.fabCom });
        this._loadObjs.push(prefabStr);
      }
      if (downType == "hdr" /* Hdr */ || downType == "initPrefab" /* Init */ || downType == "nextPrefab" /* Next */) {
        return;
      }
      if (downType != "otherLoad" /* Other */) {
        LogControl.instance.log("加载" /* LOAD */, "请求加载：" + prefabStr);
        FrameControl.instance.loadStart();
        this.run({ projectName: this._project.projectIndex, resArr: this._resArr, objs: this._loadObjs, downType, carType: CarControl.instance.carType, onComplete: (task, objs, downType2, carType) => {
          LogControl.instance.log("加载" /* LOAD */, "加载完成：" + objs.toString());
          this.onComplete(task, objs, downType2, selectCallBack);
        } });
      } else {
        if (this._preLoadProjectIndex == this._project.projectIndex) {
          return;
        }
        let otherResArr = [];
        let currCarStr = CarControl.instance.carName;
        let data;
        let logLoadStr = "";
        let url;
        if (prefabStr.hasOwnProperty("mat")) {
          let matStr = prefabStr.mat.split(",");
          matStr.forEach((obj) => {
            data = DataControl.instance.getData(obj);
            if (Array.isArray(data.value)) {
              data.value.forEach((v) => {
                if (v.hasOwnProperty("value")) {
                  logLoadStr += v.value + ",";
                  url = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + v.value + ".lmat";
                  otherResArr.push(url);
                } else if (v.indexOf("car_paint") != -1 && v.indexOf("=") == -1) {
                  logLoadStr += v + ",";
                  url = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + v + ".lmat";
                  otherResArr.push(url);
                }
              });
            } else {
              logLoadStr += data.value + ",";
              url = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + data.value + ".lmat";
              otherResArr.push(url);
            }
          });
        }
        if (prefabStr.hasOwnProperty("fab")) {
          let fabStr = prefabStr.fab.split(",");
          let value;
          fabStr.forEach((fabObj) => {
            data = DataControl.instance.getData(fabObj);
            if (Array.isArray(data.value)) {
              value = data.value[0].value;
            } else {
              value = data.value;
            }
            url = this.fabHead + value + this.fabCom;
            logLoadStr += value + ",";
            if (otherResArr.indexOf(url) == -1) {
              otherResArr.push(url);
            }
          });
        }
        LogControl.instance.log("加载" /* LOAD */, "开始预加载：" + logLoadStr);
        this._preLoadProjectIndex = this._project.projectIndex;
        this.run({ projectName: this._project.projectIndex, resArr: otherResArr, objs: null, downType, carType: CarControl.instance.carType, onComplete: (task, objs, downType2, carType) => {
          this.onComplete(task, objs, downType2);
        } });
      }
    }
    get fabHead() {
      return Common.head + this._project.projectName + "/" + this._project.projectName + "fab/";
    }
    get imgHead() {
      return Common.head + this._project.projectName + "/" + this._project.projectName + "img/";
    }
    get x9imgHead() {
      return Common.head + "9X/9Ximg/";
    }
    set callback(value) {
      this._callback = value;
    }
    cancel() {
      if (this._resArr) {
        let urls = [];
        this._resArr.forEach((res) => {
          if (typeof res === "string") {
            urls.push(res);
          } else if (res && res.url) {
            urls.push(res.url);
          }
        });
        console.log("请求取消加载", urls.toString());
        super.cancelLoad(urls);
      }
    }
    onProcessorWithCarType(progress, carType) {
      if (MessageControl.instance.getVehicle()) {
        return;
      }
      if (this._startTime === 0) {
        this._startTime = Laya.Browser.now();
      }
      const intPercent = Math.floor(progress * 100);
      if (intPercent !== this._lastIntPercent) {
        this._lastIntPercent = intPercent;
        if (intPercent == 100) {
          Common.sendMessageToNative("LoadProcess", "data", "99", "bunId", carType);
        } else {
          Common.sendMessageToNative("LoadProcess", "data", intPercent.toString(), "bunId", carType);
        }
      }
    }
    // private onNextSimulateProgress(): void 
    // {
    //     if (this._currentPrecent <= 100) 
    //     {
    //         console.log("模拟进度:", this._currentPrecent + "% " + Laya.Browser.now());
    //         Common.sendMessageToNative("LoadProcess", "data", this._currentPrecent.toString(), "bunId", CarControl.instance.carType);
    //         this._currentPrecent++;
    //     }
    //     else
    //     {
    //         Laya.timer.clear(this, this.onNextSimulateProgress);
    //     }
    // }
    onComplete(task, objs, downType, selectCallBack = null) {
      this._resArr = [];
      if (downType == "otherLoad" /* Other */) {
        LogControl.instance.log("加载" /* LOAD */, "预加载完成");
        return;
      }
      if (!this._callback) {
        LogControl.instance.log("加载" /* LOAD */, "加载完毕但是没有回调");
      }
      if (this._callback) {
        this._callback(task, objs, downType, selectCallBack);
      }
    }
    getCarConfig() {
      return this._project;
    }
  };

  // src/downLoad/DownLoadControl.ts
  var DownLoadControl = class _DownLoadControl extends Condition {
    constructor() {
      super();
      this._currLoadComs = [];
      this._downLoadType = "";
      this._currLoadType = "";
      this._isInitHdr = false;
      this._currLoadTypeCom = "";
      this._localDic = /* @__PURE__ */ new Map();
      this._carScaleMap = /* @__PURE__ */ new Map();
      this._isDealyShowCaring = false;
      this._carScaleMap = /* @__PURE__ */ new Map();
    }
    creDownLoad() {
      let task = PoolControl.instance.getItem(DownLoadTask);
      return task;
    }
    get type() {
      return "Load" /* Load */;
    }
    clearPreLoad() {
      if (CarControl.instance.carType != "") {
        MessageControl.instance.clearPrevType(CarControl.instance.carType);
      }
      CarControl.instance.carType = "";
      this._downLoadType = "";
    }
    load(type, callback) {
      Laya.timer.clear(this, this.onLoadCarComplete);
      this._currLoadType = type;
      let projectList = ConfigControl.instance.getConfigTable("ProjectList" /* ProjectList */);
      let carName = projectList.getContent(type);
      if (carName.projectName == this._downLoadType) {
        this._currLoadComs.forEach((com) => {
          callback.apply(null);
        });
        return;
      }
      this._callback = callback;
      if (this._currLoadTask && this._currLoadTask instanceof DownLoadCar) {
        this._currLoadTask.cancel();
        this._currLoadTask = null;
      }
      this._currLoadComs = [];
      this._currLoadTask = this.creDownLoadCar();
      this._downLoadType = carName.projectName;
      if (this._currLoadTask instanceof DownLoadCar) {
        this._isDealyShowCaring = false;
        Laya.timer.clear(this, this.checkBlackAndOther);
        this._currLoadTask.callback = (task, objs, downType, selectCallBack) => this.onLoadComplete(task, objs, downType, selectCallBack);
        this._currLoadTask.startLoad(carName);
      }
    }
    //检查是否要移除car，传入最新的type
    checkRemoveLoadCar(type) {
      if (this._currLoadType == type) {
        if (this._currLoadTask && this._currLoadTask instanceof DownLoadCar) {
          this._currLoadTask.cancel();
          this._currLoadTask = null;
        }
        this._currLoadComs = [];
        this.removeChildView();
      }
    }
    loadSelect(prefabStr, selectCallBack = null) {
      if (this._currLoadTask && this._currLoadTask instanceof DownLoadCar) {
        this._currLoadTask.startSelect(prefabStr, selectCallBack);
      }
    }
    onLoadComplete(task, objs, downType, selectCallBack = null) {
      if (task instanceof DownLoadCar) {
        LogControl.instance.log("加载" /* LOAD */, "加载完成" + task.data[0].url);
        this.addChildView(task, downType, selectCallBack);
        objs.forEach((obj) => {
          console.log("加载完成obj" + obj);
          this._currLoadComs.push(obj);
        });
        if (this._callback) {
          this._callback.apply(null);
        }
      } else {
        LogControl.instance.log("加载" /* LOAD */, "加载完成但是不是DownLoadCar");
      }
      if (downType == "nextPrefab" /* Next */ || downType == "selectPrefab" /* Select */) {
        LogControl.instance.log("加载" /* LOAD */, "加载完毕，清空回调:" + downType);
        this._callback = null;
      }
    }
    removeChildView() {
      CarControl.instance.removeCar();
    }
    checkHdr(hdr) {
      if (!hdr) {
        LogControl.instance.log("材质" /* MATERIAL */, "hdr加载失败，无法添加对象");
        Common.reloadLaya();
        return false;
      }
      if (!(hdr instanceof Laya.TextureCube)) {
        LogControl.instance.log("材质" /* MATERIAL */, "hdr不是TextureCube类型");
        Common.reloadLaya();
        return false;
      }
      let glTexture = hdr._texture;
      if (!glTexture) {
        LogControl.instance.log("材质" /* MATERIAL */, "hdr加载失败，无法添加对象，_texture不存在");
        Common.reloadLaya();
        return false;
      }
      if (glTexture.gpuMemory < 1e4) {
        LogControl.instance.log("材质" /* MATERIAL */, "HDR显存小于10000，可能是加载失败或者贴图无效");
        Common.reloadLaya();
        return false;
      }
      if (glTexture.destroyed) {
        LogControl.instance.log("材质" /* MATERIAL */, "HDR贴图已被销毁，无法添加对象，_texture.destroyed为true");
        Common.reloadLaya();
        return false;
      }
      if (glTexture.mipmapCount == 0) {
        LogControl.instance.log("材质" /* MATERIAL */, "HDR贴图没有mipmap");
        Common.reloadLaya();
        return false;
      }
      LogControl.instance.log("材质" /* MATERIAL */, "hdr当前属性： destroyed:" + hdr.destroyed + " width:" + hdr.width + " height:" + hdr.height + " gpuMemory:" + glTexture.gpuMemory);
      if (!hdr.width || !hdr.height || hdr.width == 0 || hdr.height == 0) {
        LogControl.instance.log("材质" /* MATERIAL */, "HDR贴图无效，宽高为0");
        Common.reloadLaya();
        return false;
      }
      if (hdr.destroyed) {
        LogControl.instance.log("材质" /* MATERIAL */, "HDR贴图已被销毁，无法添加对象");
        Common.reloadLaya();
        return false;
      }
      if (hdr.error) {
        LogControl.instance.log("材质" /* MATERIAL */, "HDR贴图加载异常: " + hdr.error);
        Common.reloadLaya();
        return false;
      }
      return true;
    }
    onCheckHdr() {
      LogControl.instance.log("材质" /* MATERIAL */, "定时检查HDR贴图状态");
      let hdr = CarControl.instance.scene.iblTex;
      this.checkHdr(hdr);
    }
    initHDR() {
      if (!this._isInitHdr) {
        this._isInitHdr = true;
        Laya.TextureCube._blackTexture = Laya.TextureCube.whiteTexture;
        Laya.TextureCube._grayTexture = Laya.TextureCube.whiteTexture;
      }
    }
    initCheckError() {
      this.checkBlack();
    }
    addChildView(task, downType, selectCallBack = null) {
      if (!task || !task.data || task.data.length == 0) {
        LogControl.instance.log("加载" /* LOAD */, "加载数据错误，无法添加对象");
        Common.reloadLaya();
        return;
      }
      let carControl = CarControl.instance;
      let hubPrefab;
      if (task.data.length == 4) {
        let hdr = task.data[0];
        carControl.updateHdr(hdr);
        this.initCheckError();
        let wgPrefab = task.data[1];
        let wgNode = wgPrefab.create();
        if (!wgNode) {
          LogControl.instance.log("加载" /* LOAD */, "创建对象Node失败，无法添加对象");
          Common.reloadLaya();
          return;
        }
        let wgSp = wgNode;
        carControl.updateCar(wgSp);
        if (task instanceof DownLoadCar) {
          let projectConfig = task.getCarConfig();
          carControl.updateScene(projectConfig.ambientIntensity, projectConfig.reflectionIntensity);
        }
        carControl.updateCamera();
        carControl.hideCar();
        let insPrefab = task.data[2];
        let insNode = insPrefab.create();
        if (!insNode) {
          LogControl.instance.log("加载" /* LOAD */, "创建对象Node失败，无法添加对象");
          Common.reloadLaya();
          return;
        }
        let insSp = insNode;
        carControl.addCarObject(insSp);
        hubPrefab = task.data[3];
        if (MessageControl.instance.getVehicle() == false) {
          ActionControl.instance.removeEvent();
          ActionControl.instance.addEvent();
        }
      } else if (task.data.length == 1) {
        hubPrefab = task.data[0];
      }
      if (hubPrefab) {
        let node = hubPrefab.create();
        if (!node) {
          LogControl.instance.log("加载" /* LOAD */, "创建对象Node失败，无法添加对象");
          Common.reloadLaya();
          return;
        }
        let sp = node;
        carControl.addSelect(sp);
        if (selectCallBack) {
          selectCallBack();
        }
      }
      carControl.loadComCar = this._currLoadType;
      if (task.data.length == 4) {
        this.checkBlackAndOther();
        if (Common.getPlatform() == "Android") {
          this._isDealyShowCaring = true;
          Laya.timer.once(300, this, this.dailyMessage);
        } else {
          if (Laya.Browser.window.D3JSBridge && Laya.Browser.window.D3JSBridge.laya3dCallNativeMethod) {
            this._isDealyShowCaring = true;
            Laya.timer.once(300, this, this.dailyMessage);
          } else if (Common.isMiniDevice()) {
            this._isDealyShowCaring = true;
            Laya.timer.once(800, this, this.dailyMessage);
          } else {
            this._isDealyShowCaring = true;
            Laya.timer.once(200, this, this.dailyMessage);
          }
        }
      } else {
        if (!this._isDealyShowCaring) {
          FrameControl.instance.loadStop();
        }
      }
    }
    dailyLoadStop() {
      FrameControl.instance.loadStop();
    }
    resetDealyShowCaring() {
      this._isDealyShowCaring = false;
    }
    dailyMessage() {
      LogControl.instance.log("加载" /* LOAD */, "发送100进度");
      this.onLoadCarComplete();
      Common.sendMessageToNative("LoadProcess", "data", "100", "bunId", CarControl.instance.carType);
      if (!MessageControl.instance.getVehicle()) {
        if (this._currLoadTask && this._currLoadTask instanceof DownLoadCar) {
          this._currLoadTask.startOther();
        }
      }
      Laya.timer.once(1e3, this, () => {
        FrameControl.instance.checkFrame();
      });
      Laya.timer.once(300, this, this.dailyLoadStop);
    }
    checkBlackAndOther() {
      LogControl.instance.log("加载" /* LOAD */, "显示对象" + Laya.Browser.now());
      this.changeScaleAndY();
      if (MessageControl.instance.getVehicle()) {
        let floor = CarControl.instance.getObj("floor");
        if (!floor) {
          floor = CarControl.instance.getObj("car_Plane");
        }
        if (floor) {
          let yztMat = floor.getComponent(Laya.MeshRenderer).sharedMaterial;
          yztMat.renderQueue = 2998;
        }
      }
      if (CarControl.instance.carType == "7X" || CarControl.instance.carType == "7X26" || CarControl.instance.carType == "7XA2") {
        if (MessageControl.instance.getVehicle()) {
          let yzt = CarControl.instance.getObj("19tire");
          if (yzt) {
            let yztMat = yzt.getComponent(Laya.MeshRenderer).sharedMaterial;
            yztMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            yztMat.depthTest = 1;
            yztMat.blend = 1;
            yztMat.blendSrc = 6;
            yztMat.blendDst = 7;
            yztMat.depthWrite = true;
            yztMat.renderQueue = 2999;
          }
          let carPlant = CarControl.instance.getObj("carplane");
          if (carPlant) {
            let carPlantMat = carPlant.getComponent(Laya.MeshRenderer).sharedMaterial;
            carPlantMat.renderQueue = 2998;
          }
        }
      }
      if (CarControl.instance.carType == "8X") {
        let yzt = CarControl.instance.getObj("Tire");
        if (yzt) {
          let yztMat = yzt.getComponent(Laya.MeshRenderer).sharedMaterial;
          yztMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
          yztMat.depthTest = 1;
          yztMat.blend = 1;
          yztMat.blendSrc = 6;
          yztMat.blendDst = 7;
          yztMat.depthWrite = true;
          yztMat.renderQueue = 2999;
        }
      }
      if (CarControl.instance.carType == "MIX") {
        if (MessageControl.instance.getVehicle()) {
          let yzt = CarControl.instance.getObj("19tire");
          if (yzt) {
            let yztMat = yzt.getComponent(Laya.MeshRenderer).sharedMaterial;
            yztMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            yztMat.depthTest = 1;
            yztMat.blend = 1;
            yztMat.blendSrc = 6;
            yztMat.blendDst = 7;
            yztMat.depthWrite = true;
            yztMat.renderQueue = 2999;
          }
        }
      }
      if (CarControl.instance.carType == "9X") {
        if (MessageControl.instance.getVehicle()) {
          let matUrl = Common.CAR_URL + CarControl.instance.carType + "/" + CarControl.instance.carType + "mat/luntai2.lmat";
          OrderedLoader.load(matUrl, Laya.Loader.MATERIAL).then((mat) => {
            mat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            mat.depthTest = 1;
            mat.blend = 1;
            mat.blendSrc = 6;
            mat.blendDst = 7;
            mat.depthWrite = true;
            mat.renderQueue = 2999;
          });
          let matUrl2 = Common.CAR_URL + CarControl.instance.carType + "/" + CarControl.instance.carType + "mat/luntai.lmat";
          OrderedLoader.load(matUrl2, Laya.Loader.MATERIAL).then((mat2) => {
            mat2.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            mat2.depthTest = 1;
            mat2.blend = 1;
            mat2.blendSrc = 6;
            mat2.blendDst = 7;
            mat2.depthWrite = true;
            mat2.renderQueue = 2999;
          });
          if (Laya.Browser.window.D3JSBridge) {
            LogControl.instance.log("材质" /* MATERIAL */, "鸿蒙系统，调整部分半透明材质");
            let matUrl22 = Common.CAR_URL + CarControl.instance.carType + "/" + CarControl.instance.carType + "mat/Glass_ROOF.lmat";
            OrderedLoader.load(matUrl22, Laya.Loader.MATERIAL).then((mat3) => {
              let shader3D = Laya.Shader3D.find("PBR");
              console.log("shader3D:" + shader3D);
              mat3.setShaderName("PBR");
              mat3.setColor("u_AlbedoColor", new Laya.Color(0, 0, 0, 0.747));
              mat3.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_TRANSPARENT;
              mat3.cull = 2;
              mat3.renderQueue = 3e3;
              let qpacity = mat3.getFloat("Opacity");
              LogControl.instance.log("材质" /* MATERIAL */, "Glass_ROOF材质原始Opacity值：" + qpacity);
              mat3.setFloat("Opacity", 0.5);
            });
          }
        }
      }
      if (CarControl.instance.carType == "cc1e") {
        if (MessageControl.instance.getVehicle()) {
          let matUrl = Common.CAR_URL + CarControl.instance.carType + "/" + CarControl.instance.carType + "mat/tire.lmat";
          OrderedLoader.load(matUrl, Laya.Loader.MATERIAL).then((mat) => {
            mat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            mat.depthTest = 1;
            mat.blend = 1;
            mat.blendSrc = 6;
            mat.blendDst = 7;
            mat.depthWrite = true;
            mat.renderQueue = 2999;
          });
        }
      }
      if (CarControl.instance.carType == "001" || CarControl.instance.carType == "00124" || CarControl.instance.carType == "00125" || CarControl.instance.carType == "00126") {
        if (MessageControl.instance.getVehicle()) {
          let yzt = CarControl.instance.getObj("hub_luntai_A");
          if (yzt) {
            let yztMat = yzt.getComponent(Laya.MeshRenderer).sharedMaterial;
            yztMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            yztMat.depthTest = 1;
            yztMat.blend = 1;
            yztMat.blendSrc = 6;
            yztMat.blendDst = 7;
            yztMat.depthWrite = true;
            yztMat.renderQueue = 2999;
          }
        }
      }
      if (CarControl.instance.carType == "fr" || CarControl.instance.carType == "frc") {
        if (MessageControl.instance.getVehicle()) {
          let yzt = CarControl.instance.getObj("luntai");
          if (yzt) {
            let yztMat = yzt.getComponent(Laya.MeshRenderer).sharedMaterial;
            yztMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            yztMat.depthTest = 1;
            yztMat.blend = 1;
            yztMat.blendSrc = 6;
            yztMat.blendDst = 7;
            yztMat.depthWrite = true;
            yztMat.renderQueue = 2999;
          }
        }
      }
      if (CarControl.instance.carType == "007" || CarControl.instance.carType == "00725" || CarControl.instance.carType == "00726" || CarControl.instance.carType == "bx" || CarControl.instance.carType == "bx26") {
        if (MessageControl.instance.getVehicle()) {
          let matUrl = Common.CAR_URL + CarControl.instance.carType + "/" + CarControl.instance.carType + "mat/luntai.lmat";
          OrderedLoader.load(matUrl, Laya.Loader.MATERIAL).then((mat) => {
            mat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            mat.depthTest = 1;
            mat.blend = 1;
            mat.blendSrc = 6;
            mat.blendDst = 7;
            mat.depthWrite = true;
            mat.renderQueue = 2999;
          });
        }
      }
      if (CarControl.instance.carType == "009" || CarControl.instance.carType == "00925" || CarControl.instance.carType == "0094S" || CarControl.instance.carType == "00926") {
        let yzt = CarControl.instance.getObj("yzt");
        if (yzt) {
          let yztMat = yzt.getComponent(Laya.MeshRenderer).sharedMaterial;
          yztMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
          yztMat.depthTest = 1;
          yztMat.blend = 1;
          yztMat.blendSrc = 6;
          yztMat.blendDst = 7;
          yztMat.depthWrite = true;
          yztMat.renderQueue = 2999;
          if (MessageControl.instance.getVehicle()) {
            yztMat.setFloat("u_Smoothness", 0.3);
          } else {
            yztMat.setFloat("u_Smoothness", 0.691);
          }
        }
        if (Common.isPureHarmonyOS() || LogControl.instance.deviceId == "M2011K2C") {
          LogControl.instance.log("材质" /* MATERIAL */, "鸿蒙系统，调整部分半透明材质");
          let glassout_01 = CarControl.instance.getObj("glassout_01");
          if (glassout_01) {
            let glassout_01Mat = glassout_01.getComponent(Laya.MeshRenderer).sharedMaterial;
            glassout_01Mat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            glassout_01Mat.depthTest = 3;
            glassout_01Mat.depthWrite = true;
            glassout_01Mat.alphaTest = false;
            glassout_01Mat.blend = 1;
            glassout_01Mat.blendSrc = 6;
            glassout_01Mat.blendDst = 7;
            glassout_01Mat.renderQueue = 3001;
            glassout_01Mat.cull = 0;
          }
          let drF_G = CarControl.instance.getObj("DrF_G");
          if (drF_G) {
            LogControl.instance.log("材质" /* MATERIAL */, "调整DrF_G材质");
            let drF_GMat = drF_G.getComponent(Laya.MeshRenderer).sharedMaterial;
            drF_GMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            drF_GMat.depthTest = 3;
            drF_GMat.depthWrite = true;
            drF_GMat.alphaTest = false;
            drF_GMat.blend = 1;
            drF_GMat.blendSrc = 6;
            drF_GMat.blendDst = 7;
            drF_GMat.renderQueue = 3002;
            drF_GMat.cull = 0;
          }
          let object017 = CarControl.instance.getObj("Object017");
          if (object017) {
            LogControl.instance.log("材质" /* MATERIAL */, "调整Object017材质");
            let object017Mat = object017.getComponent(Laya.MeshRenderer).sharedMaterial;
            object017Mat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            object017Mat.depthTest = 3;
            object017Mat.depthWrite = true;
            object017Mat.alphaTest = false;
            object017Mat.blend = 1;
            object017Mat.blendSrc = 6;
            object017Mat.blendDst = 7;
            object017Mat.renderQueue = 3002;
            object017Mat.cull = 0;
          }
          let drB_G = CarControl.instance.getObj("DrB_G");
          if (drB_G) {
            LogControl.instance.log("材质" /* MATERIAL */, "调整DrB_G材质");
            let drB_GMat = drB_G.getComponent(Laya.MeshRenderer).sharedMaterial;
            drB_GMat.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_CUSTOME;
            drB_GMat.depthTest = 3;
            drB_GMat.depthWrite = true;
            drB_GMat.alphaTest = false;
            drB_GMat.blend = 1;
            drB_GMat.blendSrc = 6;
            drB_GMat.blendDst = 7;
            drB_GMat.renderQueue = 3001;
            drB_GMat.cull = 0;
          }
        }
      }
      CarControl.instance.showCar();
      this._isDealyShowCaring = false;
      if (this._currLoadTypeCom != this._currLoadType) {
        LogControl.instance.log("黑屏检测" /* BLACK_SCREEN */, "重新开始计时检查黑屏");
        Laya.timer.clear(this, this.checkBlack);
        Laya.timer.loop(4e4, this, this.checkBlack);
        this._currLoadTypeCom = this._currLoadType;
      }
    }
    changeScaleAndY() {
      let carControl = CarControl.instance;
      if (MessageControl.instance.getVehicle()) {
        let scale;
        let positionY;
        if (this._carScaleMap.has(carControl.carType)) {
          scale = this._carScaleMap.get(carControl.carType);
        } else {
          scale = carControl.car.transform.localScale.x;
          this._carScaleMap.set(carControl.carType, scale);
        }
        let yOff = 0;
        let xOff = 0;
        let motionList = ConfigControl.instance.getConfigTable("MotionVehicleList" /* MotionVehicleList */);
        let motionVehicleConfig = motionList.getContent(CarControl.instance.carName);
        if (Common.getPlatform() == "Android") {
          if (this._localDic.has(carControl.carType)) {
            let local = this._localDic.get(carControl.carType);
            yOff = local.yOff;
            xOff = local.xOff;
            scale = local.scale;
            console.log("从本地获取车缩放:" + scale);
            console.log("从本地获取车位置X:" + xOff);
            console.log("从本地获取车位置Y:" + yOff);
          } else {
            let j = this.getscaleOff(carControl.carType);
            yOff = j.yOff;
            xOff = j.xOff;
            scale = j.scale;
            console.log("默认车缩放:" + scale);
            console.log("默认车位置X:" + xOff);
            console.log("默认车位置Y:" + yOff);
            this._localDic.set(carControl.carType, { scale, yOff, xOff });
          }
          console.log("wch:" + Laya.Browser.clientWidth + " " + Laya.Browser.clientHeight);
          console.log("sta1geWH:" + Laya.stage.width + " " + Laya.stage.height);
          console.log("pixleRatio:" + Laya.Browser.pixelRatio);
        } else {
          if (this._localDic.has(carControl.carType)) {
            let local = this._localDic.get(carControl.carType);
            yOff = local.yOff;
            xOff = local.xOff;
            scale = local.scale;
            console.log("从本地获取车缩放:" + scale);
            console.log("从本地获取车位置X:" + xOff);
            console.log("从本地获取车位置Y:" + yOff);
          } else {
            let j = this.getscaleOff(carControl.carType);
            yOff = j.yOff;
            xOff = j.xOff;
            scale = j.scale;
            console.log("默认车缩放:" + scale);
            console.log("默认车位置X:" + xOff);
            console.log("默认车位置Y:" + yOff);
            this._localDic.set(carControl.carType, { scale, yOff, xOff });
          }
          console.log("wch:" + Laya.Browser.clientWidth + " " + Laya.Browser.clientHeight);
          console.log("sta1geWH:" + Laya.stage.width + " " + Laya.stage.height);
          console.log("pixleRatio:" + Laya.Browser.pixelRatio);
        }
        if (yOff < -0.25) {
          yOff = -0.25;
        }
        LogControl.instance.log("车型" /* CAR */, "1111111111111设置车缩放:" + scale);
        let ratio = Laya.Browser.clientWidth / Laya.Browser.clientHeight;
        if (ratio > 0.7) {
          scale = scale + 0.2;
        }
        carControl.car.transform.localScale = new Laya.Vector3(scale, scale, scale);
        carControl.car.transform.localPositionY = yOff;
        carControl.car.transform.localPositionX = xOff;
        LogControl.instance.log("车型" /* CAR */, "设置车位置X:" + xOff);
        LogControl.instance.log("车型" /* CAR */, "设置车1111辆22位置Y:" + yOff);
      } else {
        carControl.car.transform.localScale = new Laya.Vector3(1, 1, 1);
        carControl.car.transform.localPositionY = 0;
      }
    }
    setOffY(value) {
      let local = this._localDic.get(CarControl.instance.carType);
      this._localDic.set(CarControl.instance.carType, { scale: local.scale, yOff: value, xOff: local.xOff });
      CarControl.instance.car.transform.localPositionY = value;
      return value;
    }
    setOffX(value) {
      let local = this._localDic.get(CarControl.instance.carType);
      this._localDic.set(CarControl.instance.carType, { scale: local.scale, yOff: local.yOff, xOff: value });
      CarControl.instance.car.transform.localPositionX = value;
      return value;
    }
    setScale(value) {
      let local = this._localDic.get(CarControl.instance.carType);
      this._localDic.set(CarControl.instance.carType, { scale: value, yOff: local.yOff, xOff: local.xOff });
      CarControl.instance.car.transform.localScale = new Laya.Vector3(value, value, value);
      return value;
    }
    getLocalDic() {
      return this._localDic.get(CarControl.instance.carType);
    }
    getscaleOff(carType) {
      if (carType == "fr" || carType == "frc") {
        return { scale: 2.24, yOff: 0.02, xOff: -0.8 };
      } else if (carType == "00726") {
        return { scale: 2.21, yOff: 0.08, xOff: -0.8 };
      } else if (carType == "00725") {
        return { scale: 2.21, yOff: 0.08, xOff: -0.8 };
      } else if (carType == "007") {
        return { scale: 2.39, yOff: -0.03, xOff: -0.99 };
      } else if (carType == "cc1e") {
        return { scale: 2.36, yOff: -0.2, xOff: -0.9 };
      } else if (carType == "8X") {
        return { scale: 2.05, yOff: 0, xOff: -0.52 };
      } else if (carType == "9X") {
        return { scale: 2.1, yOff: -0, xOff: -0.35 };
      } else if (carType == "001") {
        return { scale: 2.33, yOff: 0, xOff: -0.89 };
      } else if (carType == "00124" || carType == "00125" || carType == "00126") {
        return { scale: 2.25, yOff: 0, xOff: -0.89 };
      } else if (carType == "MIX") {
        return { scale: 2.33, yOff: -0.2, xOff: -0.32 };
      } else if (carType == "00926") {
        return { scale: 2.15, yOff: -0.03, xOff: -0.45 };
      } else if (carType == "009" || carType == "00925" || carType == "0094S") {
        return { scale: 2.18, yOff: -0.03, xOff: -0.45 };
      } else if (carType == "bx" || carType == "bx26") {
        return { scale: 2.39, yOff: -0.08, xOff: -0.7 };
      } else if (carType == "7X") {
        return { scale: 2.41, yOff: -0.15, xOff: -0.5 };
      } else if (carType == "7X26" || carType == "7XA2") {
        return { scale: 2.47, yOff: -0.2, xOff: -0.6 };
      } else {
        return { scale: 2.5, yOff: 0, xOff: 0 };
      }
    }
    getCurrLoadTypeCom() {
      return this._currLoadTypeCom;
    }
    onLoadCarComplete() {
      LogControl.instance.log("加载" /* LOAD */, "发送LoadCarComplete");
      Common.sendMessageToNative("LoadCarComplete");
      Laya.Browser.window.hideLoading();
    }
    onOpenZYL() {
      Laya.Browser.window.laya3dCallJSMethod('{"carStatus":{"sunShade1":1, "sunShade2":0}}');
      Laya.timer.once(12e3, this, this.onCloseZYL);
    }
    onCloseZYL() {
      Laya.Browser.window.laya3dCallJSMethod('{"carStatus":{"sunShade1":0, "sunShade2":0}}');
      Laya.timer.once(12e3, this, this.onOpenZYL);
    }
    checkBlack() {
      WebGLBlackDetector.instance.checkBlack();
    }
    checkBlack2() {
      if (!LogControl.instance.deviceId || LogControl.instance.deviceId.indexOf("iPhone") == -1) {
        return;
      }
      WebGLBlackDetector.instance.checkBlack();
      Laya.timer.clear(this, this.checkBlack);
      Laya.timer.loop(4e4, this, this.checkBlack);
    }
    //检查半透明材质是否异常
    checkMatError() {
      let mat = CarControl.instance.getErrorMat();
      if (!mat) {
        return;
      }
      if (mat.destroyed) {
        LogControl.instance.log("材质" /* MATERIAL */, "错误材质已被销毁，无法检查");
        Common.reloadLaya();
        return;
      }
      if (mat.blend != 1) {
        LogControl.instance.log("材质" /* MATERIAL */, "错误材质的blend不为1，可能是加载失败或者贴图无效");
        Common.reloadLaya();
        return;
      }
      if (mat.renderQueue < 2900 || mat.renderQueue > 3e3) {
        LogControl.instance.log("材质" /* MATERIAL */, "错误材质的renderQueue不为2900-3000，可能是加载失败或者贴图无效");
        Common.reloadLaya();
        return;
      }
      if (!mat.shader) {
        LogControl.instance.log("材质" /* MATERIAL */, "错误材质的Shader未初始化，可能是加载失败或者贴图无效");
        Common.reloadLaya();
        return;
      }
      if (mat.blendSrc !== Laya.RenderState.BLENDPARAM_SRC_ALPHA || mat.blendDst !== Laya.RenderState.BLENDPARAM_ONE_MINUS_SRC_ALPHA) {
        LogControl.instance.log("材质" /* MATERIAL */, "错误材质的混合因子异常");
        Common.reloadLaya();
        return;
      }
      if (!mat.getColor("u_AlbedoColor") || mat.getColor("u_AlbedoColor").a == 1) {
        LogControl.instance.log("材质" /* MATERIAL */, "错误材质的u_AlbedoColor不正确，可能是加载失败或者贴图无效");
        Common.reloadLaya();
        return;
      }
    }
    check(type, value2 = "") {
      if (type == "None" /* None */) {
        return 0 /* TRUE */;
      }
      if (type.indexOf("|") != -1) {
        let types = type.split("|");
        let nextType = types[types.length - 1];
        if (this._currLoadComs.indexOf(nextType) != -1) {
          return 0 /* TRUE */;
        } else {
          if (types[0] == "None" /* None */) {
            if (Common.getPlatform() == "Android") {
              if (Common.getCurrReadyCar() == CarControl.instance.carType) {
                return 2 /* NEXT */;
              } else {
                return 1 /* FALSE */;
              }
            } else {
              return 2 /* NEXT */;
            }
          } else {
            return 1 /* FALSE */;
          }
        }
      }
      return this._currLoadComs.indexOf(type) != -1 ? 0 /* TRUE */ : 1 /* FALSE */;
    }
    creDownLoadCar() {
      let task = PoolControl.instance.getItem(DownLoadCar);
      return task;
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _DownLoadControl();
      }
      return this._instance;
    }
  };

  // src/sky/SkyControl.ts
  var _SkyControl = class _SkyControl {
    constructor() {
      this._isShowSky = false;
      this._skySprite = null;
      this._baseSkySprite = null;
      this._skyMat = null;
      this._imgDown = null;
    }
    updateDownBg() {
      let downBg = Common.getDownBGImg();
      if (downBg && downBg.visible == true) {
        downBg.width = Laya.stage.width;
        downBg.height = Laya.stage.height;
      }
    }
    showSky() {
      if (this._isShowSky) {
        return;
      }
      this._isShowSky = true;
      Common.getSkyDome().active = true;
      CarControl.instance.scene.skyRenderer.material = Common.getSkyMat();
      if (Common.getDownBGImg().visible == false && Laya.Browser.clientWidth > 1 && Laya.Browser.clientHeight > 1) {
        let downBg = Common.getDownBGImg();
        downBg.width = Laya.stage.width;
        downBg.height = Laya.stage.height;
        Common.showDownBg(true);
      }
      CarControl.instance.camera.clearFlag = Laya.CameraClearFlags.Sky;
      CarControl.instance.scene.ambientSH = new Float32Array([
        0.4200197756290436,
        0.5080926418304443,
        0.6347927451133728,
        -0.25571390986442566,
        -0.18985311686992645,
        -0.13181498646736145,
        -0.015210150741040707,
        -0.01639767363667488,
        -0.01372294221073389,
        0.010768766514956951,
        0.010683396831154823,
        0.006334821693599224,
        -0.010154581628739834,
        -0.009777690283954144,
        -0.007180456072092056,
        0.0206635482609272,
        0.01871982216835022,
        0.015782177448272705,
        0.012234766967594624,
        0.014009401202201843,
        0.012004592455923557,
        0.0012360132532194257,
        0.0012982351472601295,
        0.0027370951138436794,
        0.03679245710372925,
        0.04234861209988594,
        0.03801407665014267
      ]);
      console.log("三线性1:" + Laya.stage.width + "x" + Laya.stage.height);
    }
    hideSky(b) {
      if (b == true) {
        CarControl.instance.scene.skyRenderer.material = null;
        CarControl.instance.camera.clearFlag = Laya.CameraClearFlags.SolidColor;
        CarControl.instance.scene.ambientSH = new Float32Array([
          1.0373376607894897,
          1.0703150033950806,
          1.117136836051941,
          0.7196261882781982,
          0.7431492209434509,
          0.7765545845031738,
          -0.200087308883667,
          -0.1980215609073639,
          -0.19498485326766968,
          -0.16499343514442444,
          -0.15947149693965912,
          -0.15171687304973602,
          -0.19592799246311188,
          -0.19158242642879486,
          -0.1854129582643509,
          -0.19240252673625946,
          -0.19310879707336426,
          -0.19406254589557648,
          0.03638443350791931,
          0.0356207899749279,
          0.0345451682806015,
          0.02363639883697033,
          0.027426667511463165,
          0.03248728811740875,
          0.13790138065814972,
          0.13836565613746643,
          0.13906069099903107
        ]);
      }
    }
    setPositionY(y) {
      if (this._skyMat) {
        console.log("设置天空Y位置222:" + y);
        this._skyMat.setVector3("position", new Laya.Vector3(0, y, 0));
      }
    }
    setScale(s) {
      if (this._skyMat) {
        console.log("设置天空缩放22222:" + s);
        this._skyMat.setFloat("Yscale", s);
      }
    }
    removeSky() {
      if (!this._isShowSky) {
        return;
      }
      if (this._imgDown) {
        Common.setDownBGImg(null);
        this._imgDown.removeSelf();
        this._imgDown.destroy();
        this._imgDown = null;
      }
      console.log("分辨率2:" + Laya.stage.width + "x" + Laya.stage.height);
    }
    static get instance() {
      if (this._instance == null) {
        this._instance = new _SkyControl();
      }
      return this._instance;
    }
  };
  _SkyControl._instance = null;
  var SkyControl = _SkyControl;

  // src/message/MessageControl.ts
  var MessageControl = class _MessageControl extends Condition {
    constructor() {
      super();
      //暂存消息队列
      this._storageMessageMap = /* @__PURE__ */ new Map();
      //检查版型 版型如果和上次不一致则当前清空状态
      this._prevVersionId = "";
    }
    check(value, value2 = "") {
      if (this._currCarType && this._currCarType.cartype == value) {
        return 0 /* TRUE */;
      }
      if (this._currCarAppearence) {
        let codes = this._currCarAppearence.carAppearence.productList;
        codes.push(this._currCarAppearence.carAppearence.versionId);
        if (codes.indexOf(value) != -1) {
          return 0 /* TRUE */;
        }
      }
      if (this._currCarStatus && value2 != "") {
        let statusJson = this._currCarStatus.carStatus;
        if (statusJson.hasOwnProperty(value)) {
          if (statusJson[value] == Number(value2)) {
            return 0 /* TRUE */;
          }
        }
      }
      return 1 /* FALSE */;
    }
    // private carTypeMap:Map<string[], string> = new Map<string[], string>([
    //     [["DC1E","DC1E-TEST", "DC1E-Z"], "001"],
    //     [["DC1E-A2"], "00124"],
    //     [["DC1E-A2-C"], "00125"],
    //     [["DC1E-A3", "DC1E-A3-FR-TEST", "DC1E-A3-FR", "DC1E-A4"], "00126"],
    //     [["EF1E"], "009"],
    //     [["EF1E-4S","EF1E-4S-C","EF1E-4S-004-C"], "0094S"],
    //     [["EF1E-A1-6S","EF1E-A1-7S","EF1E-A1-C","EF1E-A1-C-TEST", "EF1E-A1-001-C","EF1E-A1-6S-C","EF1E-A1-7S-C"], "00925"],
    //     [["EF1E-A2-6S","EF1E-A2-7S","EF1E-A2"], "00926"],
    //     [["BX1E"], "bx"],
    //     [["BX1E-A2"], "bx26"],
    //     [["DC1E-FR"], "fr"],
    //     [["DC1E-FR-C"], "frc"],
    //     [["CS1E"], "007"],
    //     [["CS1E-25"], "00725"],
    //     [["CS1E-A1"], "00726"],
    //     [["CX1E"], "7X"],
    //     [["CX1E-A1", "CX1E-A1-TEST","EF2E","EF2H-TEST","CX1E-A2-TEST"], "7X26"],
    //     [["CM2E", "CM2E-A1"], "MIX"],
    //     [["EX1E", "EX1H","EX1H-C","EX1H-TEST", "EX1H-C-5S","EX1H-G"], "9X"],
    //     [["CC1E", "CC1E-A1", "CC1E-APPINNER","CC1E-001","CC1E-A2"], "cc1e"],
    //     [["DX1H-5S", "DX1H-6S", "DX1H-P", "DX1H-TEST","DX1H-P-TEST"], "8X"]
    // ]);
    // private carTypeSwitch(carType:string, projectList:ProjectList):string
    // {
    //     //这里要遍历carTypeMap的key，判断carType是否在key的数组中，如果在则返回对应的value
    //     for(let [keys, value] of this.carTypeMap)
    //     {
    //         if(keys.indexOf(carType) !== -1)
    //         {
    //             return value;
    //         }
    //     }
    //     if(!projectList.getContent(carType))
    //     {
    //         return "001"; //默认001
    //     }
    //     return carType;
    // }
    //开始注册
    register() {
      Laya.Browser.window.laya3dCallJSMethod = this.receive;
    }
    receive(data) {
      LogControl.instance.log("消息" /* MESSAGE */, "接收到消息:", data);
      // if (data.indexOf("reloadCount") != -1) {
      //   let reloadArr = data.split(",");
      //   let reloadCount = Number(reloadArr[0].split("reloadCount=")[1]);
      //   let time = Number(reloadArr[1].split("time=")[1]);
      //   LogControl.instance.log("消息" /* MESSAGE */, "接收到reloadCount:", reloadCount, "time:", time, "currTime:", Laya.Browser.now());
      //   Common.reloadCount = reloadCount;
      //   Common.reloadTime = time;
      //   let currNow = Laya.Browser.now();
      //   if (currNow - time > 72e5) {
      //     LogControl.instance.log("消息" /* MESSAGE */, "reloadCount超过30分钟，重置reloadCount为0");
      //     Common.reloadCount = 0;
      //     Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod.postMessage({ "code": 200, "messageName": "setUserDefault3dValue", "key": "reloadCount", "value": "reloadCount=0,time=" + currNow });
      //   }
      //   return;
      // }
      // if (data == "LayaBlur") {
      //   ActionControl.instance.onBlur();
      //   return;
      // } else if (data == "LayaFocus") {
      //   ActionControl.instance.onFocus();
      //   return;
      // } else if (data == "SwitchCar") {
      //   if (CarControl.instance.car) {
      //     LogControl.instance.log("车型" /* CAR */, "切换车型，隐藏当前车型");
      //     CarControl.instance.car.active = false;
      //   }
      //   return;
      // }
      let j = data;
      if (j.hasOwnProperty("userInfo")) {
        let userInfo = j.userInfo;
        LogControl.instance.deviceInfo = userInfo.mobile;
        LogControl.instance.deviceId = userInfo.model;
        LogControl.instance.env = userInfo.appEnvironment;
        LogControl.instance.buildEnv = userInfo.buildEnv;
        if (userInfo.hasOwnProperty("screenHeight")) {
          Common.setScreenWidthHeight(userInfo.screenWidth, userInfo.screenHeight);
        }
        console.log("用户信息:1111");
        LogControl.instance.open(true);
        LogControl.instance.log("消息" /* MESSAGE */, "接收到消息:", data);
        if (LogControl.instance.deviceId == "M2011K2C" || LogControl.instance.deviceId == "M2102K1AC" || LogControl.instance.deviceId == "M2102K1C" || LogControl.instance.deviceId == "M2101K9C" || LogControl.instance.deviceId == "2107119DC" || LogControl.instance.deviceId == "PDRM00" || LogControl.instance.deviceId == "JAD-AL00" || LogControl.instance.deviceId == "PFJM10") {
          console.log("M2011K2C去掉粗糙");
          let sphre = Common.getSphere();
          sphre.getComponent(Laya.MeshRenderer).sharedMaterial = Common.getFloor2Mat();
          Common.getFloor2Mat().setTexture("Texture2D", null);
          Common.getMainLight().intensity = 0.1;
          Common.getSphere().getComponent(Laya.MeshRenderer).sharedMaterial.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_TRANSPARENT;
          Common.getSphere().getComponent(Laya.MeshRenderer).sharedMaterial.renderQueue = 2996;
        }
      }
      if (j.hasOwnProperty("cartype")) {
        let projectList = ConfigControl.instance.getConfigTable("ProjectList" /* ProjectList */);
        if (!projectList) {
          LogControl.instance.log("消息" /* MESSAGE */, "还未初始化就收到消息");
          return;
        }
        if (j.cartype != CarControl.instance.carType && (Common.getPlatform() != "Android" || j.hasOwnProperty("resOnReady"))) {
          let vehicleStatus = void 0;
          if (CarControl.instance.carType != "") {
            let data3 = DataControl.instance.getData("vehicle");
            if (data3.status instanceof ObjStatus) {
              vehicleStatus = data3.status.status;
            }
            this.clearPrevType(CarControl.instance.carType);
          }
          this._currCarType = j;
          this._storageMessageMap.set("cartype", j.cartype);
          LogControl.instance.log("车型" /* CAR */, "开始初始化车数据:" + j.cartype);
          DataControl.instance.initDatas(j.cartype);
          LogControl.instance.log("车型" /* CAR */, "初始化车数据完成:" + j.cartype);
          let data2 = DataControl.instance.getData("vehicle");
          if (data2 && data2.status && data2.status instanceof ObjStatus) {
            data2.status.status = vehicleStatus;
          }
        } else {
          LogControl.instance.log("车型" /* CAR */, "发送的车型相同或没有resOnReady");
          if (j.cartype == CarControl.instance.loadComCar) {
            LogControl.instance.log("消息" /* MESSAGE */, "发送加载完成消息给native:" + j.cartype);
            if (Common.getPlatform() != "Android" && CarControl.instance.car && CarControl.instance.car.active == false) {
              LogControl.instance.log("车型" /* CAR */, "重新显示当前车型:" + j.cartype);
              CarControl.instance.car.active = true;
            }
            if (Common.getPlatform() == "Android") {
              if (j.hasOwnProperty("resOnReady")) {
                DownLoadControl.instance.onLoadCarComplete();
                Common.sendMessageToNative("LoadProcess", "data", "100", "bunId", j.cartype);
              }
            } else {
              DownLoadControl.instance.onLoadCarComplete();
              Common.sendMessageToNative("LoadProcess", "data", "100", "bunId", j.cartype);
            }
          }
        }
      }
      if (j.hasOwnProperty("resOnReady")) {
        this._storageMessageMap.set("resOnReady", j.resOnReady);
        if (j.hasOwnProperty("cartype")) {
          Common.setCurrReadyCar(j.cartype);
        }
      }
      if (j.hasOwnProperty("isVehicle")) {
        let vehicle = Number(j.isVehicle);
        this._storageMessageMap.set("isVehicle", vehicle);
        if (LogControl.instance.buildEnv != "release") {
          if (vehicle == 1) {
          }
        }
      }
      if (j.hasOwnProperty("backgroundColor")) {
        this._storageMessageMap.set("backgroundColor", j.backgroundColor);
      }
      if (j.hasOwnProperty("carAppearence")) {
        if (CarControl.instance.carType != "") {
          let codes = j.carAppearence.productList;
          let carCodes = DataControl.instance.getCodes();
          let code;
          for (let i = codes.length - 1; i >= 0; i--) {
            code = codes[i];
            if (carCodes.indexOf(code) == -1) {
              codes.splice(i, 1);
            }
          }
          if (codes.length > 0) {
            DataControl.instance.updateCurrWaiguanCode(codes);
          }
          this._storageMessageMap.set("carAppearence", codes);
          if (codes && codes.length == 0) {
            this.defaultUpdateAppearence();
            if (j.carAppearence.hasOwnProperty("versionId") && j.carAppearence.versionId != "") {
              codes.push(j.carAppearence.versionId);
              this.checkVersion(j.carAppearence.versionId);
              this._prevVersionId = j.carAppearence.versionId;
            }
            DataControl.instance.updateCurrWaiguanCode(codes);
          } else {
            let carOrdersType = 0;
            if (j.carAppearence.hasOwnProperty("carOrdersType")) {
              carOrdersType = j.carAppearence.carOrdersType;
            }
            codes.push(j.carAppearence.versionId);
            DataControl.instance.pushCodes(codes);
            this._currCarAppearence = j;
            this.checkVersion(j.carAppearence.versionId);
            this._prevVersionId = j.carAppearence.versionId;
            this.beCodeUpdateAppearence();
          }
        }
      }
      if (j.hasOwnProperty("carStatus")) {
        if (CarControl.instance.carType != "") {
          this._currCarStatus = j;
          let statusJson = j.carStatus;
          let statusMap;
          if (this._storageMessageMap.has("carStatus")) {
            statusMap = this._storageMessageMap.get("carStatus");
          } else {
            statusMap = /* @__PURE__ */ new Map();
          }
          for (let key in statusJson) {
            if (statusJson.hasOwnProperty(key)) {
              if (key == "commandAction") {
                if (statusJson[key] != 0 && statusJson[key] != "0") {
                  this._storageMessageMap.set("commandAction", statusJson[key].toString() + "common");
                }
              } else if (key == "rearTrunkStatus") {
                if (!this.getVehicle() || CarControl.instance.carType != "9X") {
                  statusMap.set(key, statusJson[key]);
                }
              } else {
                statusMap.set(key, statusJson[key]);
              }
            }
          }
          this._storageMessageMap.set("carStatus", statusMap);
        }
      }
      if (!Common.isLoadJsonED) {
        return;
      }
      this.triggerJson();
    }
    //判断当前是否是车控状态
    getVehicle() {
      let vehicle = 1;
      if (this._storageMessageMap.has("isVehicle")) {
        vehicle = this._storageMessageMap.get("isVehicle");
      } else {
        let data = DataControl.instance.getData("vehicle");
        if (data && data.status instanceof ObjStatus) {
          vehicle = Number(data.status.status);
        }
      }
      return vehicle == 1 ? true : false;
    }
    checkVersion(versionID) {
      if (versionID == this._prevVersionId) {
        return;
      }
      let data = DataControl.instance.getData(versionID);
      if (!data) {
        return;
      }
      if (data instanceof ObjJsonData) {
        if (data.status instanceof ObjData) {
          if (data.status.currState != versionID) {
            DataControl.instance.clearDataCodes(CarControl.instance.getTypeToProjectName(CarControl.instance.carType));
            LogControl.instance.log("车型" /* CAR */, "版型:" + versionID + " 和上次不对应，清空code状态");
          }
        }
      }
      return;
    }
    defaultUpdateAppearence() {
      let codes = DataControl.instance.getDefaultCodes(CarControl.instance.carName);
      if (!codes || codes.length == 0) {
        return;
      }
      if (this._storageMessageMap.has("carAppearence")) {
        let carCodes = this._storageMessageMap.get("carAppearence");
        if (carCodes.length == 0) {
          codes.forEach((code) => {
            carCodes.push(code);
          });
        }
      }
    }
    beCodeUpdateAppearence() {
      let beCodes = DataControl.instance.getBeCode(CarControl.instance.carName);
      if (!beCodes || beCodes.length == 0 || beCodes[0] == "") {
        return;
      }
      if (this._storageMessageMap.has("carAppearence")) {
        let codes = this._storageMessageMap.get("carAppearence");
        if (codes.length > 0) {
          beCodes.forEach((code) => {
            if (code.indexOf("|") != -1) {
              let codeList = code.split("|");
              let isBeCode = true;
              let codeNames = "";
              codeList.forEach((ele) => {
                if (codes.indexOf(ele) != -1) {
                  isBeCode = false;
                }
                codeNames += ele;
              });
              if (isBeCode && codes.indexOf(codeNames + "none") == -1) {
                codes.push(codeNames + "none");
              }
            } else if (codes.indexOf(code) == -1 && codes.indexOf(code + "none") == -1) {
              codes.push(code + "none");
            }
          });
        }
      }
    }
    triggerJson() {
      if (this._storageMessageMap.size == 0) {
        return;
      }
      this.updateJson();
    }
    updateJson() {
      if (this._storageMessageMap.has("cartype")) {
        LogControl.instance.log("消息" /* MESSAGE */, "执行carType:" + this._storageMessageMap.has("cartype"));
        let carType = this._storageMessageMap.get("cartype");
        if (Common.getPlatform() != "Android") {
          this._storageMessageMap.delete("cartype");
          DownLoadControl.instance.load(carType, () => this.loadComplete());
        } else if (this._storageMessageMap.has("resOnReady")) {
          let resOnReady = this._storageMessageMap.get("resOnReady");
          LogControl.instance.log("消息" /* MESSAGE */, "resOnReady:" + resOnReady);
          if (resOnReady) {
            this._storageMessageMap.delete("cartype");
            this._storageMessageMap.delete("resOnReady");
            DownLoadControl.instance.load(carType, () => this.loadComplete());
          }
        }
      }
      this.checkCarAppearence();
      this.checkCarStatus();
      this.checkCarCommand();
      this.checkVehicle();
      this.checkBackgroundColor();
    }
    //清理掉之前的
    clearPrevType(cartype) {
      LogControl.instance.log("车型" /* CAR */, "清理之前车型数据:" + cartype);
      if (CarControl.instance.car) {
        CarControl.instance.car.active = false;
      }
      TaskControl.instance.clearAllDelayTasks();
      TaskControl.instance.clearAllFrameTasks();
      DownLoadControl.instance.checkRemoveLoadCar(cartype);
      DataControl.instance.clearDataStatus(CarControl.instance.getTypeToProjectName(cartype));
    }
    checkCarCommand() {
      if (!this._storageMessageMap.has("commandAction")) {
        return;
      }
      let commandAction = this._storageMessageMap.get("commandAction");
      let commandStr;
      if (this.getVehicle()) {
        commandStr = "vehicleCommand" + commandAction;
      } else {
        commandStr = "command" + commandAction;
      }
      let status = this.checkCode(commandStr);
      if (status == 0 /* COME */) {
        if (this.getVehicle()) {
          commandStr = "vehicleCommand" + commandAction;
        } else {
          commandStr = "command" + commandAction;
        }
        this.trigger(commandStr);
        this._storageMessageMap.delete("commandAction");
      }
    }
    checkCarStatus() {
      if (!this._storageMessageMap.has("carStatus")) {
        return;
      }
      let statusMap = this._storageMessageMap.get("carStatus");
      for (let [key, value] of statusMap) {
        let status = this.checkCode(key, value);
        if (status == 1 /* STORAGE */) {
          continue;
        }
        let data = DataControl.instance.getData(key);
        let dataStatus = data.status;
        if (status == 0 /* COME */) {
          if (key == "rearTrunkStatus" && this.getVehicle() && CarControl.instance.carType == "9X") {
            statusMap.delete(key);
            dataStatus.isTrigger = true;
          } else {
            LogControl.instance.log("消息" /* MESSAGE */, "执行状态:" + key + " 值:" + value);
            this.trigger(key, value);
            statusMap.delete(key);
            dataStatus.isTrigger = true;
          }
        } else if (status == 2 /* FAILED */) {
          statusMap.delete(key);
          dataStatus.isTrigger = false;
        }
      }
      if (statusMap.size == 0) {
        this._storageMessageMap.delete("carStatus");
      }
    }
    getCodes() {
      if (this._storageMessageMap.has("carAppearence")) {
        return this._storageMessageMap.get("carAppearence");
      }
      return void 0;
    }
    checkCarAppearence() {
      if (!this._storageMessageMap.has("carAppearence")) {
        return;
      }
      let codes = this._storageMessageMap.get("carAppearence");
      if (codes.length == 0) {
        return;
      }
      let code;
      let i = 0;
      while (i < codes.length) {
        code = codes[i];
        if (!this._storageMessageMap.has("carAppearence")) {
          codes = [];
          break;
        }
        let status = this.checkCode(code);
        if (status == 3 /* NEXT */) {
          LogControl.instance.log("消息" /* MESSAGE */, "执行next:" + code);
          this.trigger(code, 0, status);
        } else if (status == 0 /* COME */) {
          LogControl.instance.log("消息" /* MESSAGE */, "执行code:" + code);
          this.trigger(code);
          DataControl.instance.updateCurrWaiguanCode(code);
          codes.splice(i, 1);
        } else if (status == 2 /* FAILED */) {
          codes.splice(i, 1);
        } else {
          i++;
        }
      }
      if (codes.length == 0) {
        LogControl.instance.log("车型" /* CAR */, "删除carAppearence");
        this._storageMessageMap.delete("carAppearence");
      }
    }
    //强行执行code
    excuteCode(code) {
      let data = DataControl.instance.getData(code);
      if (!data) {
        return;
      }
      if (data instanceof ObjJsonData && data.status instanceof ObjData) {
        data.status.currState = "-1";
        let status = this.checkCode(code);
        if (status == 0 /* COME */) {
          LogControl.instance.log("消息" /* MESSAGE */, "主动强制执行code:" + code);
          this.trigger(code);
        }
      }
    }
    //检测code的同种类code是否即将被执行(不包含code本身)
    checkCodeSeries(code, codes) {
      let seriesKey = DataControl.instance.getCodeSeriesKey(code);
      let seriesCodes = DataControl.instance.getSeriesKeyToCodes(seriesKey);
      for (let i = 0; i < seriesCodes.length; i++) {
        let seriesCode = seriesCodes[i];
        if (seriesCode == code) {
          continue;
        }
        if (codes.indexOf(seriesCode) != -1) {
          return true;
        }
      }
      return false;
    }
    //检查code是否被执行或者即将执行
    checkCodeExexute(code) {
      let data = DataControl.instance.getData(code);
      if (data instanceof ObjJsonData && data.status instanceof ObjData) {
        if (data.status.currState == code) {
          if (!this._storageMessageMap.has("carAppearence")) {
            return true;
          } else {
            return !this.checkCodeSeries(code, this._storageMessageMap.get("carAppearence"));
          }
        }
      }
      if (!this._storageMessageMap.has("carAppearence")) {
        return false;
      }
      let codes = this._storageMessageMap.get("carAppearence");
      if (codes.length == 0) {
        return false;
      }
      if (codes.indexOf(code) != -1) {
        let status = this.checkCode(code);
        if (status == 0 /* COME */) {
          return true;
        }
      }
      return false;
    }
    loadComplete() {
      this.checkCarAppearence();
      this.checkCarStatus();
      this.checkCarCommand();
      this.checkVehicle();
      this.checkBackgroundColor();
    }
    checkVehicle() {
      if (!this._storageMessageMap.has("isVehicle")) {
        return;
      }
      let vehicle = this._storageMessageMap.get("isVehicle");
      let status = this.checkCode("vehicle", vehicle);
      if (status == 1 /* STORAGE */) {
        return;
      }
      let data = DataControl.instance.getData("vehicle");
      if (status == 0 /* COME */) {
        if (data.status instanceof ObjStatus) {
          data.status.status = vehicle;
        }
        if (vehicle == 1) {
          LogControl.instance.log("车型" /* CAR */, "车控模式");
          ActionControl.instance.removeEvent();
          SkyControl.instance.showSky();
          TaskControl.instance.getCameraMotionTask().changeVehicle();
          if (Laya.PlayerConfig.vConsole) {
            const vConsoleElement = Laya.Browser.document.querySelector(".vc-switch");
            if (vConsoleElement) {
              vConsoleElement.style.bottom = "500px";
            }
            const style = Laya.Browser.document.createElement("style");
            style.innerHTML = `
                                .vc-panel {
                                    max-height: 250px !important;
                                    height: 250px !important;
                                }
                                .vc-content {
                                    max-height: 200px !important;
                                }
                                .vc-toolbar {
                                    position: relative;
                                    top: -40px;            
                                }
                            `;
            Laya.Browser.document.head.appendChild(style);
          }
        } else if (vehicle == 0) {
          LogControl.instance.log("车型" /* CAR */, "选配模式");
          ActionControl.instance.removeEvent();
          ActionControl.instance.addEvent();
          SkyControl.instance.hideSky(true);
          TaskControl.instance.getCameraMotionTask().changeNormal();
        }
        this._storageMessageMap.delete("isVehicle");
      } else if (status == 2 /* FAILED */) {
        this._storageMessageMap.delete("isVehicle");
      }
    }
    checkBackgroundColor() {
      if (!this._storageMessageMap.has("backgroundColor")) {
        return;
      }
      let backgroundColor = this._storageMessageMap.get("backgroundColor");
      let status = this.checkCode("backgroundColor", backgroundColor);
      if (status == 1 /* STORAGE */) {
        return;
      }
      let data = DataControl.instance.getData("backgroundColor");
      if (status == 0 /* COME */) {
        if (data.status instanceof ObjStatus) {
          data.status.status = backgroundColor;
        }
        let rgb = Common.hexToRgb(backgroundColor);
        CarControl.instance.camera.clearColor = new Laya.Color(rgb.r, rgb.g, rgb.b, 1);
        this._storageMessageMap.delete("backgroundColor");
      } else if (status == 2 /* FAILED */) {
        this._storageMessageMap.delete("backgroundColor");
      }
    }
    checkCode(code, value = -1) {
      let data = DataControl.instance.getData(code);
      if (!data) {
        return 1 /* STORAGE */;
      }
      if (data instanceof ObjJsonData) {
        let isPrevState = false;
        let condition = ConditionControl.instance.getCondition(data.conditionType);
        let conditionEnum = condition.check(data.conditionValue);
        if (data.status instanceof ObjData) {
          if (conditionEnum == 2 /* NEXT */) {
            if (data.status.currNextState == code) {
              return 1 /* STORAGE */;
            } else {
              isPrevState = true;
            }
          } else {
            if (data.status.currState != code) {
              isPrevState = true;
            }
          }
        } else if (data.status instanceof ObjStatus) {
          if (data.status.status != value) {
            isPrevState = true;
          }
        }
        if (isPrevState) {
          if (conditionEnum == 0 /* TRUE */) {
            return 0 /* COME */;
          } else if (conditionEnum == 2 /* NEXT */) {
            return 3 /* NEXT */;
          }
          return 1 /* STORAGE */;
        }
      } else if (data instanceof ObjCommon) {
        if (data.isCondition()) {
          return 0 /* COME */;
        }
      }
      return 2 /* FAILED */;
    }
    trigger(key, value = 0, status = 0 /* COME */) {
      let data = DataControl.instance.getData(key);
      if (data instanceof ObjJsonData) {
        if (data.status instanceof ObjData) {
          if (status == 3 /* NEXT */) {
            data.status.currNextState = key;
          } else {
            data.status.currState = key;
          }
        } else if (data.status instanceof ObjStatus) {
          data.status.status = value;
        }
      } else if (data instanceof ObjCommon) {
        if (data.status instanceof ObjStatus) {
          data.status.status = Number(key);
        }
      }
      if (status == 3 /* NEXT */) {
        data.startPrev();
      } else {
        data.startAction();
      }
    }
    get type() {
      return "Status" /* Status */;
    }
    get currVersion() {
      return this._prevVersionId;
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _MessageControl();
      }
      return this._instance;
    }
  };

  // src/car/CarControl.ts
  var CarControl = class _CarControl {
    constructor() {
      this._carType = "";
      this._loadComCar = "";
      this._carName = "";
      this._objs = /* @__PURE__ */ new Map();
      this._glassObjs = /* @__PURE__ */ new Map();
      this._webgl1Objs = /* @__PURE__ */ new Map();
      this._isCarShow = false;
    }
    updateHdr(hdr) {
      this.hdr = hdr;
      this.scene.iblTex = hdr;
      this.scene.iblTexRGBD = true;
    }
    updateCar(car) {
      this.car = car;
      this.scene.addChild(car);
      this.updateObjs();
    }
    removeCar() {
      this.hideCar();
      if (this._select) {
        if (this.car) {
          this.car.removeChild(this._select);
          this._select = null;
        }
      }
      if (this._carOther) {
        if (this.car) {
          this.car.removeChild(this._carOther);
          this._carOther = null;
        }
      }
      if (this.car) {
        this.scene.removeChild(this.car);
        this.car = null;
      }
      this.scene.iblTex = null;
      this._objs.clear();
      this._glassObjs.clear();
      this._webgl1Objs.clear();
    }
    getProjectConfig() {
      if (!this._projectList) {
        this._projectList = ConfigControl.instance.getConfigTable("ProjectList" /* ProjectList */);
      }
      let project = this._projectList.getContent(this.carType);
      return project;
    }
    getTypeToProjectName(type) {
      if (!this._projectList) {
        this._projectList = ConfigControl.instance.getConfigTable("ProjectList" /* ProjectList */);
      }
      let project = this._projectList.getContent(type);
      return project.projectName;
    }
    getErrorMat() {
      let project = this.getProjectConfig();
      if (!project) {
        return null;
      }
      let tarObj = this.getObj(project.checkErrorMat);
      if (!tarObj) {
        return null;
      }
      let meshRenderer = tarObj.getComponent(Laya.MeshRenderer);
      if (!meshRenderer || !meshRenderer.sharedMaterial) {
        return null;
      }
      let mat = meshRenderer.sharedMaterial;
      if (!mat) {
        return null;
      }
      return mat;
    }
    updateScene(ambientIntensity, reflectionIntensity) {
      this.scene.ambientIntensity = ambientIntensity;
      this.scene.reflectionIntensity = reflectionIntensity;
    }
    hideCar() {
      this._isCarShow = false;
      if (this.car && this.car.active) {
        this.car.active = false;
        LogControl.instance.log("车型" /* CAR */, "隐藏车型");
      }
    }
    showCar() {
      if (this.car.active == false) {
        this.car.active = true;
        this._isCarShow = true;
        LogControl.instance.log("车型" /* CAR */, "显示车型");
      }
    }
    isCarShow() {
      return this._isCarShow;
    }
    addSelect(obj) {
      if (this._select) {
        this.updateChildObj(this._select, false);
        this.car.removeChild(this._select);
      }
      this._select = obj;
      this.car.addChild(obj);
      this.updateChildObj(obj);
    }
    addCarObject(obj) {
      this._carOther = obj;
      this.car.addChild(obj);
      this.updateChildObj(obj);
    }
    updateObjs() {
      this._objs.clear();
      this._glassObjs.clear();
      this._webgl1Objs.clear();
      this.updateChildObj(this.car);
    }
    updateChildObj(parent, isAdd = true) {
      let isWebgl2 = Common.isWebgl2;
      let len = parent.numChildren;
      for (let i = 0; i < len; i++) {
        let child = parent.getChildAt(i);
        if (isAdd) {
          this._objs.set(child.name, child);
          if (!isWebgl2) {
            if (child.getComponent(Laya.MeshRenderer) && child.getComponent(Laya.MeshRenderer).sharedMaterial) {
              let url = child.getComponent(Laya.MeshRenderer).sharedMaterial.url;
              if (url.indexOf("glass") != -1 || url.indexOf("boli") != -1) {
                this._glassObjs.set(child.name, child);
              }
            }
          }
        } else {
          this._objs.delete(child.name);
        }
        if (child.numChildren > 0) {
          this.updateChildObj(child);
        }
      }
    }
    switchWebgl1() {
      if (this._glassObjs.size == 0) {
        return;
      }
      if (Common.isWebgl2) {
        return;
      }
      this.glassSwitchWebgl1();
      this.webgl1SwitchMats();
    }
    glassSwitchWebgl1() {
      let webgl1Mat = Common.getWebgl1GlassMat();
      this._glassObjs.forEach((value, key) => {
        let meshRenderer = value.getComponent(Laya.MeshRenderer);
        if (meshRenderer && meshRenderer.sharedMaterial) {
          LogControl.instance.log("材质" /* MATERIAL */, "替换webgl1玻璃:", meshRenderer.sharedMaterial.url);
          let color = meshRenderer.sharedMaterial.getColor("u_AlbedoColor");
          meshRenderer.sharedMaterial = webgl1Mat.clone();
          meshRenderer.sharedMaterial.setColor("u_AlbedoColor", color);
        }
      });
    }
    webgl1SwitchMats() {
    }
    updateCamera() {
      let cameraMotion = TaskControl.instance.getCameraMotionTask();
      if (cameraMotion) {
        cameraMotion.run();
        return;
      }
      cameraMotion = TaskControl.instance.creTask(CameraMotion);
      cameraMotion.mainCamera = this.camera;
      cameraMotion.run();
      TaskControl.instance.playTask(cameraMotion);
      let isVehicle = MessageControl.instance.getVehicle();
      if (isVehicle) {
        TaskControl.instance.getCameraMotionTask().changeVehicle();
      } else {
        TaskControl.instance.getCameraMotionTask().changeNormal();
      }
    }
    getObj(objName) {
      if (!this._objs.has(objName)) {
        LogControl.instance.log("车型" /* CAR */, "没有找到" + objName + "的对象");
        return null;
      }
      return this._objs.get(objName);
    }
    getObjs() {
      return this._objs;
    }
    set carType(carType) {
      this._carType = carType;
    }
    get carType() {
      return this._carType;
    }
    set loadComCar(carType) {
      this._loadComCar = carType;
    }
    get loadComCar() {
      return this._loadComCar;
    }
    set carName(carName) {
      this._carName = carName;
    }
    get carName() {
      return this._carName;
    }
    set car(car) {
      this._car = car;
    }
    get car() {
      return this._car;
    }
    set hdr(hdr) {
      this._hdr = hdr;
    }
    get hdr() {
      return this._hdr;
    }
    set scene(scene) {
      this._scene = scene;
    }
    get scene() {
      return this._scene;
    }
    set camera(value) {
      this._camera = value;
    }
    get camera() {
      if (!this._camera) {
        this._camera = this.scene.getChildByName("MainCamera");
      }
      return this._camera;
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _CarControl();
      }
      return this._instance;
    }
  };

  // src/action/ActionData.ts
  var ActionData = class {
  };

  // src/action/AssociatedMove.ts
  var AssociatedMove = class {
    constructor() {
      this.taskType = "AssociatedMove" /* AssociatedMove */;
      this.targetName = "";
      this._lerpResult = new Laya.Vector3();
      this._isRunning = false;
      this._isComplete = false;
    }
    run(param) {
      if (param.target) {
        this._match = param.target;
      } else {
        this._match = param;
      }
      let tar = CarControl.instance.getObj(this._match.obj);
      this._target = tar;
      this._associatedObj = CarControl.instance.getObj(this._match.associatedObj);
      LogControl.instance.log("动作" /* ACTION */, this._match.obj + " assPos:" + this._associatedObj.transform.position.x + "," + this._associatedObj.transform.position.y + "," + this._associatedObj.transform.position.z);
      this._duration = param.duration;
      this._startTime = Date.now();
      this._lerpResult.setValue(0, 0, 0);
      if (this._match.isWorld) {
        if (this._match.offX == -1e4) {
          this._lerpResult.x = this._target.transform.position.x;
        }
        if (this._match.offY == -1e4) {
          this._lerpResult.y = this._target.transform.position.y;
        }
        if (this._match.offZ == -1e4) {
          this._lerpResult.z = this._target.transform.position.z;
        }
        if (MessageControl.instance.getVehicle()) {
          this._offList = { x: this._match.vehicleX, y: this._match.vehicleY, z: this._match.vehicleZ };
          if (this._match.scaleRef && this._match.scaleRef > 0) {
            let carScale = CarControl.instance.car.transform.localScale.x;
            let sf = carScale / this._match.scaleRef;
            this._offList = { x: this._offList.x * sf, y: this._offList.y * sf, z: this._offList.z * sf };
          }
        } else {
          this._offList = { x: this._match.offX, y: this._match.offY, z: this._match.offZ };
        }
      }
      this._isRunning = true;
      this._isComplete = false;
    }
    update() {
      if (!this._isRunning) {
        return;
      }
      let elapsedTime = Date.now() - this._startTime;
      let t = elapsedTime / this._duration;
      if (t >= 1) {
        t = 1;
        this._isComplete = true;
        this._isRunning = false;
        LogControl.instance.log("动作" /* ACTION */, this._match.obj + " endObjAss:" + this._associatedObj.transform.position.x + "," + this._associatedObj.transform.position.y + "," + this._associatedObj.transform.position.z);
        LogControl.instance.log("动作" /* ACTION */, this._match.obj + " endTarAss:" + this._target.transform.position.x + "," + this._target.transform.position.y + "," + this._target.transform.position.z);
      }
      if (this._match.isWorld) {
        if (this._match.offX != -1e4) {
          this._lerpResult.x = this._associatedObj.transform.position.x + this._offList.x;
        }
        if (this._match.offY != -1e4) {
          this._lerpResult.y = this._associatedObj.transform.position.y + this._offList.y;
        }
        if (this._match.offZ != -1e4) {
          this._lerpResult.z = this._associatedObj.transform.position.z + this._offList.z;
        }
      }
      this._target.transform.position = this._lerpResult;
    }
    toComplete() {
      if (!this._associatedObj) {
        return;
      }
      if (!this._target) {
        return;
      }
      if (!this._match) {
        return;
      }
      if (this._match && this._match.isWorld) {
        let finalPos = this._target.transform.position.clone();
        if (this._match.offX != -1e4) {
          finalPos.x = this._associatedObj.transform.position.x + this._offList.x;
        }
        if (this._match.offY != -1e4) {
          finalPos.y = this._associatedObj.transform.position.y + this._offList.y;
        }
        if (this._match.offZ != -1e4) {
          finalPos.z = this._associatedObj.transform.position.z + this._offList.z;
        }
        this._target.transform.position = finalPos;
      }
    }
    get isComplete() {
      return this._isComplete;
    }
    recycle() {
      this._match = null;
      this._associatedObj = null;
      this._target = null;
      this._isRunning = false;
      this._isComplete = false;
    }
  };

  // src/action/ColorChange.ts
  var ColorChange = class {
    constructor() {
      this.taskType = "ColorChange" /* ColorChange */;
    }
    run(param) {
      let currCarStr = CarControl.instance.carName;
      this._url = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + param.target + ".lmat";
      if (!Common.isWebgl2) {
        let changeWebgl1 = CarControl.instance.getProjectConfig().changeWebgl1;
        if (changeWebgl1 != "") {
          let mats = changeWebgl1.split(",");
          mats.forEach((mat) => {
            if (mat == param.target) {
              this._url = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + param.target + "Webgl1.lmat";
              LogControl.instance.log("材质" /* MATERIAL */, "webgl1材质替换:", this._url);
            }
          });
        }
      }
      if (!Common.isLocal) {
        let player1 = Laya.loader.getRes(this._url);
        this.onMatLoaded(param, player1);
      } else {
        OrderedLoader.load(this._url, Laya.Loader.MATERIAL).then((mat) => {
          this.onMatLoaded(param, mat);
        });
      }
    }
    onMatLoaded(param, mat) {
      let currTargets = param.objs.split(",");
      let len = currTargets.length;
      let currTarget;
      for (let i = 0; i < len; i++) {
        currTarget = CarControl.instance.getObj(currTargets[i]);
        if (currTarget) {
          let mr = currTarget.getComponent(Laya.MeshRenderer);
          let mats = mr.sharedMaterials;
          for (let j = 0; j < mats.length; j++) {
            let sharedMat = mats[j];
            if (!sharedMat) {
              LogControl.instance.log("材质" /* MATERIAL */, "材质槽位未解析：" + currTargets[i] + "，索引：" + j);
              continue;
            }
            if (sharedMat.url && sharedMat.url.indexOf("car_paint") != -1) {
              mats[j] = mat;
            }
          }
          mr.sharedMaterials = mats;
        }
      }
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/ExcuteCodes.ts
  var ExcuteCodes = class {
    constructor() {
      this.taskType = "ExcuteCodes" /* ExcuteCodes */;
    }
    run(param) {
      let imgMatch = param.target;
      let value = imgMatch.value;
      if (value == "") {
        TaskControl.instance.removeTask(this);
        return;
      }
      let codes = value.split(",");
      codes.forEach((ele) => {
        MessageControl.instance.excuteCode(ele);
      });
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/ActionCommon.ts
  var _ActionCommon = class _ActionCommon {
    static evaluateCodeKey(key) {
      let keys = key.split("|");
      for (let i = 0; i < keys.length; i++) {
        if (MessageControl.instance.checkCodeExexute(keys[i])) {
          return true;
        }
      }
      return false;
    }
    static evaluateVersionKey(key) {
      let versions = key.split("|");
      for (let i = 0; i < versions.length; i++) {
        if (MessageControl.instance.currVersion == versions[i]) {
          return true;
        }
      }
      return false;
    }
    static parseLiteral(value, start, stopAtHyphen) {
      let i = start;
      while (i < value.length) {
        if (stopAtHyphen && value.charAt(i) == "-") {
          break;
        }
        i++;
      }
      return { result: value.substring(start, i), index: i };
    }
    static parseAndResolve(value, start, stopAtHyphen) {
      let isCode = value.indexOf(_ActionCommon.CHECK_CODE_PREFIX, start) == start;
      let isVersion = value.indexOf(_ActionCommon.CHECK_VERSION_PREFIX, start) == start;
      if (!isCode && !isVersion) {
        let literal = _ActionCommon.parseLiteral(value, start, stopAtHyphen);
        return { result: literal.result, index: literal.index, ok: true };
      }
      let prefixLength = isCode ? _ActionCommon.CHECK_CODE_PREFIX.length : _ActionCommon.CHECK_VERSION_PREFIX.length;
      let keyStart = start + prefixLength;
      let eqIndex = value.indexOf("=", keyStart);
      if (eqIndex == -1) {
        return { result: "", index: start, ok: false };
      }
      let key = value.substring(keyStart, eqIndex);
      let trueResult = _ActionCommon.parseAndResolve(value, eqIndex + 1, true);
      if (!trueResult.ok) {
        return trueResult;
      }
      if (trueResult.index >= value.length || value.charAt(trueResult.index) != "-") {
        return { result: "", index: start, ok: false };
      }
      let falseResult = _ActionCommon.parseAndResolve(value, trueResult.index + 1, stopAtHyphen);
      if (!falseResult.ok) {
        return falseResult;
      }
      let isBool = isCode ? _ActionCommon.evaluateCodeKey(key) : _ActionCommon.evaluateVersionKey(key);
      return { result: isBool ? trueResult.result : falseResult.result, index: falseResult.index, ok: true };
    }
    //是否包含条件 根据条件返回
    //条件格式：checkCodeExexute:code=value1-value2
    //条件格式2：checkVersionExexute:version=value1-value2
    //其中code部分可以用|分割多个
    //其中value可以继续checkCodeExexute:code=value1-value2
    static isContainCondition(value) {
      if (value.indexOf("checkCodeExexute") != -1 || value.indexOf("checkVersionExexute") != -1) {
        let parsed = _ActionCommon.parseAndResolve(value, 0, false);
        if (parsed.ok && parsed.index == value.length) {
          return parsed.result;
        }
      }
      return value;
    }
    //是否不包含条件
    //条件格式：checkNotCodeExexute:code=value1
    //其中code部分可以用|分割多个
    static isNotContainCondition(value) {
      if (value.indexOf("checkNotCodeExexute") != -1) {
        let body = value.replace(/^checkNotCodeExexute:/, "");
        let [key, files] = body.split("=");
        let keys = key.split("|");
        let isBool = false;
        for (let i = 0; i < keys.length; i++) {
          if (MessageControl.instance.checkCodeExexute(keys[i])) {
            isBool = true;
            break;
          }
        }
        if (!isBool) {
          return files;
        } else {
          return "";
        }
      }
      return value;
    }
  };
  _ActionCommon.CHECK_CODE_PREFIX = "checkCodeExexute:";
  _ActionCommon.CHECK_VERSION_PREFIX = "checkVersionExexute:";
  var ActionCommon = _ActionCommon;

  // src/action/HideAndShow.ts
  var HideAndShow = class {
    constructor() {
      this.taskType = "HideAndShow" /* HideAndShow */;
    }
    run(param) {
      if (param.hideObjs && param.hideObjs != "" && param.hideObjs != "keys") {
        this.onHideShow(param.hideObjs, false);
      } else if (param.keys && param.keys != "") {
        this.onHideShow(param.keys, false);
      } else if (param.target && param.target.hideObjs && param.target.hideObjs != "") {
        this.onHideShow(param.target.hideObjs, false);
      }
      if (param.target2 && param.target2 != "") {
        this.onHideShow(param.target2, true);
      } else if (param.target && param.target.value && param.target.value != "") {
        this.onHideShow(param.target.value, true);
      } else if (typeof param.target === "string" && param.target != "") {
        this.onHideShow(param.target, true);
      }
      TaskControl.instance.removeTask(this);
    }
    // &Z001PC001表示条件，满足条件才隐藏/显示前面的对象
    // &!Z001PC001表示条件，不满足条件才隐藏/显示前面的对象
    onHideShow(objs, isShow) {
      objs = ActionCommon.isContainCondition(objs);
      let objStrs = objs.split(",");
      let obj;
      objStrs.forEach((objStr) => {
        let s = "";
        if (objStr.indexOf("&") != -1) {
          let arr = objStr.split("&");
          if (arr[1].indexOf("!") != -1) {
            let objS = arr[1].replace(/^!/, "");
            if (!MessageControl.instance.checkCodeExexute(objS)) {
              s = arr[0];
            }
          } else if (MessageControl.instance.checkCodeExexute(arr[1])) {
            s = arr[0];
          }
          if (s != "") {
            obj = CarControl.instance.getObj(s);
            if (obj) {
              obj.active = isShow;
            }
          }
        } else {
          obj = CarControl.instance.getObj(objStr);
          if (obj) {
            obj.active = isShow;
          }
        }
      });
    }
    recycle() {
    }
  };

  // src/action/ImgChange.ts
  var ImgChange = class {
    constructor() {
      this.taskType = "ImgChange" /* ImgChange */;
    }
    run(param) {
      let imgMatch = param.target;
      let resUrl = param.value ? param.value : imgMatch.value;
      resUrl = ActionCommon.isContainCondition(resUrl);
      let currCarStr = CarControl.instance.carName;
      this._url = Common.CAR_URL + currCarStr + "/" + currCarStr + "img/" + resUrl;
      LogControl.instance.log("材质" /* MATERIAL */, "ImgChange url:", resUrl);
      if (!Common.isLocal) {
        this.onImgLoaded(param);
      } else {
        Laya.loader.load(this._url, Laya.Handler.create(this, this.onImgLoaded, [param]));
      }
    }
    onImgLoaded(param) {
      let imgMatch = param.target;
      let obj = param.obj ? param.obj : imgMatch.obj;
      let mat = param.mat ? param.mat : imgMatch.mat;
      let info = param.info ? param.info : imgMatch.info;
      let tex = Laya.Loader.getTexture2D(this._url);
      let targetObj = CarControl.instance.getObj(obj);
      let mats = targetObj.getComponent(Laya.MeshRenderer).sharedMaterials;
      mats.forEach((material) => {
        if (Array.isArray(mat)) {
          mat.forEach((matStr) => {
            if (material.url.indexOf(matStr) != -1) {
              material.setTexture(info, tex);
            }
          });
        } else {
          if (material.url.indexOf(mat) != -1) {
            material.setTexture(info, tex);
          }
        }
      });
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/InfoChange.ts
  var InfoChange = class {
    constructor() {
      this.taskType = "InfoChange" /* InfoChange */;
    }
    run(param) {
      let imgMatch = param.target;
      let sp3d = CarControl.instance.getObj(imgMatch.obj);
      let matStr = imgMatch.mat;
      let values = imgMatch.value.split(",");
      let newColor = new Laya.Color(Number(values[0]) / 255, Number(values[1]) / 255, Number(values[2]) / 255, Number(values[3]) / 255);
      let mats = sp3d.getComponent(Laya.MeshRenderer).sharedMaterials;
      mats.forEach((material) => {
        if (material.url.indexOf(matStr) != -1) {
          material.setColor(imgMatch.info, newColor);
        }
      });
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/InfoFrameChange.ts
  var InfoFrameChange = class {
    constructor() {
      this.taskType = "InfoFrameChange" /* InfoFrameChange */;
      this.targetName = "";
      this._isRunning = false;
      this._isComplete = false;
    }
    run(param) {
      let objName = param.obj ? param.obj : this.targetName;
      let tar = CarControl.instance.getObj(objName);
      this._duration = param.duration;
      this._info = param.info;
      this._endInfo = param.endInfo;
      this._startInfo = param.startInfo;
      this._mat = tar.getComponent(Laya.MeshRenderer).material;
      this._startTime = Date.now();
      this._isRunning = true;
      this._isComplete = false;
    }
    update() {
      if (!this._isRunning) {
        return;
      }
      let elapsedTime = Date.now() - this._startTime;
      let t = elapsedTime / this._duration;
      if (t >= 1) {
        t = 1;
        this._isComplete = true;
        this._isRunning = false;
      }
      let lerpInfo = this.lerp(this._startInfo, this._endInfo, t);
      this._mat.setFloat(this._info, lerpInfo);
    }
    toComplete() {
      if (this._mat) {
        this._mat.setFloat(this._info, this._endInfo);
      }
    }
    get isComplete() {
      return this._isComplete;
    }
    lerp(start, end, t) {
      return start + (end - start) * t;
    }
    recycle() {
      this._mat = null;
      this._isRunning = false;
      this._isComplete = false;
    }
  };

  // src/action/light/Flicker.ts
  var Flicker = class {
    constructor() {
      this.taskType = "Flicker" /* Flicker */;
      this.targetName = "";
      this._endColor = new Laya.Color();
      this._currColor = new Laya.Vector3();
      this._targetColor = new Laya.Vector3();
      this._endColorVec = new Laya.Vector3();
    }
    //本轮是否触发
    run(param) {
      this._index = 0;
      this._initNow = Laya.Browser.now();
      this._timers = param.times;
      let tarColor = param.color.split(",");
      this._targetColor.setValue(parseFloat(tarColor[0]), parseFloat(tarColor[1]), parseFloat(tarColor[2]));
      this._endColor.setValue(this._targetColor.x, this._targetColor.y, this._targetColor.z, 1);
      this.updateMats(param.objs);
      this.updateTriggerTime();
    }
    updateMats(objs) {
      this._mats = [];
      this._initColors = [];
      let obj;
      let mr;
      let mat;
      let color;
      objs.forEach((objStr) => {
        obj = CarControl.instance.getObj(objStr);
        mr = obj.getComponent(Laya.MeshRenderer);
        mat = mr.material;
        color = mat.getColor("u_AlbedoColor");
        if (color) {
          this._mats.push(mat);
          this._initColors.push(color.clone());
        }
      });
    }
    //更新触发时间
    updateTriggerTime() {
      if (this._index >= this._timers.length) {
        return;
      }
      this._isTrigger = false;
      this._t = Laya.Browser.now();
      this._currTimer = this._timers[this._index];
      this._triggerTime = this._initNow + this._currTimer.startTime;
    }
    update() {
      let currNow = Laya.Browser.now();
      if (currNow >= this._triggerTime) {
        if (!this._isTrigger) {
          this._isTrigger = true;
          this.triggerInit();
        }
        this.trigger();
        if (currNow >= this._triggerTime + this._currTimer.ivtTime) {
          this.triggerComplete();
        }
      }
    }
    //每轮只执行一次
    triggerInit() {
      this._mats.forEach((mat) => {
        mat.addDefine(Laya.PBRShaderLib.DEFINE_EMISSION);
        mat.setFloat("u_EmissionIntensity", 0);
      });
    }
    trigger() {
      let currNow = Laya.Browser.now();
      let progress = Math.min((currNow - this._t) / this._currTimer.ivtTime, 1);
      let len = this._mats.length;
      let initColor;
      let mat;
      for (let i = 0; i < len; i++) {
        mat = this._mats[i];
        initColor = this._initColors[i];
        this._currColor.setValue(initColor.r, initColor.g, initColor.b);
        Laya.Vector3.lerp(this._currColor, this._targetColor, progress, this._endColorVec);
        this._endColor.setValue(this._endColorVec.x, this._endColorVec.y, this._endColorVec.z, initColor.a);
        mat.setColor("u_AlbedoColor", this._endColor);
        mat.setFloat("u_EmissionIntensity", progress);
        mat.setColor("u_EmissionColor", this._endColor);
      }
    }
    triggerComplete() {
      this.toComplete();
      this._index++;
      this.updateTriggerTime();
    }
    toComplete() {
      let len = this._mats.length;
      let mat;
      for (let i = 0; i < len; i++) {
        mat = this._mats[i];
        mat.setFloat("u_EmissionIntensity", 0);
        mat.removeDefine(Laya.PBRShaderLib.DEFINE_EMISSION);
        mat.setColor("u_AlbedoColor", this._initColors[i]);
        mat.setColor("u_EmissionColor", this._initColors[i]);
      }
    }
    recycle() {
      this._timers = null;
      this._currTimer = null;
      this._initColors = null;
      this._mats = null;
    }
    get isComplete() {
      return this._index >= this._timers.length;
    }
  };

  // src/action/light/LightFlowing.ts
  var LightFlowing = class {
    constructor() {
      this.taskType = "LightFlowing" /* LightFlowing */;
      this.targetName = "";
      this._initColors = /* @__PURE__ */ new Map();
      this.mats = [];
    }
    run(param) {
      this.lightMatch = param;
      this.targetName = this.lightMatch.obj;
      this.currCount = 0;
      this.t = this.lightMatch.uvStart;
      let objs = this.lightMatch.objs;
      this.mats = [];
      let obj;
      let mat;
      let getColor;
      let initColor;
      let endColor;
      objs.forEach((objName) => {
        obj = CarControl.instance.getObj(objName);
        if (obj) {
          mat = obj.getComponent(Laya.MeshRenderer).material;
          getColor = mat.getColor("u_LightColor");
          if (getColor) {
            initColor = getColor.clone();
            this._initColors.set(objName, initColor);
            mat.setFloat("u_Axis", parseFloat(this.lightMatch.axis.toFixed(1)));
            mat.setFloat("u_LightSwitch", 1);
            mat.setFloat("u_RetainBack", parseFloat(this.lightMatch.retainBack.toFixed(1)));
            endColor = new Laya.Color(this.lightMatch.endColor[0], this.lightMatch.endColor[1], this.lightMatch.endColor[2], initColor.a);
            mat.setColor("u_LightColor", endColor);
            mat.setDefine(Laya.Shader3D.getDefineByName("EMISSION"), true);
            this.mats.push(mat);
          }
        }
      });
      this.InitBack();
      this.startTime = Laya.Browser.now();
      this.endTime = this.startTime + this.lightMatch.duration;
    }
    InitBack() {
      this.updateBack(false);
    }
    updateBack(bk) {
      let bkValue = bk ? 1 : 0;
      this.mats.forEach((mat) => {
        mat.setFloat("u_Back", bkValue);
      });
    }
    update() {
      this.t += 0.01 * this.lightMatch.speed;
      this.mats.forEach((mat) => {
        mat.setFloat("u_CurrT", this.t);
      });
      if (this.t >= this.lightMatch.uvEnd) {
        this.currCount++;
        this.t = this.lightMatch.uvStart;
      }
    }
    toComplete() {
    }
    get isComplete() {
      return this.currCount > this.lightMatch.count;
    }
    recycle() {
      let objs = this.lightMatch.objs;
      objs.forEach((objName) => {
        let mat = CarControl.instance.getObj(objName).getComponent(Laya.MeshRenderer).material;
        if (mat) {
          mat.setDefine(Laya.Shader3D.getDefineByName("EMISSION"), false);
          mat.setFloat("u_CurrT", 0);
          mat.setFloat("u_RetainBack", 0);
          mat.setFloat("u_LightSwitch", 0);
          let initColor = this._initColors.get(objName);
          if (initColor) {
            mat.setColor("u_LightColor", initColor);
          }
        }
      });
      this._initColors.clear();
      this.mats = [];
    }
  };

  // src/action/light/LightFlowing2.ts
  var LightFlowing2 = class extends LightFlowing {
    constructor() {
      super(...arguments);
      this.taskType = "LightFlowing2" /* LightFlowing2 */;
    }
    update() {
      if (this.t <= this.lightMatch.uvEnd) {
        this.t += 0.01 * this.lightMatch.speed;
        this.mats.forEach((mat) => {
          mat.setFloat("u_CurrT", this.t);
        });
      }
    }
    get isComplete() {
      return Laya.Browser.now() > this.endTime;
    }
  };

  // src/action/light/LightFlowingBack.ts
  var LightFlowingBack = class extends LightFlowing {
    constructor() {
      super(...arguments);
      this.taskType = "LightFlowingBack" /* LightFlowingBack */;
      this._isBack = false;
    }
    run(param) {
      let lightFlowingMatch = param;
      super.run(lightFlowingMatch);
      this.mats.forEach((mat) => {
        mat.setFloat("u_Range", 0.04);
      });
    }
    InitBack() {
      this.updateBack(true);
    }
    updateBack(bk) {
      if (this._isBack == bk) {
        return;
      }
      this._isBack = bk;
      super.updateBack(bk);
      if (this._isBack == false) {
        this.mats.forEach((mat) => {
          mat.setFloat("u_Range", 0);
        });
        this.t = 1.5;
      }
    }
    update() {
      this.t += 0.01 * this.lightMatch.speed;
      if (this.t > this.lightMatch.uvEnd) {
        this.updateBack(false);
        if (this.t > 1.98) {
          this.t = 1.98;
        }
        this.mats.forEach((mat) => {
          mat.setFloat("u_CurrT", this.t);
        });
        return;
      }
      let tt = this.t / 1 + 1;
      this.mats.forEach((mat) => {
        mat.setFloat("u_CurrT", tt - this.t);
      });
    }
    get isComplete() {
      return Laya.Browser.now() >= this.endTime;
    }
    recycle() {
      this._isBack = false;
      this.mats.forEach((mat) => {
        mat.setFloat("u_Range", 0);
      });
      super.recycle();
    }
  };

  // src/action/light/LightFlowinging.ts
  var LightFlowinging = class {
    constructor() {
      this.taskType = "LightFlowinging" /* LightFlowinging */;
      this.targetName = "";
      this._initColors = /* @__PURE__ */ new Map();
      this.mats = [];
    }
    run(param) {
      this.lightMatch = param;
      this.targetName = this.lightMatch.obj;
      let objs = this.lightMatch.objs;
      this.mats = [];
      let obj;
      let mat;
      let initColor;
      let endColor;
      let getColor;
      objs.forEach((objName) => {
        obj = CarControl.instance.getObj(objName);
        if (obj) {
          mat = obj.getComponent(Laya.MeshRenderer).material;
          mat.setDefine(Laya.Shader3D.getDefineByName("EMISSION"), true);
          getColor = mat.getColor("u_LightColor");
          if (getColor) {
            initColor = getColor.clone();
            this._initColors.set(objName, initColor);
            endColor = new Laya.Color(this.lightMatch.endColor[0], this.lightMatch.endColor[1], this.lightMatch.endColor[2], initColor.a);
            mat.setFloat("u_LightSwitch", 1);
            mat.setFloat("u_CurrT", 0.99);
            mat.setColor("u_LightColor", endColor);
            this.mats.push(mat);
          }
        }
      });
      this.startTime = Laya.Browser.now();
      this.endTime = this.startTime + this.lightMatch.duration;
    }
    toComplete() {
    }
    update() {
    }
    get isComplete() {
      return Laya.Browser.now() >= this.endTime;
    }
    recycle() {
      let objs = this.lightMatch.objs;
      objs.forEach((objName) => {
        let mat = CarControl.instance.getObj(objName).getComponent(Laya.MeshRenderer).material;
        if (mat) {
          mat.setDefine(Laya.Shader3D.getDefineByName("EMISSION"), false);
          mat.setFloat("u_LightSwitch", 0);
          mat.setFloat("u_CurrT", 0);
          let initColor = this._initColors.get(objName);
          if (initColor) {
            mat.setColor("u_LightColor", initColor);
          }
        }
      });
      this._initColors.clear();
      this.mats = [];
    }
  };

  // src/action/light/LightFlowingRang.ts
  var LightFlowingRang = class extends LightFlowing {
    constructor() {
      super(...arguments);
      this.taskType = "LightFlowingRang" /* LightFlowingRang */;
    }
    run(param) {
      super.run(param);
      this.mats.forEach((mat) => {
        mat.setFloat("u_Range", 0.01);
      });
    }
    update() {
      if (this.currCount > this.lightMatch.count) {
        return;
      }
      this.t += 0.01 * this.lightMatch.speed;
      this.mats.forEach((mat) => {
        mat.setFloat("u_CurrT", this.t);
      });
      if (this.t >= this.lightMatch.uvEnd) {
        this.currCount++;
        if (this.currCount == 2) {
          this.t = this.lightMatch.uvStart;
          this.mats.forEach((mat) => {
            mat.setFloat("u_Range", 0);
          });
        }
      }
    }
    recycle() {
      this.mats.forEach((mat) => {
        mat.setFloat("u_Range", 0);
      });
      super.recycle();
    }
    get isComplete() {
      return Laya.Browser.now() >= this.endTime;
    }
  };

  // src/action/light/LightFlowingTwo.ts
  var LightFlowingTwo = class extends LightFlowing {
    constructor() {
      super(...arguments);
      this.taskType = "LightFlowingTwo" /* LightFlowingTwo */;
    }
    run(param) {
      super.run(param);
      this.mats[1].setFloat("u_Axis", 1);
      this.mats[1].setFloat("u_LightSwitch", 1);
    }
    update() {
      if (this.t > this.lightMatch.uvEnd - 0.02) {
        this.t += 0.01 * this.lightMatch.speed * 0.5;
        this.mats[1].setFloat("u_CurrT", this.t);
      } else {
        this.t += 0.01 * this.lightMatch.speed;
        this.mats[0].setFloat("u_CurrT", this.t);
      }
      if (this.t >= this.lightMatch.uvEnd) {
        this.currCount++;
        this.t = this.lightMatch.uvStart;
      }
    }
  };

  // src/action/light/LightFlowingTwoIng.ts
  var LightFlowingTwoIng = class extends LightFlowingTwo {
    constructor() {
      super(...arguments);
      this.taskType = "LightFlowingTwoIng" /* LightFlowingTwoIng */;
    }
    run(param) {
      this.lightTwoingMatch = param;
      super.run(this.lightTwoingMatch);
    }
    update() {
      if (this.t <= this.lightTwoingMatch.uvEnd) {
        this.t += 0.01 * this.lightTwoingMatch.speed;
        if (this.t > this.lightTwoingMatch.uvEnd) {
          this.t = this.lightTwoingMatch.uvEnd;
        }
        if (this.t < this.lightTwoingMatch.durationTwo) {
          this.mats[0].setFloat("u_CurrT", this.t);
        } else {
          this.mats[1].setFloat("u_CurrT", this.t);
        }
      }
    }
    get isComplete() {
      return Laya.Browser.now() >= this.endTime;
    }
  };

  // src/action/light/Lighting.ts
  var Lighting = class extends Flicker {
    constructor() {
      super(...arguments);
      this.taskType = "Lighting" /* Lighting */;
    }
    run(param) {
      super.run(param);
      this._prevIndex = -1;
    }
    trigger() {
      if (this._index != this._prevIndex) {
        this._prevIndex = this._index;
        let len = this._mats.length;
        let mat;
        for (let i = 0; i < len; i++) {
          mat = this._mats[i];
          mat.setColor("u_AlbedoColor", this._endColor);
          mat.setColor("u_EmissionColor", this._endColor);
          mat.setFloat("u_EmissionIntensity", 1);
        }
      }
    }
  };

  // src/action/light/LightingAlpha.ts
  var LightingAlpha = class extends Flicker {
    constructor() {
      super(...arguments);
      this.taskType = "LightingAlpha" /* LightingAlpha */;
    }
    triggerInit() {
      this._endColor.a = 0;
    }
    trigger() {
      let currNow = Laya.Browser.now();
      let progress = Math.min((currNow - this._t) / this._currTimer.ivtTime, 1);
      this._endColor.a = progress;
      this._mats.forEach((mat) => {
        mat.setColor("u_AlbedoColor", this._endColor);
      });
    }
  };

  // src/action/LoadSelect.ts
  var LoadSelect = class {
    constructor() {
      this.taskType = "LoadSelect" /* LoadSelect */;
    }
    run(param) {
      let value = param.target.value ? param.target.value : param.target;
      let other = param.target.other ? param.target.other : param.other;
      value = ActionCommon.isNotContainCondition(value);
      if (value == "") {
        TaskControl.instance.removeTask(this);
        return;
      }
      if (other && other != "") {
        DownLoadControl.instance.loadSelect(value, () => {
          if (other.type == "mat") {
            let matMatch = { objs: other.objs, value: other.value };
            let param2 = {
              target: matMatch
            };
            ActionControl.instance.playOtherAction("MatChange", param2);
          } else if (other.type == "scale") {
            let objs = other.objs;
            let scaleXYZ = other.value;
            let currTarget;
            objs.forEach((targetName) => {
              currTarget = CarControl.instance.getObj(targetName);
              if (currTarget) {
                currTarget.transform.localScaleX = scaleXYZ;
                currTarget.transform.localScaleY = scaleXYZ;
                currTarget.transform.localScaleZ = scaleXYZ;
              }
            });
          } else if (other.type == "action") {
            ActionControl.instance.playOtherAction(other.action, other.param);
          }
          TaskControl.instance.removeTask(this);
        });
      } else {
        DownLoadControl.instance.loadSelect(value);
        TaskControl.instance.removeTask(this);
      }
    }
    recycle() {
    }
  };

  // src/action/MatChange.ts
  var MatChange = class {
    constructor() {
      this.taskType = "MatChange" /* MatChange */;
    }
    run(param) {
      let matMatch = param.target;
      let currCarStr = CarControl.instance.carName;
      let value = param.value ? param.value : matMatch.value;
      if (value == void 0) {
        value = param.target;
      }
      let targets = param.objs ? param.objs : matMatch.objs;
      if (value == "") {
        TaskControl.instance.removeTask(this);
        return;
      }
      value = ActionCommon.isContainCondition(value);
      if (value == "" || value == "none") {
        TaskControl.instance.removeTask(this);
        return;
      }
      if (value.indexOf("excute") != -1) {
        let excuteStr = value.split("+")[1];
        MessageControl.instance.excuteCode(excuteStr);
        TaskControl.instance.removeTask(this);
        return;
      }
      if (value == "waiguanList" || value == "waiguanList2") {
        let currWaiguanCode = DataControl.instance.getCurrWaiguanCode();
        let data = DataControl.instance.getData(currWaiguanCode);
        if (Array.isArray(data.value)) {
          if (value == "waiguanList2") {
            value = data.value[1];
          } else {
            value = data.value[0];
          }
        } else {
          value = data.value;
        }
      }
      this._url = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + value + ".lmat";
      if (!Common.isWebgl2) {
        let changeWebgl1 = CarControl.instance.getProjectConfig().changeWebgl1;
        if (changeWebgl1 == "") {
          return;
        }
        let mats = changeWebgl1.split(",");
        mats.forEach((mat) => {
          if (mat == value) {
            this._url = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + value + "Webgl1.lmat";
            LogControl.instance.log("材质" /* MATERIAL */, "webgl1材质替换:", this._url);
          }
        });
      }
      if (!Common.isLocal) {
        let player1 = Laya.loader.getRes(this._url);
        this.onMatLoaded(matMatch, targets, player1);
      } else {
        let matRes = Laya.loader.getRes(this._url, Laya.Loader.MATERIAL);
        if (matRes) {
          this.onMatLoaded(matMatch, targets, matRes);
        } else {
          OrderedLoader.load(this._url, Laya.Loader.MATERIAL).then((mat) => {
            this.onMatLoaded(matMatch, targets, mat);
          });
        }
      }
    }
    isMatChangeIndexMatch(match) {
      return "indexObjName" in match && "index" in match;
    }
    isMatInfoChangeAndSwitchMatch(match) {
      return "info" in match && "infoValue" in match;
    }
    onMatLoaded(matMatch, targets, mat) {
      let indexObjName;
      let index = 0;
      if (typeof matMatch == "string") {
        indexObjName = [];
      } else if (this.isMatInfoChangeAndSwitchMatch(matMatch)) {
        indexObjName = [];
        let info = matMatch.info;
        let infoValue = matMatch.infoValue.split(",");
        let color = mat.getColor(info);
        color.setValue(Number(infoValue[0]) / 255, Number(infoValue[1]) / 255, Number(infoValue[2]) / 255, Number(infoValue[3]) / 255);
        mat.setColor(info, color);
      } else if (this.isMatChangeIndexMatch(matMatch)) {
        indexObjName = matMatch.indexObjName;
        index = matMatch.index;
      }
      let len = targets.length;
      let currTarget;
      for (let i = 0; i < len; i++) {
        currTarget = CarControl.instance.getObj(targets[i]);
        if (currTarget) {
          let mr = currTarget.getComponent(Laya.MeshRenderer);
          let mats = mr.sharedMaterials;
          if (indexObjName && indexObjName.indexOf(targets[i]) != -1) {
            mats[index] = mat;
          } else {
            mats[0] = mat;
          }
          mr.sharedMaterials = mats;
        }
      }
      TaskControl.instance.removeTask(this);
    }
    recycle() {
      this._url = "";
    }
  };

  // src/action/MatDefineChange.ts
  var MatDefineChange = class {
    constructor() {
      this.taskType = "MatDefineChange" /* MatDefineChange */;
    }
    run(param) {
      let matMatch = param.target;
      let currCarStr = CarControl.instance.carName;
      let matUrl = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + matMatch.mat + ".lmat";
      if (!Common.isLocal) {
        let mat = Laya.loader.getRes(matUrl);
        this.onMatLoaded(matMatch, mat);
      } else {
        OrderedLoader.load(matUrl, Laya.Loader.MATERIAL).then((mat) => {
          this.onMatLoaded(matMatch, mat);
        });
      }
    }
    onMatLoaded(matMatch, mat) {
      mat.setDefine(Laya.Shader3D.getDefineByName(matMatch.defineName), matMatch.defineValue);
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/MatEmissionChange.ts
  var MatEmissionChange = class {
    constructor() {
      this.taskType = "MatEmissionChange" /* MatEmissionChange */;
    }
    run(param) {
      let matMatch = param.target;
      let currCarStr = CarControl.instance.carName;
      let mat = ActionCommon.isContainCondition(matMatch.mat);
      if (mat == "" || mat == "none") {
        TaskControl.instance.removeTask(this);
        return;
      }
      let matUrl = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + mat + ".lmat";
      if (!Common.isLocal) {
        let player1 = Laya.loader.getRes(matUrl);
        this.onMatLoaded(matMatch, player1);
      } else {
        OrderedLoader.load(matUrl, Laya.Loader.MATERIAL).then((mat2) => {
          this.onMatLoaded(matMatch, mat2);
        });
      }
    }
    onMatLoaded(matMatch, mat) {
      let color = mat.getColor("u_EmissionColor");
      Common.stringToColor(matMatch.color, color);
      if (matMatch.baseColor != "none") {
        let baseColor = mat.getColor("u_AlbedoColor");
        Common.stringToColor(matMatch.baseColor, baseColor);
        mat.setColor("u_AlbedoColor", baseColor);
      }
      mat.setDefine("EMISSION", matMatch.isEmission);
      mat.setColor("u_EmissionColor", color);
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/MatImageChange.ts
  var MatImageChange = class {
    constructor() {
      this.taskType = "MatImageChange" /* MatImageChange */;
    }
    run(param) {
      let matMatch = param.target;
      let currCarStr = CarControl.instance.carName;
      let matUrl = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + matMatch.mat + ".lmat";
      if (!Common.isLocal) {
        let player1 = Laya.loader.getRes(matUrl);
        this.onMatLoaded(currCarStr, matMatch, player1);
      } else {
        OrderedLoader.load(matUrl, Laya.Loader.MATERIAL).then((mat) => {
          this.onMatLoaded(currCarStr, matMatch, mat);
        });
      }
    }
    onMatLoaded(currCarStr, matMatch, mat) {
      let imgRes = ActionCommon.isContainCondition(matMatch.img);
      let imgUrl = Common.CAR_URL + currCarStr + "/" + currCarStr + "img/" + imgRes;
      let player2 = Laya.loader.getRes(imgUrl);
      if (player2) {
        mat.setTexture(matMatch.info, player2.bitmap);
      } else {
        player2 = Laya.Loader.getTexture2D(imgUrl);
        OrderedLoader.load(imgUrl, Laya.Loader.IMAGE).then((img) => {
          mat.setTexture(matMatch.info, img.bitmap);
        });
      }
      if (matMatch.value && matMatch.value.indexOf("u_AlbedoColor") != -1) {
        let values = matMatch.value.split(":");
        let infoValue = values[1].split(",");
        let color = mat.getColor(values[0]);
        color.setValue(Number(infoValue[0]) / 255, Number(infoValue[1]) / 255, Number(infoValue[2]) / 255, Number(infoValue[3]) / 255);
        mat.setColor(values[0], color);
      }
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/MatInfoChange.ts
  var MatInfoChange = class {
    constructor() {
      this.taskType = "MatInfoChange" /* MatInfoChange */;
    }
    run(param) {
      let matMatch = param.target;
      let mat = ActionCommon.isContainCondition(matMatch.mat);
      let currCarStr = CarControl.instance.carName;
      let matUrl = Common.CAR_URL + currCarStr + "/" + currCarStr + "mat/" + mat + ".lmat";
      if (!Common.isLocal) {
        let player1 = Laya.loader.getRes(matUrl);
        this.onMatLoaded(matMatch, player1);
      } else {
        OrderedLoader.load(matUrl, Laya.Loader.MATERIAL).then((mat2) => {
          this.onMatLoaded(matMatch, mat2);
        });
      }
    }
    onMatLoaded(matMatch, mat) {
      let info = matMatch.info;
      let infoValue = matMatch.value.split(",");
      let color = mat.getColor(info);
      color.setValue(Number(infoValue[0]) / 255, Number(infoValue[1]) / 255, Number(infoValue[2]) / 255, Number(infoValue[3]) / 255);
      mat.setColor(info, color);
    }
    recycle() {
    }
  };

  // src/action/Move.ts
  var Move = class {
    constructor() {
      this.taskType = "Move" /* Move */;
      this.targetName = "";
      this._startPosition = new Laya.Vector3();
      this._endPosition = new Laya.Vector3();
      this._lerpResult = new Laya.Vector3();
      this._isRunning = false;
      this._isComplete = false;
    }
    run(param) {
      let objName = param.obj ? param.obj : this.targetName;
      this._tarName = objName;
      let tar = CarControl.instance.getObj(objName);
      this._target = tar;
      this._duration = param.duration;
      this._endPosition.set(param.x, param.y, param.z);
      this._startPosition.set(this._target.transform.localPosition.x, this._target.transform.localPosition.y, this._target.transform.localPosition.z);
      this._startTime = Date.now();
      this._isRunning = true;
      this._isComplete = false;
    }
    update() {
      if (!this._isRunning) {
        return;
      }
      let elapsedTime = Date.now() - this._startTime;
      let t = elapsedTime / this._duration;
      if (t >= 1) {
        t = 1;
        this._isComplete = true;
        this._isRunning = false;
      }
      this.lerp(this._startPosition, this._endPosition, t);
      this._target.transform.localPosition = this._lerpResult;
    }
    toComplete() {
      if (this._target) {
        this._target.transform.localPosition = this._endPosition;
      }
    }
    get isComplete() {
      return this._isComplete;
    }
    lerp(start, end, t) {
      this._lerpResult.x = start.x + (end.x - start.x) * t;
      this._lerpResult.y = start.y + (end.y - start.y) * t;
      this._lerpResult.z = start.z + (end.z - start.z) * t;
      return this._lerpResult;
    }
    recycle() {
      this._target = null;
      this._isRunning = false;
      this._isComplete = false;
    }
  };

  // src/action/Move2.ts
  var Move2 = class extends Move {
    constructor() {
      super(...arguments);
      this.taskType = "Move2" /* Move2 */;
    }
  };

  // src/action/Move3.ts
  var Move3 = class extends Move {
    constructor() {
      super(...arguments);
      this.taskType = "Move3" /* Move3 */;
    }
  };

  // src/action/Rotation.ts
  var Rotation = class {
    constructor() {
      this.taskType = "Rotation" /* Rotation */;
      this.targetName = "";
      this._startRotation = new Laya.Vector3();
      this._endRotation = new Laya.Vector3();
      this._lerpResult = new Laya.Vector3();
      this._isRunning = false;
      this._isComplete = false;
    }
    run(param) {
      let objName = param.obj ? param.obj : this.targetName;
      let tar = CarControl.instance.getObj(objName);
      this._target = tar;
      this._duration = param.duration;
      this._endRotation.set(param.x, param.y, param.z);
      this._startRotation.set(this._target.transform.localRotationEulerX, this._target.transform.localRotationEulerY, this._target.transform.localRotationEulerZ);
      this._startTime = Date.now();
      this._isRunning = true;
      this._isComplete = false;
    }
    update() {
      if (!this._isRunning) {
        return;
      }
      let elapsedTime = Date.now() - this._startTime;
      let t = elapsedTime / this._duration;
      if (t >= 1) {
        t = 1;
        this._isComplete = true;
        this._isRunning = false;
      }
      this.lerp(this._startRotation, this._endRotation, t);
      this._target.transform.localRotationEuler = this._lerpResult;
    }
    toComplete() {
      if (this._target) {
        this._target.transform.localRotationEuler = this._endRotation;
      }
    }
    get isComplete() {
      return this._isComplete;
    }
    lerp(start, end, t) {
      this._lerpResult.x = start.x + (end.x - start.x) * t;
      this._lerpResult.y = start.y + (end.y - start.y) * t;
      this._lerpResult.z = start.z + (end.z - start.z) * t;
      return this._lerpResult;
    }
    recycle() {
      this._target = null;
      this._isRunning = false;
      this._isComplete = false;
    }
  };

  // src/action/Rotation2.ts
  var Rotation2 = class extends Rotation {
    constructor() {
      super(...arguments);
      this.taskType = "Rotation2" /* Rotation2 */;
    }
  };

  // src/action/Rotation3.ts
  var Rotation3 = class extends Rotation {
    constructor() {
      super(...arguments);
      this.taskType = "Rotation3" /* Rotation3 */;
    }
  };

  // src/action/ScaleChange.ts
  var ScaleChange = class {
    constructor() {
      this.taskType = "ScaleChange" /* ScaleChange */;
    }
    run(param) {
      let imgMatch = param.target;
      let scaleXYZ = param.value ? param.value : imgMatch.value;
      let targets = param.objs ? param.objs : imgMatch.objs;
      let currTarget;
      targets.forEach((targetName) => {
        currTarget = CarControl.instance.getObj(targetName);
        if (currTarget) {
          currTarget.transform.localScaleX = scaleXYZ;
          currTarget.transform.localScaleY = scaleXYZ;
          currTarget.transform.localScaleZ = scaleXYZ;
        }
      });
      TaskControl.instance.removeTask(this);
    }
    recycle() {
    }
  };

  // src/action/ScaleFrameChange.ts
  var ScaleFrameChange = class {
    constructor() {
      this.taskType = "ScaleFrameChange" /* ScaleFrameChange */;
      this.targetName = "";
      this._startScale = new Laya.Vector3();
      this._endScale = new Laya.Vector3();
      this._lerpResult = new Laya.Vector3();
      this._isRunning = false;
      this._isComplete = false;
    }
    run(param) {
      let objName = param.obj ? param.obj : this.targetName;
      let tar = CarControl.instance.getObj(objName);
      this._target = tar;
      this._duration = param.duration;
      this._endScale.set(param.scaleX, param.scaleY, param.scaleZ);
      this._startScale.set(this._target.transform.localScaleX, this._target.transform.localScaleY, this._target.transform.localScaleZ);
      this._startTime = Date.now();
      this._isRunning = true;
      this._isComplete = false;
    }
    update() {
      if (!this._isRunning) {
        return;
      }
      let elapsedTime = Date.now() - this._startTime;
      let t = elapsedTime / this._duration;
      if (t >= 1) {
        t = 1;
        this._isComplete = true;
        this._isRunning = false;
      }
      this.lerp(this._startScale, this._endScale, t);
      this._target.transform.localScaleX = this._lerpResult.x;
      this._target.transform.localScaleY = this._lerpResult.y;
      this._target.transform.localScaleZ = this._lerpResult.z;
    }
    toComplete() {
      if (this._target) {
        this._target.transform.localScaleX = this._endScale.x;
        this._target.transform.localScaleY = this._endScale.y;
        this._target.transform.localScaleZ = this._endScale.z;
      }
    }
    get isComplete() {
      return this._isComplete;
    }
    lerp(start, end, t) {
      this._lerpResult.x = start.x + (end.x - start.x) * t;
      this._lerpResult.y = start.y + (end.y - start.y) * t;
      this._lerpResult.z = start.z + (end.z - start.z) * t;
      return this._lerpResult;
    }
    recycle() {
      this._target = null;
      this._isRunning = false;
      this._isComplete = false;
    }
  };

  // src/action/ActionControl.ts
  var ActionControl = class _ActionControl {
    constructor() {
      this.lightEffectsEnabled = false;
      this._isInit = false;
      this._classMap = {
        ["Rotation" /* Rotation */]: Rotation,
        ["Rotation2" /* Rotation2 */]: Rotation2,
        ["Rotation3" /* Rotation3 */]: Rotation3,
        ["Move" /* Move */]: Move,
        ["Move2" /* Move2 */]: Move2,
        ["Move3" /* Move3 */]: Move3,
        ["MatChange" /* MatChange */]: MatChange,
        ["HideAndShow" /* HideAndShow */]: HideAndShow,
        ["ImgChange" /* ImgChange */]: ImgChange,
        ["ColorChange" /* ColorChange */]: ColorChange,
        ["LoadSelect" /* LoadSelect */]: LoadSelect,
        ["Flicker" /* Flicker */]: Flicker,
        ["Lighting" /* Lighting */]: Lighting,
        ["LightingAlpha" /* LightingAlpha */]: LightingAlpha,
        ["InfoChange" /* InfoChange */]: InfoChange,
        ["MatImageChange" /* MatImageChange */]: MatImageChange,
        ["MatEmissionChange" /* MatEmissionChange */]: MatEmissionChange,
        ["ScaleChange" /* ScaleChange */]: ScaleChange,
        ["MatDefineChange" /* MatDefineChange */]: MatDefineChange,
        ["LightFlowing" /* LightFlowing */]: LightFlowing,
        ["LightFlowinging" /* LightFlowinging */]: LightFlowinging,
        ["LightFlowingTwo" /* LightFlowingTwo */]: LightFlowingTwo,
        ["LightFlowingTwoIng" /* LightFlowingTwoIng */]: LightFlowingTwoIng,
        ["LightFlowingBack" /* LightFlowingBack */]: LightFlowingBack,
        ["LightFlowingRang" /* LightFlowingRang */]: LightFlowingRang,
        ["LightFlowing2" /* LightFlowing2 */]: LightFlowing2,
        ["ScaleFrameChange" /* ScaleFrameChange */]: ScaleFrameChange,
        ["InfoFrameChange" /* InfoFrameChange */]: InfoFrameChange,
        ["MatInfoChange" /* MatInfoChange */]: MatInfoChange,
        ["AssociatedMove" /* AssociatedMove */]: AssociatedMove,
        ["ExcuteCodes" /* ExcuteCodes */]: ExcuteCodes
      };
      this._clickMap = /* @__PURE__ */ new Map();
      this._layacanvas = null;
      this._prevClickTime = 0;
    }
    addActionDatas() {
      if (this._isInit) {
        return;
      }
      this._isInit = true;
      let actionList = ConfigControl.instance.getConfigTable("ActionList" /* ActionList */);
      let allActions = actionList.getAllContent();
      this._dataMap = /* @__PURE__ */ new Map();
      allActions.forEach((carAction, key) => {
        this.addActionData(carAction);
      });
    }
    addActionData(config) {
      let gameObjStr;
      let gameObjStrs;
      let actionData;
      let actionsKeys;
      if (!config || !config.actions) {
        LogControl.instance.log("配置" /* CONFIG */, "没有配置表数据");
        Common.reloadLaya();
        return;
      }
      config.actions.split(",").forEach((action, index) => {
        gameObjStr = config[action];
        gameObjStrs = gameObjStr.split(",");
        actionData = new ActionData();
        this._dataMap.set(gameObjStr, actionData);
        actionsKeys = action + "Actions";
        actionData.target = gameObjStrs;
        actionData.actions = config[actionsKeys].split(",");
        actionsKeys = action + "Params";
        actionData.params = config[actionsKeys];
      });
    }
    addEvent() {
      let car = CarControl.instance.car;
      let doors = DataControl.instance.getDoors();
      let sp;
      doors.forEach((doorData) => {
        sp = car.getChildByName(doorData.clickName);
        LogControl.instance.log("交互" /* INTERACTION */, "添加点击事件:" + doorData.clickName);
        this._clickMap.set(doorData.clickName, doorData);
      });
    }
    removeEvent() {
      let car = CarControl.instance.car;
      let doors = DataControl.instance.getDoors();
      let sp;
      doors.forEach((doorData) => {
        sp = car.getChildByName(doorData.clickName);
        LogControl.instance.log("交互" /* INTERACTION */, "移除点击事件:" + doorData.clickName);
        this._clickMap.delete(doorData.clickName);
      });
    }
    addTestEvent() {
      LogControl.instance.log("交互" /* INTERACTION */, "添加测试按键事件");
      Laya.stage.on(Laya.Event.KEY_DOWN, this, this.onKeyDown);
      Laya.stage.on(Laya.Event.FOCUS, this, this.onFocus2);
      Laya.stage.on(Laya.Event.BLUR, this, this.onBlur2);
      Laya.stage.on(Laya.Event.VISIBILITY_CHANGE, this, this.visibleChange);
      Laya.stage.on(Laya.Event.FOCUS_CHANGE, this, this.focusChange);
      Laya.stage.on(Laya.Event.CLICK, this, this.onMouseDown);
      Laya.stage.on(Laya.Event.RESIZE, this, this.onResize);
    }
    onResize() {
      LogControl.instance.log("应用状态" /* APP */, "分辨率变化");
      LogControl.instance.log("应用状态" /* APP */, " clientW:" + Laya.Browser.clientWidth + " clientH:" + Laya.Browser.clientHeight + " screenW:" + Common.screenWidth + " screenH:" + Common.screenHeight);
      if (Common.isAndroid() && MessageControl.instance.getVehicle()) {
        TaskControl.instance.getCameraMotionTask().changeVehicle();
      }
    }
    onMouseDown() {
      console.log("点击了鼠标:" + Laya.stage.mouseX + " " + Laya.stage.mouseY);
      if (!this._layacanvas) {
        this._layacanvas = Laya.Browser.getElementById("layaCanvas");
      }
      let rect = this._layacanvas.getBoundingClientRect();
      let offsetX = Laya.stage.mouseX - rect.left;
      let offsetY = Laya.stage.mouseY - rect.top;
      console.log("rect:", rect.left, rect.top, rect.width, rect.height, Laya.stage.width, Laya.stage.height);
      let point = new Laya.Vector2(offsetX, offsetY);
      let outs = new Laya.HitResult();
      let ray = new Laya.Ray(new Laya.Vector3(0, 0, 0), new Laya.Vector3(0, 0, 0));
      CarControl.instance.camera.viewportPointToRay(point, ray);
      CarControl.instance.scene.physicsSimulation.rayCast(ray, outs, 15.5);
      if (!outs.collider) {
        return;
      }
      if (!outs.collider.owner) {
        return;
      }
      console.log("碰撞了:" + outs.collider.owner.name);
      let doorData = this._clickMap.get(outs.collider.owner.name);
      if (!doorData) {
        console.log("没点击到任何对象");
        return;
      }
      console.log("点击了" + doorData.objName);
      this.onClick(doorData);
    }
    focusChange() {
      LogControl.instance.log("应用状态" /* APP */, "应用焦点变化:", Laya.stage.isFocused);
      LogControl.instance.log("应用状态" /* APP */, " clientW:" + Laya.Browser.clientWidth + " clientH:" + Laya.Browser.clientHeight + " screenW:" + Common.screenWidth + " screenH:" + Common.screenHeight);
    }
    visibleChange() {
      LogControl.instance.log("应用状态" /* APP */, "应用可见性变化:", Laya.stage.isVisibility);
      LogControl.instance.log("应用状态" /* APP */, " clientW:" + Laya.Browser.clientWidth + " clientH:" + Laya.Browser.clientHeight + " screenW:" + Common.screenWidth + " screenH:" + Common.screenHeight);
    }
    onFocus2() {
      LogControl.instance.log("应用状态" /* APP */, "特殊监听应用回到前台");
      LogControl.instance.log("应用状态" /* APP */, " clientW:" + Laya.Browser.clientWidth + " clientH:" + Laya.Browser.clientHeight + " screenW:" + Common.screenWidth + " screenH:" + Common.screenHeight);
    }
    onBlur2() {
      LogControl.instance.log("应用状态" /* APP */, "特殊监听应用进入后台");
      LogControl.instance.log("应用状态" /* APP */, " clientW:" + Laya.Browser.clientWidth + " clientH:" + Laya.Browser.clientHeight + " screenW:" + Common.screenWidth + " screenH:" + Common.screenHeight);
    }
    onBlur() {
      LogControl.instance.log("应用状态" /* APP */, "应用进入后台");
      Common.BlurTime = Laya.Browser.now();
      Laya.timer.clear(this, this.onDelayFocus);
      WebGLBlackDetector.instance.clearCheckRenderOnce();
      Common.isBlur = true;
    }
    onDailyLoseContext() {
      console.log("测试:主动丢失WebGL上下文");
      let gl = Common.gl;
      if (gl && Common.isIos()) {
        let ext = gl.getExtension("WEBGL_lose_context");
        if (ext) {
          ext.loseContext();
          LogControl.instance.log("渲染" /* RENDER */, "测试:主动丢失WebGL上下文");
        }
      }
    }
    onFocus() {
      console.log("BlurTime:", Common.BlurTime, "FocusTime:", Laya.Browser.now());
      this.toFocus();
    }
    toFocus() {
      let gl = Common.gl;
      if (gl && Common.isIos()) {
        LogControl.instance.log("渲染" /* RENDER */, "WebGL上下文存在");
        LogControl.instance.log("渲染" /* RENDER */, "WebGL上下文是否丢失:", gl.isContextLost());
        if (gl.isContextLost() && Common.reloadCount < 4) {
          LogControl.instance.log("渲染" /* RENDER */, "WebGL上下文已丢失，触发reload");
          Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod.postMessage({ "code": 200, "messageName": "setUserDefault3dValue", "key": "reloadCount", "value": "reloadCount=" + (Common.reloadCount + 1).toString() + ",time=" + Laya.Browser.now() });
          Laya.timer.once(500, this, this.toFocus2);
          return;
        }
        if (gl.isContextLost() && Common.reloadCount >= 4) {
          let currNow = Laya.Browser.now();
          if (currNow - Common.reloadTime > 72e5) {
            LogControl.instance.log("消息" /* MESSAGE */, "reloadCount超过30分钟，重置reloadCount为0");
            Common.reloadCount = 0;
            Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod.postMessage({ "code": 200, "messageName": "setUserDefault3dValue", "key": "reloadCount", "value": "reloadCount=0,time=" + currNow });
            Laya.timer.once(500, this, this.toFocus2);
            return;
          }
        }
        if (gl.isContextLost()) {
          return;
        }
        FrameControl.instance.normalFrame();
        Laya.timer.frameOnce(1, this, () => {
          FrameControl.instance.checkFrame();
        });
      } else {
        LogControl.instance.log("应用状态" /* APP */, "不是ios");
      }
      LogControl.instance.log("应用状态" /* APP */, "应用回到前台");
      Common.FocusTime = Laya.Browser.now();
      Common.isBlur = false;
      Laya.timer.once(1e3, this, this.onDelayFocus);
    }
    toFocus2() {
      Common.reloadIosLaya();
    }
    onDelayFocus() {
      WebGLBlackDetector.instance.checkBlack();
    }
    test4() {
      if (CarControl.instance.scene.alpha > 0) {
        CarControl.instance.scene.alpha -= 5e-3;
        console.log("透明度:", CarControl.instance.scene.alpha);
      }
    }
    onKeyDown(e) {
      LogControl.instance.log("交互" /* INTERACTION */, "按下了" + e.keyCode);
      if (e.keyCode == Laya.Keyboard.Q) {
        Laya.Browser.window.laya3dCallJSMethod('{"carAppearence":{"productList":["Z008PC066","Z008PC070","Z008PC067","Z008PC072", "Z008PC027", "Z008PC026", "Z008PC056", "Z008PC037", "Z008PC035"],"carOrdersType":0,"versionId":"","carUrl":""}}');
      } else if (e.keyCode == Laya.Keyboard.W) {
        Laya.Browser.window.laya3dCallJSMethod('{"carAppearence":{"productList":["Z008PC065","Z008PC070","Z008PC067","Z008PC072", "Z008PC027", "Z008PC026", "Z008PC056"],"carOrdersType":0,"versionId":"","carUrl":""}}');
      } else if (e.keyCode == Laya.Keyboard.E) {
        Laya.Browser.window.laya3dCallJSMethod('{"carAppearence":{"productList":["Z008PC066","Z008PC015","Z008PC069","Z008PC037"],"carOrdersType":0,"versionId":"","carUrl":""}}');
      } else if (e.keyCode == Laya.Keyboard.R) {
        Laya.Browser.window.laya3dCallJSMethod('{"carAppearence":{"versionId":"","productList":["Z001PC088","Z001PC079"],"carOrdersType":0}}');
      } else if (e.keyCode == Laya.Keyboard.T) {
      }
    }
    onClick(doorData) {
      let currT = Laya.Browser.now();
      if (currT - this._prevClickTime < 200) {
        LogControl.instance.log("交互" /* INTERACTION */, "点击太快了");
        return;
      }
      this._prevClickTime = currT;
      LogControl.instance.log("交互" /* INTERACTION */, "点击了" + doorData.objName);
      let playTask;
      if (doorData.currState == "close" /* CLOSE */) {
        playTask = "open" /* OPEN */;
      } else {
        playTask = "close" /* CLOSE */;
      }
      this.playAction(doorData, playTask);
    }
    //不通过action表去匹配task
    playOtherAction(actionStr, match) {
      const lightEffectTypes = ["Flicker", "Lighting", "LightingAlpha", "LightFlowing", "LightFlowing2", "LightFlowingBack", "LightFlowingTwo", "LightFlowingTwoIng", "LightFlowingRang", "LightFlowinging"];
      if (!this.lightEffectsEnabled && lightEffectTypes.includes(actionStr)) return;
      let actionType = TaskType[actionStr];
      let actionClass = this._classMap[actionType];
      let action = TaskControl.instance.creTask(actionClass);
      TaskControl.instance.playTask(action, match);
    }
    playAction(objNameOrData, type = "change" /* CHANGE */, messageStatus = 0 /* COME */) {
      if (!this._dataMap) {
        LogControl.instance.log("动作" /* ACTION */, "没有行为数据");
        return;
      }
      let gameObjectNames;
      let value = void 0;
      let moreAction = false;
      if (objNameOrData instanceof ObjData) {
        gameObjectNames = [objNameOrData.objName];
      } else if (objNameOrData instanceof ObjJsonData) {
        gameObjectNames = objNameOrData.action;
        if (objNameOrData.status instanceof ObjStatus) {
          if (objNameOrData.status.isClear == 1) {
            TaskControl.instance.clearTargetAllTasks(gameObjectNames[0]);
          }
        }
        if (gameObjectNames.length > 1) {
          moreAction = true;
        }
      } else if (typeof objNameOrData == "string") {
        gameObjectNames = [objNameOrData];
      }
      let idx = 0;
      gameObjectNames.forEach((gameObjectName2) => {
        if (moreAction && objNameOrData instanceof ObjJsonData && Array.isArray(objNameOrData.value)) {
          this.playActionOne(gameObjectName2, objNameOrData, type, objNameOrData.value[idx], messageStatus);
        } else {
          this.playActionOne(gameObjectName2, objNameOrData, type, void 0, messageStatus);
        }
        idx++;
      });
    }
    playActionOne(gameObjectName, objNameOrData, type, value, messageStatus = 0 /* COME */) {
      if (gameObjectName.indexOf("&") != -1) {
        let names = gameObjectName.split("&");
        let orNames = names[1].split("|");
        let isCheckCode = false;
        for (let i = 0; i < orNames.length; i++) {
          if (MessageControl.instance.checkCodeExexute(orNames[i])) {
            gameObjectName = names[0];
            isCheckCode = true;
            break;
          }
        }
        if (isCheckCode == false) {
          return;
        }
      }
      let actionData = this._dataMap.get(gameObjectName);
      if (!actionData) {
        LogControl.instance.log("动作" /* ACTION */, "没有找到" + gameObjectName + "的对象数据");
        return;
      }
      let currPlayTask;
      let len = actionData.actions.length;
      if (messageStatus == 3 /* NEXT */) {
        len = 1;
      }
      let action;
      let actionClass;
      let prevType = "None" /* None */;
      for (let i = 0; i < len; i++) {
        let actionType = TaskType[actionData.actions[i]];
        if (!actionType) {
          LogControl.instance.log("动作" /* ACTION */, "无效的任务类型: " + actionData.actions[i]);
          continue;
        }
        if (actionType != prevType) {
          currPlayTask = TaskControl.instance.targetGetTask(gameObjectName, actionType);
          if (currPlayTask) {
            TaskControl.instance.removeTask(currPlayTask);
            currPlayTask = null;
          }
        }
        prevType = actionType;
        actionClass = this._classMap[actionType];
        action = TaskControl.instance.creTask(actionClass);
        if ("targetName" in action) {
          action.targetName = actionData.target[0];
        }
        let param = JSON.parse(JSON.stringify(actionData.params[i][type]));
        if (objNameOrData instanceof ObjJsonData) {
          if (objNameOrData.keys != "") {
            param.keys = objNameOrData.keys;
          }
          let paramMatch = "";
          if (value != void 0) {
            paramMatch = value;
          } else if (Array.isArray(objNameOrData.value)) {
            paramMatch = objNameOrData.value[i];
          } else {
            paramMatch = objNameOrData.value;
          }
          param.target = paramMatch;
          if (objNameOrData.value2 != "") {
            param.target2 = objNameOrData.value2;
          }
        }
        TaskControl.instance.playTask(action, param);
      }
      if (objNameOrData instanceof ObjData) {
        objNameOrData.currState = type;
      }
    }
    static get instance() {
      if (!this._instance) {
        this._instance = new _ActionControl();
      }
      return this._instance;
    }
  };

  // src/Main.ts
  Laya.addBeforeInitCallback((stageConfig) => {
    if (Laya.Browser.window.bgColor) {
      let hex = Laya.Browser.window.bgColor.replace(/^#/, "");
      let bigint = parseInt(hex, 16);
      let r = bigint >> 16 & 255;
      let g = bigint >> 8 & 255;
      let b = bigint & 255;
      stageConfig.backgroundColor = "rgba(" + r + "," + g + "," + b + ", 1)";
      console.log("替换颜色:" + stageConfig.backgroundColor);
    }
  });
  var { regClass: regClass2, property: property2 } = Laya;
  var Main = class extends Laya.Script {
    onStart() {
      if (Laya.Browser.window.userOpen == 1) {
        LogControl.instance.platform = "iOS";
        LogControl.instance.deviceInfo = Laya.Browser.window.userMobile;
        LogControl.instance.deviceId = Laya.Browser.window.userModel;
        LogControl.instance.env = Laya.Browser.window.userEnv;
        LogControl.instance.open(true);
      } else if (Common.isPureHarmonyOS()) {
        LogControl.instance.platform = "HarmonyOS";
        LogControl.instance.deviceInfo = "TLEEEEEE";
        LogControl.instance.deviceId = "15757575757";
        LogControl.instance.env = "test";
        LogControl.instance.open(true);
      }
      console.log("版本");
      Common.setSkyDome(this.skyDome);
      Common.setSkyMat(this.skyMat);
      Common.setSphere(this.sphere);
      Common.isLocal = false;
      LayaZip.Init();
      LayaZip.BasePathMode = 1;
      LayaZip.LazyMode = true;
      LayaZip.LazyFliter = ["lh", "ls", "ktx", "lmat", "fbx", "jpg", "png", "tga", "hdr"];
      Laya.stage.on(Laya.Event.FOCUS, this, () => {
        LogControl.instance.log("应用状态" /* APP */, "特殊监听页面前台");
      });
      Laya.stage.on(Laya.Event.BLUR, this, () => {
        LogControl.instance.log("应用状态" /* APP */, "特殊监听页面后台");
      });
      Laya.stage.on(Laya.Event.CLOSE, this, () => {
        LogControl.instance.log("应用状态" /* APP */, "特殊监听页面关闭");
      });
      Common.sendMessageToNative("LayaStart");
      Common.addEventWebgl();
      LogControl.instance.log("渲染" /* RENDER */, "初始化webgl结束");
      if (Common.isKirinProcessor()) {
        LogControl.instance.log("启动" /* START */, "是低端处理器");
        Laya.Config3D.pixelRatio = 0.85;
      }
      if (Common.getPlatform() == "Android") {
        LogControl.instance.log("启动" /* START */, "是android");
        Laya.Config3D.pixelRatio = 0.9;
      }
      if (Common.isHuaweiDevice()) {
        console.log("是华为设222备去221掉粗糙");
        let sphre = Common.getSphere();
        sphre.getComponent(Laya.MeshRenderer).sharedMaterial = this.floor2;
        this.floor2.setTexture("Texture2D", null);
        let light = this.directionLight.getComponent(Laya.DirectionLightCom);
        light.intensity = 0.1;
        this.sphere.getComponent(Laya.MeshRenderer).sharedMaterial.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_TRANSPARENT;
        this.sphere.getComponent(Laya.MeshRenderer).sharedMaterial.renderQueue = 2996;
      }
      Laya.Browser.window.laya3dCallJSMethod = (str) => MessageControl.instance.receive(str);
      if (Common.isIos()) {
        Laya.Browser.window.webkit.messageHandlers.laya3dCallNativeMethod.postMessage({ "code": 200, "messageName": "getUserDefault3dValue", "key": "reloadCount" });
      }
      if (!window.__zeekr7xCameraGesturesBound) {
        window.__zeekr7xCameraGesturesBound = true;
        let pinchDistance = 0;
        const adjustDistance = (factor) => {
          try {
            const motion = TaskControl.instance.getCameraMotionTask();
            if (!motion || !Number.isFinite(factor) || factor <= 0) return;
            const current = Number(motion._nextDic.z || motion._negDistance.z || motion._distance || 40);
            const next = Math.max(24, Math.min(64, current * factor));
            motion.changeDistance([Number(motion._distanceX) || 0, 0, next]);
          } catch (_error) { }
        };
        window.addEventListener("wheel", (event) => {
          if (!event.target || !event.target.closest || !event.target.closest("canvas")) return;
          event.preventDefault();
          const delta = Math.max(-0.18, Math.min(0.18, Number(event.deltaY) * 0.0015));
          if (delta) adjustDistance(Math.exp(delta));
        }, { passive: false });
        window.addEventListener("touchstart", (event) => {
          if (event.target && event.target.closest && event.target.closest("canvas") && event.touches.length === 2) {
            pinchDistance = Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY);
          }
        }, { passive: true });
        window.addEventListener("touchmove", (event) => {
          if (event.touches.length !== 2 || pinchDistance <= 0) return;
          event.preventDefault();
          const nextDistance = Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY);
          if (nextDistance > 0) {
            adjustDistance(pinchDistance / nextDistance);
            pinchDistance = nextDistance;
          }
        }, { passive: false });
        window.addEventListener("touchend", (event) => {
          if (event.touches.length < 2) pinchDistance = 0;
        }, { passive: true });
      }
      const adjustZoom = (direction) => adjustDistance(Math.exp((Number(direction) > 0 ? -1 : 1) * 0.12));
      const lightGlassOriginals = new WeakMap();
      Laya.Browser.window.addEventListener("message", function(event) {
        console.log("iframe收到父页面消息:", event.origin, event.data);
        if (event.data && event.data.type === "adjustCameraZoom") {
          adjustZoom(event.data.direction);
          return;
        }
        if (event.data && event.data.type === "setLightEffects") {
          const enabled = event.data.enabled === true;
          ActionControl.instance.lightEffectsEnabled = enabled;
          try {
            const glass = CarControl.instance.getObj("lightglass");
            const renderer = glass && glass.getComponent(Laya.MeshRenderer);
            const material = renderer && (renderer.sharedMaterial || renderer.material);
            if (glass) glass.active = true;
            if (material && material.setColor) {
              if (!lightGlassOriginals.has(material)) {
                const color = material.getColor && material.getColor("u_AlbedoColor");
                lightGlassOriginals.set(material, {
                  color: color ? new Laya.Color(color.r, color.g, color.b, color.a) : null,
                  renderMode: material.materialRenderMode
                });
              }
              const original = lightGlassOriginals.get(material);
              if (enabled) {
                material.setColor("u_AlbedoColor", original.color || new Laya.Color(1, 1, 1, 1));
                if (original.renderMode !== undefined) material.materialRenderMode = original.renderMode;
              } else {
                                material.setColor("u_AlbedoColor", new Laya.Color(0.008, 0.01, 0.015, 1));
                if (Laya.MaterialRenderMode && Laya.MaterialRenderMode.RENDERMODE_TRANSPARENT !== undefined) {
                  material.materialRenderMode = Laya.MaterialRenderMode.RENDERMODE_TRANSPARENT;
                  material.renderQueue = 3000;
                }
              }
            }
          } catch (_error) { }
          try {
            const curtain = CarControl.instance.getObj("liuguangdeng");
            if (curtain) curtain.active = enabled;
          } catch (_error) { }
          try {
            const drl = CarControl.instance.getObj("headlight03");
            const renderer = drl && drl.getComponent(Laya.MeshRenderer);
            const material = renderer && (renderer.sharedMaterial || renderer.material);
            if (drl) drl.active = true;
            if (material && material.setFloat && material.setDefine) {
              material.setFloat("u_EmissionIntensity", 1);
              material.setDefine(Laya.Shader3D.getDefineByName("EMISSION"), true);
              material.renderQueue = 3001;
            }
          } catch (_error) { }
          ["headlight", "headlight01", "headlight02"].forEach((name) => {
            try {
              const lightObject = CarControl.instance.getObj(name);
              if (lightObject) lightObject.active = enabled;
            } catch (_error) { }
          });
          return;
        }
        Laya.Browser.window.laya3dCallJSMethod(event.data);
      });
      if (Common.isLocal) {
        this.initCamera();
      } else {
        Laya.loader.load("resources/version/zipMap.json", Laya.Loader.JSON).then((res) => {
          Common.setZipMap(res.data);
          this.initCamera();
        });
      }
    }
    initCamera() {
      CarControl.instance.scene = this.owner;
      let camera = new Laya.Camera();
      camera.name = "Main Camera";
      camera.clearFlag = Laya.CameraClearFlags.SolidColor;
      camera.transform.localPosition = new Laya.Vector3(0, 1, 13.631153027262052);
      camera.fieldOfView = 20;
      camera.nearPlane = 0.3;
      camera.farPlane = 2e3;
      if (Laya.Browser.window.bgColor) {
        let rgb = Common.hexToRgb(Laya.Browser.window.bgColor);
        LogControl.instance.log("相机" /* CAMERA */, "重置颜色", rgb.r, rgb.g, rgb.b);
        camera.clearColor = new Laya.Color(rgb.r, rgb.g, rgb.b);
      } else {
        camera.clearColor = new Laya.Color(0.9647058823529412, 0.9647058823529412, 0.9686274509803922);
      }
      camera.enableHDR = true;
      camera.msaa = true;
      CarControl.instance.camera = camera;
      if (!CarControl.instance.scene) {
        LogControl.instance.log("相机" /* CAMERA */, "场景不存在，无法添加相机");
        Common.reloadLaya();
        return;
      }
      CarControl.instance.scene.addChild(camera);
      camera.cullingMask = 1 << 0;
      Laya.stage.on(Laya.Event.RESIZE, this, this.clearCanvasAfterResize);
      this.initVersion();
    }
    clearCanvasAfterResize() {
      SkyControl.instance.updateDownBg();
      let camera = CarControl.instance.camera;
      let gl = Laya.WebGLEngine.instance.gl;
      if (!camera || !gl) {
        return;
      }
      let clearColor = camera.clearColor;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(clearColor.r, clearColor.g, clearColor.b, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.flush();
    }
    initVersion() {
      this.initConfig();
    }
    initConfig() {
      LogControl.instance.log("加载" /* LOAD */, "开始加载bin");
      if (Common.getPlatform() == "iOS") {
        Laya.loader.load("json/config_4b1212180d5e7d0a8f4f4dac664c11f5.json?v=2.93", Laya.Loader.JSON).then((res) => {
          this.onJsonLoad(res.data);
        });
      } else {
        Laya.loader.load("json/config_4b1212180d5e7d0a8f4f4dac664c11f5.json?v=2.93", Laya.Loader.JSON).then((res) => {
          this.onJsonLoad(res.data);
        });
      }
    }
    onJsonLoad(jsonData) {
      LogControl.instance.log("加载" /* LOAD */, "解析完毕2" + Laya.Browser.now());
      this.entryGame(jsonData);
    }
    onBuffLoad(data) {
      LogControl.instance.log("加载" /* LOAD */, "json加载完毕" + Laya.Browser.now());
      let byteArray = new Uint8Array(data.data);
      for (let i = 0; i < byteArray.length; i++) {
        byteArray[i] ^= 170;
      }
      let decoder = new TextDecoder("utf-8");
      let str = decoder.decode(byteArray);
      let jsonData = JSON.parse(str);
      LogControl.instance.log("加载" /* LOAD */, "解析完毕1" + Laya.Browser.now());
      this.entryGame(jsonData);
    }
    entryGame(jsonData) {
      ConfigControl.instance.initData(jsonData);
      ActionControl.instance.addActionDatas();
      Common.isLoadJsonED = true;
      Common.sendMessageToNative("LayaInit");
      DownLoadControl.instance;
      LogControl.instance.log("启动" /* START */, "初始化完成c111111vc");
      ActionControl.instance.addTestEvent();
    }
  };
  __decorateClass([
    property2(Laya.Sprite3D)
  ], Main.prototype, "skyDome", 2);
  __decorateClass([
    property2(Laya.Material)
  ], Main.prototype, "skyMat", 2);
  __decorateClass([
    property2(Laya.Material)
  ], Main.prototype, "floor2", 2);
  __decorateClass([
    property2(Laya.Sprite3D)
  ], Main.prototype, "sphere", 2);
  __decorateClass([
    property2(Laya.Sprite3D)
  ], Main.prototype, "directionLight", 2);
  Main = __decorateClass([
    regClass2("e60XQm7tTY2BwFAdxb8D1g")
  ], Main);

  // src/Main2D.ts
  var { regClass: regClass3, property: property3 } = Laya;
  var Main2D = class extends Laya.Script {
    constructor() {
      super(...arguments);
      //declare owner : Laya.Sprite3D;
      //declare owner : Laya.Sprite;
      this._fl = 0.958;
      // @property(Laya.Button)
      // public btnColor1: Laya.Button;
      // @property(Laya.Button)
      // public btnColor2: Laya.Button;
      // @property(Laya.Button)
      // public btnColor3: Laya.Button;
      // @property(Laya.Button)
      // public btnColor4: Laya.Button;
      // @property(Laya.Button)
      // public btnColor5: Laya.Button;
      // @property(Laya.Button)
      // public btnColor6: Laya.Button;
      // @property(Laya.Button)
      // public btnColor7: Laya.Button;
      // @property(Laya.Button)
      // public btnColor8: Laya.Button;
      // @property(Laya.Button)
      // public btnIns11: Laya.Button;
      // @property(Laya.Button)
      // public btnIns12: Laya.Button;
      // @property(Laya.Button)
      // public btnIns13: Laya.Button;
      // @property(Laya.Button)
      // public btnIns14: Laya.Button;
      // @property(Laya.Button)
      // public btnHub21: Laya.Button;
      // @property(Laya.Button)
      // public btnHub22: Laya.Button;
      // @property(Laya.Button)
      // public btnHub23: Laya.Button;
      // @property(Laya.Button)
      // public btnHub24: Laya.Button;
      // @property(Laya.Button)
      // public btnHub25: Laya.Button;
      // @property(Laya.Button)
      // public btnHub26: Laya.Button;
      // @property(Laya.Button)
      // public btnHub27: Laya.Button;
      // @property(Laya.Button)
      // public btnHub28: Laya.Button;
      // @property(Laya.Button)
      // public btnHub41: Laya.Button;
      // @property(Laya.Button)
      // public btnHub42: Laya.Button;
      // @property(Laya.Button)
      // public btnHub51: Laya.Button;
      // @property(Laya.Button)
      // public btnHub52: Laya.Button;
      // @property(Laya.Button)
      // public btnHub61: Laya.Button;
      // @property(Laya.Button)
      // public btnHub62: Laya.Button;
      // @property(Laya.Button)
      // public btnHub71: Laya.Button;
      // @property(Laya.Button)
      // public btnHub72: Laya.Button;
      // @property(Laya.Button)
      // public btnHub81: Laya.Button;
      // @property(Laya.Button)
      // public btnHub82: Laya.Button;
      this._currColor = "Z008PC003";
      this._currIns = "Z008PC070";
      this._currHub = "Z008PC011";
      this._currCheding = "Z008PC035";
      this._currTaojian = "Z008PC036";
      this._currHoutuituo = "Z008PC026";
      this._currLiuguang = "Z008PC023";
      this._currFujia = "Z008PC072";
    }
    // @property(Laya.Button)
    // public btnXiao: Laya.Button;
    // @property(Laya.Button)
    // public btnShang: Laya.Button;
    // @property(Laya.Button)
    // public btnXia: Laya.Button;
    // @property(Laya.Button)
    // public btnZuo: Laya.Button;
    // @property(Laya.Button)
    // public btnYou: Laya.Button;
    // @property(Laya.Label)
    // public daxiaoLab: Laya.Label;
    // @property(Laya.Label)
    // public shangxiaLab: Laya.Label;
    // @property(Laya.Label)
    // public zuoyouLab: Laya.Label;
    // @property(Laya.Button)
    // public button: Laya.Button;
    onAwake() {
      Common.setScene2D(this.owner);
      Common.setDownBGImg(this.downImg);
      Common.setMain2D(this);
    }
    onLiuguangBtnClick(index) {
      let indexArr = ["Z008PC023", "Z008PC023none"];
      this._currLiuguang = indexArr[index - 1];
      this.sendCarAppearence();
    }
    onFujiaBtnClick(index) {
      let indexArr = ["Z008PC072", "Z008PC072none"];
      this._currFujia = indexArr[index - 1];
      this.sendCarAppearence();
    }
    onHoutuituoBtnClick(index) {
      let indexArr = ["Z008PC026", "Z008PC026none"];
      this._currHoutuituo = indexArr[index - 1];
      this.sendCarAppearence();
    }
    onTaojianBtnClick(index) {
      let indexArr = ["Z008PC036", "Z008PC021"];
      this._currTaojian = indexArr[index - 1];
      this.sendCarAppearence();
    }
    onChedingBtnClick(index) {
      let indexArr = ["Z008PC035", "Z008PC010"];
      this._currCheding = indexArr[index - 1];
      this.sendCarAppearence();
    }
    onHubBtnClick(index) {
      let indexArr = ["Z008PC011", "Z008PC069", "Z008PC012", "Z008PC034", "Z008PC032", "Z008PC067", "Z008PC046", "Z008PC068"];
      this._currHub = indexArr[index - 1];
      this.sendCarAppearence();
    }
    onInsBtnClick(index) {
      let indexArr = ["Z008PC070", "Z008PC014", "Z008PC015", "Z008PC051"];
      this._currIns = indexArr[index - 1];
      this.sendCarAppearence();
    }
    onColorBtnClick(index) {
      let indexArr = ["Z008PC003", "Z008PC004", "Z008PC005", "Z008PC006", "Z008PC044", "Z008PC043", "Z008PC066", "Z008PC065"];
      this._currColor = indexArr[index - 1];
      this.sendCarAppearence();
    }
    /** 把当前整车外观选项发给 3D 窗口,productList 为独立字符串数组 */
    sendCarAppearence() {
      let msg = {
        carAppearence: {
          productList: [
            this._currColor,
            this._currIns,
            this._currHub,
            this._currCheding,
            this._currTaojian,
            this._currHoutuituo,
            this._currFujia,
            this._currLiuguang
          ]
        },
        carOrdersType: 0,
        versionId: ""
      };
      Laya.Browser.window.laya3dCallJSMethod(JSON.stringify(msg));
    }
    // this.button.on(Laya.Event.CLICK, this, ()=> {
    //     Laya.Browser.window.laya3dCallJSMethod('{"carStatus":{"commandAction":1001}}');
    // });
    // public updateLocal(scale:number, yOff:number, xOff:number):void
    // {
    //     this.daxiaoLab.text = scale.toFixed(2);
    //     this.shangxiaLab.text = yOff.toFixed(2);
    //     this.zuoyouLab.text = xOff.toFixed(2);
    // }
    // private onDa():void
    // {
    //     let s:{scale: number, yOff: number, xOff: number} = DownLoadControl.instance.getLocalDic();
    //     let scale:number = s.scale + 0.01;
    //     let num:number = DownLoadControl.instance.setScale(scale);
    //     this.daxiaoLab.text = num.toFixed(2);
    //     //SkyControl.instance.setScale(Common.daxiao);
    // }
    // private onXiao():void
    // {
    //     let s:{scale: number, yOff: number, xOff: number} = DownLoadControl.instance.getLocalDic();
    //     let scale:number = s.scale - 0.01;
    //     let num:number = DownLoadControl.instance.setScale(scale);
    //     this.daxiaoLab.text = num.toFixed(2);
    //   //  SkyControl.instance.setScale(Common.daxiao);
    // }
    // private onShang():void
    // {
    //     let s:{scale: number, yOff: number, xOff: number} = DownLoadControl.instance.getLocalDic();
    //     let yOff:number = s.yOff + 0.01;
    //     let num:number = DownLoadControl.instance.setOffY(yOff);
    //     this.shangxiaLab.text = num.toFixed(2);
    //    // SkyControl.instance.setPositionY(Common.shangxia);
    // }
    // private onXia():void
    // {
    //     let s:{scale: number, yOff: number, xOff: number} = DownLoadControl.instance.getLocalDic();
    //     let yOff:number = s.yOff - 0.01;
    //     let num:number = DownLoadControl.instance.setOffY(yOff);
    //     this.shangxiaLab.text = num.toFixed(2);
    //   //  SkyControl.instance.setPositionY(Common.shangxia);
    // }
    // private onZuo():void
    // {
    //     let s:{scale: number, yOff: number, xOff: number} = DownLoadControl.instance.getLocalDic();
    //     let xOff:number = s.xOff + 0.01;
    //     let num:number = DownLoadControl.instance.setOffX(xOff);
    //     this.zuoyouLab.text = num.toFixed(2);
    //    // SkyControl.instance.setPositionY(Common.shangxia);
    // }   
    // private onYou():void
    // {
    //     let s:{scale: number, yOff: number, xOff: number} = DownLoadControl.instance.getLocalDic();
    //     let xOff:number = s.xOff - 0.01;
    //     let num:number = DownLoadControl.instance.setOffX(xOff);
    //     this.zuoyouLab.text = num.toFixed(2);
    //   //  SkyControl.instance.setPositionY(Common.shangxia);
    // }
    senfileNamePath(str) {
    }
    //组件被启用后执行，例如节点被添加到舞台后
    //onEnable(): void {}
    //组件被禁用时执行，例如从节点从舞台移除后
    //onDisable(): void {}
    //第一次执行update之前执行，只会执行一次
    //onStart(): void {}
    //手动调用节点销毁时执行
    //onDestroy(): void {}
    //每帧更新时执行，尽量不要在这里写大循环逻辑或者使用getComponent方法
    //onUpdate(): void {}
    //每帧更新时执行，在update之后执行，尽量不要在这里写大循环逻辑或者使用getComponent方法
    //onLateUpdate(): void {}
    //鼠标点击后执行。与交互相关的还有onMouseDown等十多个函数，具体请参阅文档。
    //onMouseClick(): void {}
  };
  __decorateClass([
    property3(Laya.Image)
  ], Main2D.prototype, "downImg", 2);
  Main2D = __decorateClass([
    regClass3("NzqRY-aHQ66UL8g0c3qAjA")
  ], Main2D);
})();
