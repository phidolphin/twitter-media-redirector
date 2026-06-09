// 默认目标域名
const DEFAULT_DOMAIN = 'venexa.site';

// 规则 ID
const RULE_ID = 1;

// 初始化插件
chrome.runtime.onInstalled.addListener(async () => {
  console.log('Twitter Media Redirector extension installed');

  // 初始化存储设置
  const result = await chrome.storage.local.get(['targetDomain', 'pluginEnabled']);
  const targetDomain = result.targetDomain || DEFAULT_DOMAIN;
  const isEnabled = result.pluginEnabled !== false; // 默认启用

  // 如果没有设置，保存默认值
  if (!result.targetDomain) {
    await chrome.storage.local.set({ targetDomain: DEFAULT_DOMAIN });
  }
  if (result.pluginEnabled === undefined) {
    await chrome.storage.local.set({ pluginEnabled: true });
  }

  // 根据启用状态创建或清除规则
  if (isEnabled) {
    await updateRedirectRule(targetDomain);
  }
});

// 监听来自 popup 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'updateRules') {
    handleUpdateRules(message, sendResponse);
    return true; // 保持消息通道开放
  }

  if (message.action === 'togglePlugin') {
    handleTogglePlugin(message, sendResponse);
    return true; // 保持消息通道开放
  }

  if (message.action === 'updateIcon') {
    handleUpdateIcon(message, sendResponse);
    return true; // 保持消息通道开放
  }
});

// 处理更新图标请求
async function handleUpdateIcon(message, sendResponse) {
  try {
    await updateExtensionIcon(message.enabled);
    sendResponse({ success: true });
  } catch (error) {
    console.error('Failed to update icon:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// 处理更新规则请求
async function handleUpdateRules(message, sendResponse) {
  try {
    const result = await chrome.storage.local.get(['pluginEnabled']);
    const isEnabled = result.pluginEnabled !== false;

    if (isEnabled) {
      await updateRedirectRule(message.targetDomain);
    }

    sendResponse({ success: true });
  } catch (error) {
    console.error('Failed to update rules:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// 处理插件开关请求
async function handleTogglePlugin(message, sendResponse) {
  try {
    const enabled = message.enabled;
    await chrome.storage.local.set({ pluginEnabled: enabled });

    if (enabled) {
      // 启用插件 - 获取当前域名并创建规则
      const result = await chrome.storage.local.get(['targetDomain']);
      const targetDomain = result.targetDomain || DEFAULT_DOMAIN;
      await updateRedirectRule(targetDomain);
      console.log('Plugin enabled');
    } else {
      // 禁用插件 - 删除所有规则
      await clearAllRules();
      console.log('Plugin disabled');
    }

    // 更新插件图标状态
    await updateExtensionIcon(enabled);

    sendResponse({ success: true });
  } catch (error) {
    console.error('Failed to toggle plugin:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// 更新扩展图标状态
async function updateExtensionIcon(enabled) {
  const iconPath = enabled ? {
    16: 'icons/icon16.png',
    32: 'icons/icon32.png',
    48: 'icons/icon48.png',
    128: 'icons/icon128.png'
  } : {
    16: 'icons/icon16-gray.png',
    32: 'icons/icon32-gray.png',
    48: 'icons/icon48-gray.png',
    128: 'icons/icon128-gray.png'
  };

  await chrome.action.setIcon({ path: iconPath });
}

// 更新重定向规则
async function updateRedirectRule(targetDomain) {
  // 获取所有现有规则
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingRuleIds = existingRules.map(rule => rule.id);

  // 删除现有规则
  if (existingRuleIds.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingRuleIds
    });
  }

  // 构建重定向 URL 模板
  const redirectUrl = `https://${targetDomain}/media/\\1.\\2?format=jpg&name=orig`;

  // 创建新规则
  const newRule = {
    id: RULE_ID,
    priority: 1,
    action: {
      type: 'redirect',
      redirect: {
        regexSubstitution: redirectUrl
      }
    },
    condition: {
      regexFilter: '^https?://(?:venexa\\.site|pbs\\.twimg\\.com)/media/([A-Za-z0-9_-]+)\\.([a-z]+)(?:\\?.*)?$',
      resourceTypes: ['main_frame', 'image', 'sub_frame']
    }
  };

  // 添加新规则
  await chrome.declarativeNetRequest.updateDynamicRules({
    addRules: [newRule]
  });

  console.log(`Redirect rule updated: all traffic -> ${targetDomain}`);
}

// 清除所有规则
async function clearAllRules() {
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingRuleIds = existingRules.map(rule => rule.id);

  if (existingRuleIds.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingRuleIds
    });
  }

  console.log('All rules cleared');
}

// 启动时恢复规则
chrome.runtime.onStartup.addListener(async () => {
  const result = await chrome.storage.local.get(['targetDomain', 'pluginEnabled']);
  const targetDomain = result.targetDomain || DEFAULT_DOMAIN;
  const isEnabled = result.pluginEnabled !== false;

  if (isEnabled) {
    await updateRedirectRule(targetDomain);
  } else {
    await clearAllRules();
  }

  // 更新插件图标状态
  await updateExtensionIcon(isEnabled);
});
