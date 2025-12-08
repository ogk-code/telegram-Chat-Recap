const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
const settingsPath = path.join(app.getPath('userData'), 'settings.json');

const defaultSettings = {
    year: 2025,
    exportFolder: '',
    stopWords: [
        'и', 'в', 'на', 'с', 'не', 'что', 'это', 'я', 'а', 'то', 'он', 'она', 'мы', 'вы', 'они',
        'но', 'как', 'по', 'из', 'у', 'за', 'для', 'до', 'к', 'же', 'тыот', 'о', 'об',
        'так', 'все', 'уже', 'только', 'там', 'ещё', 'еще', 'тут', 'вот', 'ну', 'да', 'нет',
        'если', 'было', 'был', 'была', 'были', 'быть', 'есть', 'меня', 'тебя', 'его', 'её', 'ее',
        'их', 'мне', 'тебе', 'ему', 'ей', 'им', 'нам', 'вам', 'мой', 'твой', 'свой', 'наш', 'ваш',
        'этот', 'эта', 'эти', 'тот', 'та', 'те', 'который', 'которая', 'которые', 'какой', 'какая',
        'такой', 'такая', 'такие', 'сам', 'сама', 'сами', 'весь', 'вся', 'всё', 'всего', 'при',
        'потом', 'когда', 'где', 'куда', 'откуда', 'чего', 'кто', 'кого', 'кому', 'чем', 'чему',
        'себя', 'себе', 'собой', 'ничего', 'никто', 'никого', 'ничто', 'можно', 'нужно', 'надо',
        'просто', 'очень', 'даже', 'хотя', 'либо', 'или', 'чтобы', 'также', 'тоже', 'хорошо',
        'больше', 'меньше', 'лучше', 'хуже', 'раз', 'два', 'три', 'один', 'одна', 'одно',
        'про', 'под', 'над', 'между', 'через', 'после', 'перед', 'без', 'ли', 'со', 'во',
        'https', 'com', 'кст'
    ]
};

function loadSettings() {
    try {
        if (fs.existsSync(settingsPath)) {
            const data = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
            return { ...defaultSettings, ...data };
        }
    } catch (e) {
        console.error('Error loading settings:', e);
    }
    return { ...defaultSettings };
}

function saveSettings(settings) {
    try {
        fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2), 'utf8');
        return true;
    } catch (e) {
        console.error('Error saving settings:', e);
        return false;
    }
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        icon: path.join(__dirname, 'icon.png'),
        titleBarStyle: 'default',
        backgroundColor: '#0F0F0F'
    });

    mainWindow.loadFile('index.html');

    if (process.argv.includes('--dev')) {
        mainWindow.webContents.openDevTools();
    }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
        title: 'Выберите папку с экспортом Telegram'
    });

    if (result.canceled) return null;
    return result.filePaths[0];
});

ipcMain.handle('analyze-chat', async (event, folderPath) => {
    try {
        const jsonPath = path.join(folderPath, 'result.json');

        if (!fs.existsSync(jsonPath)) {
            throw new Error('Файл result.json не найден в выбранной папке');
        }

        const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        return { success: true, data };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

ipcMain.handle('get-settings', () => {
    return loadSettings();
});

ipcMain.handle('save-settings', (event, settings) => {
    return saveSettings(settings);
});

ipcMain.handle('get-default-settings', () => {
    return { ...defaultSettings };
});
