// 默认目标域名
const DEFAULT_DOMAIN = 'venexa.site';

// 保存状态文本恢复定时器
let statusResetTimer = null;

// 初始化 popup
document.addEventListener('DOMContentLoaded', async () => {
  // 获取当前保存的设置
  const result = await chrome.storage.local.get(['targetDomain', 'pluginEnabled']);
  const currentDomain = result.targetDomain || DEFAULT_DOMAIN;
  const isEnabled = result.pluginEnabled !== false; // 默认启用

  // 设置插件开关状态
  const toggleSwitch = document.getElementById('pluginToggle');
  toggleSwitch.checked = isEnabled;

  // 设置选中的单选按钮
  const radioButton = document.querySelector(`input[name="targetDomain"][value="${currentDomain}"]`);
  if (radioButton) {
    radioButton.checked = true;
  }

  // 根据插件状态更新 UI
  updateUIState(isEnabled);

  // 插件开关事件监听
  toggleSwitch.addEventListener('change', async (e) => {
    const enabled = e.target.checked;

    // 保存状态
    await chrome.storage.local.set({ pluginEnabled: enabled });

    // 通知 background 更新规则
    await chrome.runtime.sendMessage({
      action: 'togglePlugin',
      enabled: enabled
    });

    // 更新 UI 状态
    updateUIState(enabled);

    // 显示反馈
    showToggleFeedback(enabled);
  });

  // 为所有单选按钮添加事件监听
  const domainCards = document.querySelectorAll('input[name="targetDomain"]');
  domainCards.forEach(radio => {
    radio.addEventListener('change', async (e) => {
      const selectedDomain = e.target.value;

      // 保存选择到 storage
      await chrome.storage.local.set({ targetDomain: selectedDomain });

      // 通知 background 更新规则
      await chrome.runtime.sendMessage({
        action: 'updateRules',
        targetDomain: selectedDomain
      });

      // 显示保存成功动画
      showSaveFeedback();
    });
  });
});

// 根据插件启用状态更新 UI
function updateUIState(enabled) {
  const main = document.querySelector('.main');
  const statusText = document.querySelector('.status-text');
  const statusDot = document.querySelector('.status-dot');

  if (enabled) {
    main.style.opacity = '1';
    main.style.pointerEvents = 'auto';
    statusText.textContent = 'Enabled';
    statusText.style.color = '#22c55e';
    statusDot.style.background = '#22c55e';
    statusDot.style.boxShadow = '0 0 0 3px rgba(34, 197, 94, 0.2)';
  } else {
    main.style.opacity = '0.5';
    main.style.pointerEvents = 'none';
    statusText.textContent = 'Disabled';
    statusText.style.color = '#999';
    statusDot.style.background = '#999';
    statusDot.style.boxShadow = 'none';
  }
}

// 获取当前应有的状态文本
async function getStatusText() {
  const result = await chrome.storage.local.get(['pluginEnabled']);
  const isEnabled = result.pluginEnabled !== false;
  return isEnabled ? 'Enabled' : 'Disabled';
}

// 重置状态文本到正确状态
async function resetStatusText() {
  const statusText = document.querySelector('.status-text');
  const result = await chrome.storage.local.get(['pluginEnabled']);
  const isEnabled = result.pluginEnabled !== false;

  if (isEnabled) {
    statusText.textContent = 'Enabled';
    statusText.style.color = '#22c55e';
  } else {
    statusText.textContent = 'Disabled';
    statusText.style.color = '#999';
  }
}

// 显示开关反馈
function showToggleFeedback(enabled) {
  // 清除之前的定时器
  if (statusResetTimer) {
    clearTimeout(statusResetTimer);
    statusResetTimer = null;
  }

  const statusText = document.querySelector('.status-text');
  statusText.textContent = enabled ? 'Enabled' : 'Disabled';
  statusText.style.color = enabled ? '#22c55e' : '#999';

  // 1.5秒后恢复到正常状态文本
  statusResetTimer = setTimeout(async () => {
    await resetStatusText();
    statusResetTimer = null;
  }, 1500);

  // 通知 background 更新图标状态
  chrome.runtime.sendMessage({
    action: 'updateIcon',
    enabled: enabled
  });
}

// 显示保存成功反馈
function showSaveFeedback() {
  // 清除之前的定时器
  if (statusResetTimer) {
    clearTimeout(statusResetTimer);
    statusResetTimer = null;
  }

  const statusText = document.querySelector('.status-text');
  statusText.textContent = 'Settings saved';
  statusText.style.color = '#1DA1F2';

  // 1.5秒后恢复到正常状态文本
  statusResetTimer = setTimeout(async () => {
    await resetStatusText();
    statusResetTimer = null;
  }, 1500);
}
