const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('path');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch (_) {
  autoUpdater = null;
}

function setupAutoUpdate() {
  /* macOS 빌드는 코드 서명이 없어 electron-updater의 quitAndInstall이
     조용히 실패한다 — "지금 재시작" 모달만 뜨고 눌러도 아무 반응이 없으므로
     맥에서는 자동 업데이트를 아예 켜지 않는다. 맥 업데이트는 앱 안 업데이트
     카드(새 버전·내용·받을 파일명 표시 + 설치 파일 직접 다운로드)로 안내한다.
     Windows는 서명 없이도 설치가 되므로 자동 업데이트를 유지한다. */
  if (process.platform === 'darwin') return;
  if (!app.isPackaged || !autoUpdater) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', (err) => {
    console.error('auto-update error:', err && err.message ? err.message : err);
  });
  autoUpdater.on('update-downloaded', async (info) => {
    const { response } = await dialog.showMessageBox({
      type: 'info',
      buttons: ['지금 재시작', '나중에'],
      defaultId: 0,
      cancelId: 1,
      title: '필갬 Pilgam 업데이트',
      message: `새 버전 ${info.version} 다운로드가 끝났어요.`,
      detail: '재시작하면 업데이트가 적용됩니다.',
    });
    if (response === 0) autoUpdater.quitAndInstall();
  });
  autoUpdater.checkForUpdates().catch(() => {});
  setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 4 * 60 * 60 * 1000);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 420,
    minHeight: 600,
    title: '필갬 Pilgam',
    backgroundColor: '#101014',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  setupAutoUpdate();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
